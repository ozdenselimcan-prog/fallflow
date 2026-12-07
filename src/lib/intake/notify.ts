import { attentionOf } from "@/lib/cases/attention";
import { siteConfig } from "@/lib/config/site";
import type { Store } from "@/lib/data/store";
import type { CaseRecord } from "@/lib/data/types";
import { formatSlot } from "./scheduling";
import { stripQuoted } from "@/lib/ai/personal-reply";
import { isSimulating } from "@/lib/integrations/outbound";
import { sendResendMail } from "@/lib/integrations/resend";

export type OfficeNotice = "attention" | "ready";

/** An wen die Benachrichtigungen gehen: eigene Adresse aus den Einstellungen, sonst alle Inhaber und Admins. */
export async function officeRecipients(store: Store, notifyEmail: string): Promise<string[]> {
  if (notifyEmail.trim()) return [notifyEmail.trim()];
  const members = await store.listMembers();
  return [...new Set(members.filter((m) => m.status === "active" && (m.role === "OWNER" || m.role === "ADMIN") && m.email).map((m) => m.email.toLowerCase()))];
}

/**
 * Monatliches Anfragen-Kontingent aufgebraucht: Kunden bekommen keine automatische Antwort mehr (ihre Mails bleiben ganz
 * normal im Postfach). Der Betrieb erfährt es einmal pro Monat per E-Mail – mit dem Hinweis, wo er den Tarif erweitert.
 */
export async function notifyLimitReached(store: Store): Promise<void> {
  const month = new Date().toISOString().slice(0, 7);
  const company = await store.getCompany();
  if (company.businessProfile.limitNoticeMonth === month || isSimulating()) return;
  await store.updateCompany({ businessProfile: { ...company.businessProfile, limitNoticeMonth: month } });
  const settings = await store.getAssistant();
  const to = await officeRecipients(store, settings.notifyEmail);
  const text = [
    "Ihr Anfragen-Kontingent für diesen Monat ist aufgebraucht.",
    "Ab jetzt beantwortet FallFlow neue Kundenanfragen nicht mehr automatisch – bis zum Monatsanfang. Den Kunden wird nichts geschrieben; ihre E-Mails liegen ganz normal in Ihrem Postfach, bitte antworten Sie dort selbst. Laufende Anfragen gehen normal weiter.",
    `Wenn FallFlow weiter antworten soll, erweitern Sie Ihren Tarif: ${siteConfig.appUrl}/dashboard/settings/billing`,
  ].join("\n\n");
  for (const email of to) {
    await sendResendMail({ fromName: "FallFlow", to: email, subject: "FallFlow: Anfragen-Kontingent aufgebraucht", text }).catch((err) =>
      console.error("[notify] Limit-Hinweis an", email, "fehlgeschlagen:", err instanceof Error ? err.message : "unbekannt"),
    );
  }
}

/**
 * Postfach lässt sich seit einiger Zeit nicht mehr abrufen (Passwort geändert, App-Passwort widerrufen …): Ohne diese Mail
 * merkt der Betrieb nicht, dass FallFlow keine Anfragen mehr beantwortet. Geht einmal pro Störung raus (mailbox-health.ts).
 */
export async function notifyMailboxBroken(store: Store, account: string, reason: string): Promise<void> {
  if (isSimulating()) return;
  const to = await officeRecipients(store, (await store.getAssistant()).notifyEmail);
  const text = [
    `FallFlow kann Ihr Postfach${account ? ` (${account})` : ""} gerade nicht abrufen.`,
    `Grund: ${reason}`,
    "Solange das so ist, beantwortet FallFlow keine neuen Kundenanfragen – die E-Mails liegen ganz normal in Ihrem Postfach. Häufigste Ursache: Das Passwort bzw. App-Passwort wurde geändert.",
    `Bitte verbinden Sie das Postfach neu (dauert 2 Minuten): ${siteConfig.appUrl}/dashboard/settings/connections`,
    `Lieber gemeinsam? Rufen Sie an: ${siteConfig.phone} – oder antworten Sie einfach auf diese E-Mail.`,
  ].join("\n\n");
  for (const email of to) {
    await sendResendMail({ fromName: "FallFlow", to: email, replyTo: [siteConfig.supportEmail], subject: "FallFlow: Ihr Postfach ist nicht mehr verbunden", text }).catch((err) =>
      console.error("[notify] Postfach-Hinweis an", email, "fehlgeschlagen:", err instanceof Error ? err.message : "unbekannt"),
    );
  }
}

