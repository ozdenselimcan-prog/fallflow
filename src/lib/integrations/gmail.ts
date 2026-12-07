import { ImapFlow } from "imapflow";
import { simpleParser, type ParsedMail } from "mailparser";
import nodemailer from "nodemailer";
import { replySubject, stripHtml, type InboundAttachment, type InboundEmail, type MailSyncProvider, type ProviderTokens, type SentMail } from "./email";

const MAX_ATTACHMENT_BYTES = 10 * 1024 * 1024;

/**
 * Generische E-Mail-Verbindung per IMAP (Abruf) und SMTP (Versand) mit den eigenen Zugangsdaten des
 * Büros – kein OAuth, keine Google-/Microsoft-App-Überprüfung nötig. Funktioniert mit jedem Anbieter,
 * der IMAP/SMTP anbietet (Gmail per App-Passwort, Outlook, GMX, Web.de, IONOS, Strato, eigene Domain …).
 * Der Provider-Name "gmail" ist nur noch der interne Bezeichner (DB-Spalte, Route) aus der Zeit, als es
 * ausschließlich Gmail-OAuth war – nach außen heißt das Label jetzt einfach "E-Mail".
 */

export interface ImapSmtpCredentials {
  email: string;
  password: string;
  imapHost: string;
  imapPort: number;
  smtpHost: string;
  smtpPort: number;
  /** Weiterleitung (z. B. Outlook/Microsoft 365 → Gmail): Adresse, die die Kunden kennen – Antworten gehen dorthin zurück. */
  replyTo?: string;
  /** Anzeigename als Absender (Büroname), damit die Kunden sehen, von wem die Mail kommt. */
  senderName?: string;
}

function parseCreds(tokens: ProviderTokens): ImapSmtpCredentials {
  return JSON.parse(tokens.accessToken) as ImapSmtpCredentials;
}

export function encodeCredentials(creds: ImapSmtpCredentials): string {
  return JSON.stringify(creds);
}

async function withImapClient<T>(creds: ImapSmtpCredentials, fn: (client: ImapFlow) => Promise<T>): Promise<T> {
  const client = new ImapFlow({
    host: creds.imapHost,
    port: creds.imapPort,
    secure: creds.imapPort !== 143,
    auth: { user: creds.email, pass: creds.password },
    logger: false,
  });
  await client.connect();
  try {
    return await fn(client);
  } finally {
    await client.logout().catch(() => client.close());
  }
}

function smtpTransport(creds: ImapSmtpCredentials) {
  return nodemailer.createTransport({
    host: creds.smtpHost,
    port: creds.smtpPort,
    secure: creds.smtpPort === 465,
    auth: { user: creds.email, pass: creds.password },
  });
}

