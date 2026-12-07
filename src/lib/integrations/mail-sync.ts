import { notifyLimitReached } from "@/lib/intake/notify";
import { getPublicStore } from "@/lib/data";
import { CaseLimitReachedError } from "@/lib/intake/engine";
import { findCaseByIdentity } from "@/lib/intake/identity";
import { needsPaymentSetup } from "@/lib/billing/access";
import { listActiveConnections, saveConnection } from "./connections-store";
import type { InboundEmail, MailSyncProvider } from "./email";
import type { Store } from "@/lib/data/store";
import { unwrapForwardedMail } from "./forwarded";
import { runAsReplyTo } from "./outbound";
import { handleInboundMail } from "./inbound-mail";
import { resolveAnsweredElsewhere } from "@/lib/intake/answered-elsewhere";
import { getValidTokens } from "./tokens";
import { healthyMetadata, recordMailboxFailure } from "./mailbox-health";

/** Zuletzt verarbeitete Mail-IDs je Verbindung, um keine Mail doppelt zu bearbeiten (z. B. Gmails `after:`-Suche
 * ist nur tagesgenau und kann dieselbe Mail im nächsten Abruf erneut liefern; zusätzlich schützt das gegen
 * überlappende Abrufe, falls zwei Cron-Läufe sich zeitlich überschneiden). */
const SEEN_IDS_LIMIT = 600;

const CONCURRENCY = 10;

/** Zerlegt eine "From"-Kopfzeile ("Max Mustermann <max@example.com>") in Anzeigename und Adresse. */
function parseFromHeader(raw: string): { email: string; name: string } {
  const match = raw.match(/^"?([^"<]*)"?\s*<([^>]+)>$/);
  const email = (match ? match[2] : raw).trim().toLowerCase();
  const name = (match ? match[1] : "").trim();
  return { email, name };
}

/**
 * Holt für alle verbundenen Postfächer eines Anbieters neue Nachrichten ab und verarbeitet sie über
 * dieselbe Pipeline wie der Website-Chat (Kunde/Fall erkennen, KI reagiert). Wird vom Cron aufgerufen
 * (kein Push-Webhook für IMAP-Postfächer).
 */