const displayName = (c: CaseRecord) => (c.customerName && c.customerName !== "Unbekannt" ? c.customerName : (c.fields.email ?? "Unbekannter Absender"));

/** Felder, die schon oben als Kontakt stehen bzw. nur intern sind. */
const CONTACT_KEYS = new Set(["name", "email", "phone", "street", "postalCode", "city", "service", "description"]);

/**
 * Alles, was der Betrieb zum Zurückrufen braucht – direkt in der Mail, ohne Einloggen am Handy: Kontakt, Adresse,
 * erfasste Angaben, Anzahl Fotos/Unterlagen, Terminvorschlag und die letzte Nachricht des Kunden.
 */
async function caseDetails(store: Store, c: CaseRecord): Promise<{ contact: string; details: string; message: string; proposal: string }> {
  const [questions, documents, appointments, messages] = await Promise.all([store.listQuestions(), store.listDocuments(c.id), store.listAppointments(), store.listMessages(c.id)]);
  // Die Straße enthält oft schon PLZ und Ort ("Lindenweg 7, 82166 Gräfelfing") – dann nicht doppelt anhängen.
  const street = c.fields.street ?? "";
  const address = /\b\d{5}\b/.test(street) ? street : [street, [c.fields.postalCode, c.fields.city].filter(Boolean).join(" ")].filter(Boolean).join(", ");
  const contact = [c.fields.phone ? `Telefon: ${c.fields.phone}` : "", c.fields.email ? `E-Mail: ${c.fields.email}` : "", address ? `Adresse: ${address}` : ""].filter(Boolean).join("\n");
  const labelOf = new Map(questions.map((q) => [q.key, q.label]));
  const fields = [...labelOf.entries()].filter(([k]) => !CONTACT_KEYS.has(k) && (c.fields[k] ?? "").trim()).map(([k, label]) => `${label}: ${c.fields[k]}`);
  const received = documents.filter((d) => d.status === "received").length;
  const details = [...fields, received ? `Fotos/Unterlagen: ${received} (in FallFlow ansehen)` : ""].filter(Boolean).join("\n");
  const nowIso = new Date().toISOString();
  const proposed = appointments.find((a) => a.caseId === c.id && a.status === "proposed" && a.startsAt >= nowIso);
  const proposal = proposed ? `Terminvorschlag: ${formatSlot(new Date(proposed.startsAt))} – bitte in FallFlow bestätigen, dann bekommt der Kunde automatisch Bescheid.` : "";
  const last = [...messages].reverse().find((m) => m.role === "user");
  const message = last ? stripQuoted(last.content).trim().slice(0, 1200) : "";
  return { contact, details, message, proposal };
}

/**
 * Kurze E-Mail an das Büro, damit nichts im Dashboard liegen bleibt: wenn ein Kunde eine Frage stellt bzw. die Leistung
 * unklar ist ("Ihre Antwort nötig") oder wenn eine Anfrage fertig vorbereitet ist – mit allen Angaben direkt in der Mail.
 * Kommt von FallFlow (Resend); „Antworten“ geht direkt an den Kunden. Fehler werden nur protokolliert.
 */