export const gmailProvider: MailSyncProvider = {
  id: "gmail",
  label: "E-Mail",
  // Kein globales App-Secret nötig (jedes Büro bringt seine eigenen Zugangsdaten mit), daher immer "konfiguriert".
  missingConfig: () => [],

  async testConnection(tokens) {
    const creds = parseCreds(tokens);
    try {
      await withImapClient(creds, async (client) => {
        await client.mailboxOpen("INBOX");
      });
    } catch (err) {
      // ImapFlow meldet nur „Command failed“ – Details (abgelehnte Anmeldung, Text des Servers) stehen in eigenen Feldern.
      const e = err as { authenticationFailed?: boolean; responseText?: string; serverResponseCode?: string; message?: string };
      if (e.authenticationFailed || e.serverResponseCode === "AUTHENTICATIONFAILED") throw new Error(`AUTHENTICATIONFAILED${e.responseText ? `: ${e.responseText}` : ""}`);
      throw new Error([e.message, e.responseText].filter(Boolean).join(": ") || "unbekannter Fehler");
    }
    await smtpTransport(creds).verify();
  },

  async fetchNewMessages(tokens, sinceIso) {
    const creds = parseCreds(tokens);
    const since = new Date(sinceIso ?? Date.now() - 86_400_000);
    return withImapClient(creds, async (client) => {
      const out: InboundEmail[] = [];
      await readMailbox(client, "INBOX", false, since, out);
      // Zusätzlich den Junk-/Spam-Ordner: Kundenanfragen landen dort manchmal fälschlich (siehe mail-sync.ts).
      try {
        const boxes = await client.list();
        const junk = boxes.find((b) => b.specialUse === "\\Junk") ?? boxes.find((b) => /^(junk|spam|junk-e-mail|junk e-mail|spamverdacht)$/i.test(b.name));
        if (junk) await readMailbox(client, junk.path, true, since, out);
      } catch (err) {
        console.error("[mail] Junk-Ordner konnte nicht gelesen werden:", err instanceof Error ? err.message : "unbekannt");
      }
      return out;
    });
  },

  async sendReply(tokens, to, subject, body, attachments, reply) {
    const creds = parseCreds(tokens);
    await smtpTransport(creds).sendMail({
      from: creds.senderName ? { name: creds.senderName, address: creds.email } : creds.email,
      // Bei Weiterleitung antworten die Kunden an die gewohnte Büro-Adresse (die wiederum hierher weiterleitet).
      ...(creds.replyTo ? { replyTo: creds.replyTo } : {}),
      // Echte Antwort auf die Mail des Kunden (gleicher Gesprächsverlauf) – landet deutlich seltener im Spam.
      ...(reply?.messageId ? { inReplyTo: reply.messageId, references: reply.messageId } : {}),
      to,
      subject: reply ? replySubject(reply.subject, subject) : subject,
      text: body,
      attachments: attachments?.map((a) => ({ filename: a.filename, content: Buffer.from(a.bytes), contentType: a.mime })),
      // RFC 3834: markiert die Mail als automatisch versendet, damit andere automatische Systeme (z. B. ein
      // Abwesenheitsassistent oder ein anderes Büro, das ebenfalls FallFlow nutzt) sie nicht wiederum
      // automatisch beantworten – verhindert Endlosschleifen zwischen zwei auto-antwortenden Postfächern.
      headers: { "Auto-Submitted": "auto-replied", "X-FallFlow-Auto": "auto-replied" },
    });
  },

  async fetchSentByOwner(tokens, sinceIso) {
    const creds = parseCreds(tokens);
    const since = new Date(sinceIso);
    return withImapClient(creds, async (client) => {
      const boxes = await client.list();
      const sent =
        boxes.find((b) => b.specialUse === "\\Sent") ??
        boxes.find((b) => /^(sent|gesendet|gesendete (objekte|elemente|nachrichten)|sent (items|messages|mail)|postausgang)$/i.test(b.name));
      if (!sent) return [];
      const lock = await client.getMailboxLock(sent.path);
      try {
        // IMAP sucht nur tagesgenau – die genaue Zeit prüft answeredElsewhere.
        const uids = await client.search({ since }, { uid: true });
        const recent = (uids || []).slice(-50);
        const out: SentMail[] = [];
        if (!recent.length) return out;
        for await (const msg of client.fetch(recent, { envelope: true, headers: ["auto-submitted", "x-fallflow-auto"] }, { uid: true })) {
          const head = msg.headers?.toString() ?? "";
          // Von FallFlow verschickt (automatische Antworten und Antworten aus FallFlow) – zählt nicht.
          if (isFallFlowMail(head)) continue;
          const to = [...(msg.envelope?.to ?? []), ...(msg.envelope?.cc ?? [])].map((a) => (a.address ?? "").toLowerCase()).filter(Boolean);
          const date = msg.envelope?.date;
          if (to.length && date) out.push({ to, sentAt: new Date(date).toISOString() });
        }
        return out;
      } finally {
        lock.release();
      }
    });
  },
};

/** Liest die Mails seit `since` aus einem Ordner (höchstens die letzten 20) und hängt sie an `out` an. */
async function readMailbox(client: ImapFlow, path: string, junk: boolean, since: Date, out: InboundEmail[]): Promise<void> {
  const lock = await client.getMailboxLock(path);
  try {
    const uids = await client.search({ since }, { uid: true });
    const recent = (uids || []).slice(-20);
    if (!recent.length) return;
    for await (const msg of client.fetch(recent, { source: true, uid: true }, { uid: true })) {
      if (!msg.source) continue;
      const parsed = await simpleParser(msg.source);
      // UIDs gelten nur je Ordner – Junk-Mails bekommen ein eigenes Präfix, damit sie nicht mit dem Posteingang kollidieren.
      out.push(toInboundEmail(parsed, junk ? `junk:${msg.uid}` : String(msg.uid), junk));
    }
  } finally {
    lock.release();
  }
}