export async function syncMailbox(provider: MailSyncProvider, opts: { includeErrored?: boolean } = {}): Promise<{ connections: number; messages: number; skipped: number; errors: number }> {
  // Gestörte Postfächer (siehe mailbox-health.ts) einmal pro Stunde mit abrufen – klappt es wieder, sind sie automatisch zurück.
  const connections = await listActiveConnections(provider.id, opts.includeErrored);
  let messages = 0;
  let skipped = 0;
  let errors = 0;

  // Jede Verbindung braucht eine eigene IMAP-Verbindung – mit wachsender Buero-Anzahl waere ein rein
  // sequentieller Durchlauf zu langsam fuers Function-Timeout. Begrenzte Parallelitaet statt alle auf einmal.
  for (let i = 0; i < connections.length; i += CONCURRENCY) {
    await Promise.all(connections.slice(i, i + CONCURRENCY).map(processConnection));
  }

  async function processConnection(connection: (typeof connections)[number]) {
    try {
      const found = await getValidTokens(provider, connection.companyId, { allowErrored: opts.includeErrored });
      if (!found) return;
      const store = await getPublicStore(connection.companyId);
      if (!store) return;
      // Abo beendet: keine Mails mehr abrufen oder beantworten (der Vertrag ist vorbei, die Daten werden bald gelöscht).
      const [subscription, company] = await Promise.all([store.getSubscription(), store.getCompany()]);
      if (subscription.status === "canceled") return;
      // Neues Büro ohne Zahlungsmethode (Bezahlseite abgebrochen): erst nach Start der Testphase.
      if (needsPaymentSetup(company, subscription)) return;

      const seenIds = new Set<string>(Array.isArray(connection.metadata.seenMailIds) ? (connection.metadata.seenMailIds as string[]) : []);
      // Nach jeder Mail sofort sichern (nicht erst am Ende aller Mails dieses Postfachs): bricht der Cron-Lauf
      // vorzeitig ab (z. B. Function-Timeout bei vielen Büros), wird eine bereits beantwortete Mail beim
      // naechsten Lauf sonst faelschlich nochmal als neu erkannt und ein zweites Mal beantwortet.
      const persistSeenIds = () => {
        const cappedSeenIds = [...seenIds].slice(-SEEN_IDS_LIMIT);
        return saveConnection({
          companyId: connection.companyId,
          provider: provider.id,
          status: "connected",
          lastSyncedAt: new Date().toISOString(),
          lastError: "",
          // Abruf geklappt: Fehlerzähler zurück auf null (siehe mailbox-health.ts).
          metadata: { ...healthyMetadata(connection.metadata), seenMailIds: cappedSeenIds },
        });
      };

      const inbound = await provider.fetchNewMessages(found.tokens, connection.lastSyncedAt);
      for (const mail of inbound) {
        // Neben der Ordner-ID auch die Message-ID merken: Wird eine Mail aus dem Junk-Ordner in den Posteingang
        // verschoben, bekommt sie dort eine neue ID – sie darf aber nicht ein zweites Mal bearbeitet werden.
        const keys = [mail.externalId, ...(mail.messageId ? [`mid:${mail.messageId}`] : [])];
        if (keys.some((k) => seenIds.has(k))) {
          keys.forEach((k) => seenIds.add(k));
          continue;
        }
        keys.forEach((k) => seenIds.add(k));
        const replyTo = typeof connection.metadata.replyTo === "string" ? connection.metadata.replyTo : "";
        const result = await processInboundMail(store, connection.companyId, mail, {
          ownAddresses: [connection.accountEmail],
          unwrapFrom: replyTo,
          providerMessageId: provider.id === "microsoft" ? mail.externalId : undefined,
          label: provider.id,
        });
        if (result === "handled") messages++;
        else if (result === "skipped") skipped++;
        await persistSeenIds();
      }
      // Hat der Betrieb Kunden direkt aus Gmail/Outlook geantwortet? Dann diese Anfragen abhaken – wie bei einer Antwort in
      // FallFlow. „Gesendet“ wird nur gelesen, wenn es offene Anfragen gibt; Fehler hier stören den normalen Abruf nicht.
      if (provider.fetchSentByOwner) {
        const sentSince = new Date((connection.lastSyncedAt ? Date.parse(connection.lastSyncedAt) : Date.now() - 86_400_000) - 60 * 60_000).toISOString();
        await resolveAnsweredElsewhere(store, () => provider.fetchSentByOwner!(found.tokens, sentSince)).catch((err) =>
          console.error(`[${provider.id}] Gesendet-Ordner konnte nicht geprüft werden:`, err instanceof Error ? err.message : "unbekannt"),
        );
      }
      // Auch ohne neue Mails festhalten, dass der Abruf geklappt hat ("Zuletzt synchronisiert", Betreiber-Übersicht).
      await persistSeenIds();
    } catch (err) {
      errors++;
      const message = err instanceof Error ? err.message : "Abruf fehlgeschlagen";
      console.error(`[${provider.id}] Abruf fehlgeschlagen für Büro ${connection.companyId}:`, message);
      // Nicht beim ersten Fehler aufgeben: mitzählen, erst nach mehreren Fehlschlägen als gestört markieren und den Betrieb
      // per E-Mail informieren (siehe mailbox-health.ts).
      await recordMailboxFailure(connection.companyId, provider.id, message).catch(() => {});
    }
  }
  return { connections: connections.length, messages, skipped, errors };
}

export interface ProcessMailOptions {
  /** Eigene Adressen des Büros: Mails von dort sind keine Kundenanfragen (z. B. selbst versendete Antworten). */
  ownAddresses: string[];
  /** Weiterleitung per „WG:“-Regel: Mails scheinbar von dieser Adresse enthalten den echten Kunden im Text. */
  unwrapFrom?: string;
  /** ID der Mail beim Anbieter (Microsoft Graph), um direkt darauf zu antworten. */
  providerMessageId?: string;
  /** Für Fehlermeldungen im Log, z. B. "gmail" oder "microsoft". */
  label: string;
}

/**
 * Eine eingegangene Mail prüfen und bearbeiten (Postfach-Abruf oben).
 * "handled" = als Anfrage bearbeitet, "skipped" = bewusst nicht beantwortet
 * (automatische Mail, Verdacht auf Schleife, keine Anfrage), "ignored" = eigene Mail des Büros oder eines Systems.
 */
