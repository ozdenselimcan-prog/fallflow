import { ATTENTION_KEY, attentionOf } from "@/lib/cases/attention";
import type { Store } from "@/lib/data/store";
import type { CaseMessage, CaseRecord } from "@/lib/data/types";
import type { SentMail } from "@/lib/integrations/email";
import { refreshCase } from "./case-ops";

/** Mails, die FallFlow selbst verschickt hat, liegen ebenfalls unter „Gesendet“ – so nah daran zählt eine Mail als unsere. */
const OWN_MAIL_WINDOW_MS = 3 * 60_000;

/**
 * Hat der Betrieb dem Kunden selbst geschrieben (in Gmail, Outlook …), nachdem dieser zuletzt geschrieben hat?
 * Mails von FallFlow zählen nicht: Sie tragen eine Kennzeichnung (die der Anbieter schon herausfiltert) und liegen
 * zeitlich direkt bei einer Nachricht, die FallFlow im Fall gespeichert hat.
 */
export function answeredElsewhere(c: Pick<CaseRecord, "fields">, messages: Pick<CaseMessage, "role" | "createdAt">[], sent: SentMail[]): SentMail | null {
  const email = (c.fields.email ?? "").trim().toLowerCase();
  if (!email) return null;
  const lastCustomer = Math.max(0, ...messages.filter((m) => m.role === "user").map((m) => Date.parse(m.createdAt)));
  const ours = messages.filter((m) => m.role !== "user").map((m) => Date.parse(m.createdAt));
  return (
    sent.find((s) => {
      const at = Date.parse(s.sentAt);
      return s.to.includes(email) && at > lastCustomer && !ours.some((t) => Math.abs(t - at) < OWN_MAIL_WINDOW_MS);
    }) ?? null
  );
}

/**
 * Offene Anfragen („Ihre Antwort nötig“), die der Betrieb inzwischen selbst aus seinem Mailprogramm beantwortet hat, als
 * erledigt markieren – wie bei einer Antwort direkt in FallFlow. Gibt die Anzahl erledigter Anfragen zurück.
 */
export async function resolveAnsweredElsewhere(store: Store, loadSent: () => Promise<SentMail[]>): Promise<number> {
  const open = (await store.listCases()).filter((c) => c.status === "NEEDS_REPLY" && attentionOf(c.fields) && c.fields.email);
  if (!open.length) return 0;
  const sent = await loadSent();
  if (!sent.length) return 0;
  let resolved = 0;
  for (const c of open) {
    const hit = answeredElsewhere(c, await store.listMessages(c.id), sent);
    if (!hit) continue;
    await store.updateCase(c.id, { fields: { [ATTENTION_KEY]: "" }, keepTimestamp: true });
    await store.addEvent(c.id, "note", "Sie haben dem Kunden aus Ihrem E-Mail-Programm geantwortet – die Anfrage ist damit abgehakt.");
    await refreshCase(store, c.id, { hint: "waiting", touch: false });
    resolved++;
  }
  return resolved;
}