export async function notifyOffice(store: Store, c: CaseRecord, kind: OfficeNotice): Promise<void> {
  try {
    const settings = await store.getAssistant();
    // Notfall: immer Bescheid geben – auch wenn Benachrichtigungen bei Fragen ausgeschaltet sind.
    const emergency = kind === "attention" && /notfall/i.test(attentionOf(c.fields));
    if (emergency) return await notifyEmergency(store, c, settings.notifyEmail);
    if (kind === "attention" ? !settings.notifyAttention : !settings.notifyReady) return;
    const to = await officeRecipients(store, settings.notifyEmail);
    if (!to.length) return;

    const name = displayName(c);
    const link = `${siteConfig.appUrl}/dashboard/cases/${c.id}`;
    const service = c.fields.service && c.fields.service !== "Sonstiges" ? c.fields.service : "";
    const { contact, details, message, proposal } = await caseDetails(store, c);
    const quoted = message ? `Nachricht des Kunden:\n„${message}“` : "";
    const subject =
      kind === "attention" ? `FallFlow: ${name} wartet auf Ihre Antwort` : `FallFlow: Anfrage bereit – ${name}${service ? ` (${service})` : ""}`;
    const text =
      kind === "attention"
        ? [
            `${name}${service ? ` (${service})` : ""} wartet auf Ihre Antwort. Grund: ${attentionOf(c.fields).replace(/^Frage des Kunden: /, "") || "persönliche Antwort gewünscht"}.`,
            quoted,
            contact,
            "Sie können einfach auf diese E-Mail antworten – die Antwort geht direkt an den Kunden. FallFlow merkt das und hakt die Anfrage ab (auch wenn Sie in FallFlow antworten).",
            `Zur Anfrage: ${link}`,
          ]
        : [
            `Alle Angaben sind da: ${name}${service ? ` – ${service}` : ""}`,
            contact,
            details,
            proposal,
            quoted,
            `Zur Anfrage: ${link}`,
          ];

    // Von FallFlow selbst (Resend), nicht über das eigene Postfach: sonst schreibt sich der Betrieb selbst, und FallFlow
    // würde die eigene Benachrichtigung beim nächsten Mail-Abruf womöglich als neue Mail sehen.
    let sent = 0;
    if (!isSimulating()) {
      for (const email of to) {
        try {
          await sendResendMail({ fromName: "FallFlow", to: email, subject, text: text.filter(Boolean).join("\n\n"), ...(c.fields.email ? { replyTo: [c.fields.email] } : {}) });
          sent++;
        } catch (err) {
          console.error("[notify] Versand an", email, "fehlgeschlagen:", err instanceof Error ? err.message : "unbekannt");
        }
      }
    }
    if (sent) await store.addEvent(c.id, "note", `Benachrichtigung an das Büro gesendet (${to.join(", ")})`);
  } catch (err) {
    console.error("[notify] Benachrichtigung fehlgeschlagen:", err instanceof Error ? err.message : "unbekannt");
  }
}

/**
 * Notfall-Mail an das Büro: mit Telefon, Adresse und der Nachricht des Kunden, damit man ohne Umweg zurückrufen kann.
 * Kommt immer von FallFlow (Resend), nicht über das eigene Postfach: Mails an sich selbst zeigt z. B. Gmail oft ohne
 * Benachrichtigung aufs Handy an – beim Notfall das Wichtigste.
 */
async function notifyEmergency(store: Store, c: CaseRecord, notifyEmail: string): Promise<void> {
  const messages = await store.listMessages(c.id);
  const lastFromCustomer = [...messages].reverse().find((m) => m.role === "user");
  // Test im Simulator: nichts verschicken.
  if (isSimulating() || lastFromCustomer?.simulated) return;
  const to = await officeRecipients(store, notifyEmail);
  if (!to.length) return;

  const name = displayName(c);
  const reason = attentionOf(c.fields).replace(/^(Frage des Kunden|Anruf): /, "").replace(/^Notfall: /, "");
  const company = await store.getCompany();
  const { contact, message } = await caseDetails(store, c);
  const subject = `NOTFALL: ${name} – bitte sofort melden`;
  const text = [
    `${name} meldet einen Notfall: ${reason}`,
    contact,
    message ? `Nachricht des Kunden:\n„${message}“` : "",
    company.phone
      ? `Der Kunde hat eine Eingangsbestätigung bekommen – mit Ihrer Telefonnummer (${company.phone}) für dringende Fälle. Bitte melden Sie sich so schnell wie möglich.`
      : "Der Kunde hat eine Eingangsbestätigung bekommen. Bitte melden Sie sich so schnell wie möglich.",
    `Zur Anfrage: ${siteConfig.appUrl}/dashboard/cases/${c.id}`,
  ]
    .filter(Boolean)
    .join("\n\n");

  const sentTo: string[] = [];
  for (const email of to) {
    try {
      await sendResendMail({ fromName: "FallFlow Notfall", to: email, subject, text, ...(c.fields.email ? { replyTo: [c.fields.email] } : {}) });
      sentTo.push(email);
    } catch (err) {
      console.error("[notify] Notfall-Mail fehlgeschlagen:", err instanceof Error ? err.message : "unbekannt");
    }
  }
  if (sentTo.length) await store.addEvent(c.id, "note", `Notfall-Mail an das Büro gesendet (${sentTo.join(", ")})`);
}