export async function processInboundMail(store: Store, companyId: string, mail: InboundEmail, opts: ProcessMailOptions): Promise<"handled" | "skipped" | "ignored"> {
  const own = opts.ownAddresses.map((a) => a.trim().toLowerCase()).filter(Boolean);
  let { email: from, name: fromName } = parseFromHeader(mail.from);
  let { subject, body } = mail;
  // Weiterleitung (z. B. Outlook → Gmail) per „WG:“-Regel: die Mail kommt scheinbar von der eigenen Büro-Adresse,
  // der echte Kunde steht im Text – herausholen. Lässt sich keiner finden, ist es eine eigene Mail des Büros.
  const unwrapFrom = opts.unwrapFrom?.trim().toLowerCase() ?? "";
  if (unwrapFrom && from === unwrapFrom) {
    const original = unwrapForwardedMail(subject, body);
    if (!original || original.from === unwrapFrom || own.includes(original.from)) return "ignored";
    from = original.from;
    fromName = original.fromName;
    subject = original.subject;
    body = original.body;
  }
  // Sicherheitsnetz gegen Endlosschleifen: eine Mail, die vom eigenen verbundenen Postfach kommt (z. B. eine
  // selbst versendete Antwort, die in Sent/Inbox auftaucht), ist keine Kundenanfrage.
  if (own.includes(from)) return "ignored";
  if (/no.?reply|do.?not.?reply|mailer-daemon|postmaster/i.test(from)) return "ignored";
  // Markiert sich die Mail selbst als automatisch versendet (RFC 3834), nie beantworten – sonst entsteht
  // eine Endlosschleife, z. B. mit einer Abwesenheitsnotiz oder einem ANDEREN Büro, das ebenfalls
  // FallFlow nutzt und dessen Antwort hier sonst fälschlich als neue Kundenanfrage ankäme.
  if (mail.autoSubmitted) return "skipped";
  // Zusätzliches Sicherheitsnetz, falls die Gegenseite den Auto-Submitted-Header nicht setzt (nicht
  // jedes System hält sich daran): Hat der zugehörige Fall in den letzten 10 Minuten schon auffällig
  // viele automatische Antworten bekommen, nicht weiter automatisch antworten – vermutlich eine
  // Mail-Schleife. Das Team wird per Ereignis informiert und übernimmt manuell.
  const existing = findCaseByIdentity(await store.listCases(), { email: from });
  if (existing) {
    const tenMinutesAgo = Date.now() - 10 * 60_000;
    const recentAutoReplies = (await store.listMessages(existing.id)).filter((m) => m.role === "assistant" && Date.parse(m.createdAt) > tenMinutesAgo).length;
    if (recentAutoReplies >= 5) {
      await store.addEvent(existing.id, "note", "Auffällig viele automatische Antworten in kurzer Zeit erkannt (möglicherweise eine Mail-Schleife) – automatische Antworten für diesen Fall vorerst pausiert, bitte manuell prüfen.");
      return "skipped";
    }
  }
  try {
    // Alle automatischen Antworten an diesen Absender gehen als Antwort auf genau diese Mail raus (siehe outbound.ts).
    const target = { from, subject, messageId: mail.messageId, providerMessageId: opts.providerMessageId };
    const outcome = await runAsReplyTo(target, () =>
      handleInboundMail(store, companyId, { from, fromName, subject, body, attachments: mail.attachments, skippedAttachments: mail.skippedAttachments }, { junk: mail.junk }),
    );
    return outcome.handled ? "handled" : "skipped";
  } catch (err) {
    if (err instanceof CaseLimitReachedError) {
      // Kontingent aufgebraucht: dem Kunden NICHTS schreiben (die Mail bleibt im Postfach, der Betrieb antwortet selbst) –
      // der Betrieb bekommt einmal im Monat Bescheid.
      if (!mail.junk) await notifyLimitReached(store).catch(() => {});
    } else {
      console.error(`[${opts.label}] Nachricht konnte nicht verarbeitet werden:`, err instanceof Error ? err.message : "unbekannt");
    }
    return "skipped";
  }
}