/** Wandelt eine geparste Mail in das Format, das der Postfach-Abruf (mail-sync.ts) verarbeitet. */
export function toInboundEmail(parsed: ParsedMail, externalId: string, junk = false): InboundEmail {
  // Übernommen werden PDFs sowie echte Foto-Anhänge (z. B. Grundriss/Energieausweis als Foto) in
  // vernünftiger Größe – Bilder in Signaturen (inline, klein) und große Dateien werden ignoriert.
  const isImage = (a: { contentType: string; contentDisposition?: string; content?: Buffer }) =>
    ["image/jpeg", "image/png", "image/webp"].includes(a.contentType) && a.contentDisposition === "attachment" && (a.content?.length ?? 0) >= 20_000;
  // Manche Mailprogramme schicken PDFs als "application/octet-stream" o. Ä. – daher auch am Dateiinhalt
  // ("%PDF") bzw. an der Endung .pdf erkennen, sonst landet die PDF des Kunden nicht in der Fallakte.
  const isPdf = (a: { contentType: string; filename?: string; content?: Buffer }) =>
    a.contentType === "application/pdf" || /\.pdf$/i.test(a.filename ?? "") || a.content?.subarray(0, 5).toString("latin1") === "%PDF-";
  const accepted = (a: { contentType: string; contentDisposition?: string; filename?: string; content?: Buffer }) =>
    (isPdf(a) || isImage(a)) && Boolean(a.content) && (a.content?.length ?? 0) > 0 && (a.content?.length ?? 0) <= MAX_ATTACHMENT_BYTES;
  // Vom Kunden bewusst angehängte Dateien, die nicht übernommen werden können (HEIC-Fotos, Word, zu groß …) –
  // das Büro bekommt in der Fallakte einen Hinweis. Kleine Bilder (Logos in Signaturen) zählen nicht.
  const skippedAttachments = (parsed.attachments ?? [])
    .filter((a) => !accepted(a) && (a.content?.length ?? 0) >= 20_000 && (a.contentDisposition === "attachment" || !a.contentType.startsWith("image/")))
    .map((a) => a.filename || "Datei ohne Namen");
  const attachments: InboundAttachment[] = (parsed.attachments ?? [])
    .filter(accepted)
    .map((a) => {
      const pdf = isPdf(a);
      return { filename: a.filename || (pdf ? "dokument.pdf" : "foto"), mime: pdf ? "application/pdf" : a.contentType, bytes: new Uint8Array(a.content) };
    });
  // RFC 3834: "Auto-Submitted: no" (oder fehlend) = normale Mail eines Menschen; jeder andere Wert
  // (z. B. "auto-replied", "auto-generated") kommt von einem automatisch antwortenden System – das darf
  // niemals wieder automatisch beantwortet werden, sonst entsteht eine Endlosschleife (z. B. mit einer
  // Abwesenheitsnotiz oder einem anderen Büro, das ebenfalls FallFlow nutzt).
  const autoSubmittedHeader = parsed.headers.get("auto-submitted");
  const autoSubmitted = (typeof autoSubmittedHeader === "string" && autoSubmittedHeader.toLowerCase() !== "no") || parsed.headers.has("x-fallflow-auto");
  return {
    externalId,
    messageId: parsed.messageId || undefined,
    junk,
    from: parsed.from?.text ?? "",
    subject: parsed.subject ?? "",
    body: (parsed.text ?? stripHtml(typeof parsed.html === "string" ? parsed.html : "")).slice(0, 4000),
    receivedAt: (parsed.date ?? new Date()).toISOString(),
    attachments,
    skippedAttachments,
    autoSubmitted,
  };
}

/** Kopfzeilen einer gesendeten Mail: von FallFlow verschickt (automatische Antwort oder Antwort aus FallFlow)? */
export function isFallFlowMail(headers: string): boolean {
  return /x-fallflow-auto:/i.test(headers) || /auto-submitted:[ \t]*(?!no\b)[^\s]/i.test(headers);
}
