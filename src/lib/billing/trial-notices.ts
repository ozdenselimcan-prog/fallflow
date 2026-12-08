import { getPlan, pilotPriceFor } from "@/lib/config/pricing";
import { siteConfig } from "@/lib/config/site";
import type { Store } from "@/lib/data/store";
import { officeRecipients } from "@/lib/intake/notify";
import { sendResendMail } from "@/lib/integrations/resend";
import { cardlessTrialEnd } from "./access";

const DAY = 86_400_000;
/** So lange vor dem Ende kommt der erste Hinweis. */
const SOON_MS = 2 * DAY;
/** Schon länger abgelaufen (z. B. alte, verlassene Testkonten beim ersten Durchlauf): keine Mail mehr. */
const TOO_LATE_MS = 3 * DAY;

export type TrialNotice = "soon" | "ended";

/** Welcher Hinweis ist jetzt fällig? (rein, für Tests) */
export function dueTrialNotice(endIso: string | null, sent: string[], now = Date.now()): TrialNotice | "skip" | null {
  if (!endIso) return null;
  const end = Date.parse(endIso);
  if (now >= end) {
    if (sent.includes("ended")) return null;
    return now - end > TOO_LATE_MS ? "skip" : "ended";
  }
  return end - now <= SOON_MS && !sent.includes("soon") ? "soon" : null;
}

const formatDay = (iso: string) => new Intl.DateTimeFormat("de-DE", { weekday: "long", day: "2-digit", month: "2-digit", timeZone: "Europe/Berlin" }).format(new Date(iso));

/**
 * Der Betrieb loggt sich selten ein – deshalb per E-Mail: 2 Tage vor Ende der kostenlosen Testphase ein Hinweis, und am
 * Ende die Nachricht, dass FallFlow pausiert (sonst glaubt er, FallFlow antwortet weiter, während Kunden leer ausgehen).
 * Jeder Hinweis geht nur einmal raus. Gibt true zurück, wenn eine Mail verschickt wurde.
 */
export async function sendTrialNotice(store: Store, now = Date.now()): Promise<boolean> {
  const [company, subscription] = await Promise.all([store.getCompany(), store.getSubscription()]);
  // Testphase MIT Karte (Stripe): 2 Tage vorher fair daran erinnern, dass danach abgebucht wird – und wie man kündigt.
  if (subscription.stripeCustomerId && subscription.status === "trialing" && subscription.currentPeriodEnd && !subscription.cancelAtPeriodEnd) {
    const sentCard = company.businessProfile.trialNotices ?? [];
    const left = Date.parse(subscription.currentPeriodEnd) - now;
    if (left <= 0 || left > SOON_MS || sentCard.includes("card-soon")) return false;
    const to = await officeRecipients(store, (await store.getAssistant()).notifyEmail);
    if (!to.length) return false;
    const handled = (await store.listCases()).length;
    const price = pilotPriceFor(subscription.plan) ?? getPlan(subscription.plan).priceEur;
    const day = formatDay(subscription.currentPeriodEnd);
    const text = [
      `Ihre kostenlose Testphase endet am ${day}.`,
      handled ? `Bisher hat FallFlow ${handled} ${handled === 1 ? "Kundenanfrage" : "Kundenanfragen"} für Sie bearbeitet.` : "",
      `Danach läuft FallFlow ganz normal weiter – ${price} € im Monat, abgebucht von Ihrer hinterlegten Zahlungsmethode, monatlich kündbar.`,
      `Sie möchten nicht weitermachen? Dann kündigen Sie bis dahin mit einem Klick – es entstehen keine Kosten:\n${siteConfig.appUrl}/dashboard/settings/billing`,
      `Fragen? Antworten Sie einfach auf diese E-Mail oder rufen Sie an: ${siteConfig.phone}`,
    ];
    let ok = false;
    for (const email of to) {
      await sendResendMail({ fromName: "FallFlow", to: email, replyTo: [siteConfig.supportEmail], subject: `FallFlow: Ihre Testphase endet am ${day}`, text: text.filter(Boolean).join("\n\n") })
        .then(() => (ok = true))
        .catch((err) => console.error("[trial-notice] Versand an", email, "fehlgeschlagen:", err instanceof Error ? err.message : "unbekannt"));
    }
    if (ok) await store.updateCompany({ businessProfile: { ...company.businessProfile, trialNotices: [...new Set([...sentCard, "card-soon"])] } });
    return ok;
  }
  // Von uns eingerichtet, aber noch nicht freigeschaltet: Die Testphase hat für den Betrieb noch gar nicht begonnen.
  const setup = company.businessProfile.managedSetup;
  if (setup && setup.status !== "released") return false;
  // Von uns eingerichtet, Postfach aber noch nie verbunden: Die Testtage zählen noch gar nicht (startTrialOnConnect).
  if (setup && !setup.trialStartedAt && !setup.trialUsedBefore) return false;
  const end = cardlessTrialEnd(company, subscription);
  const sent = company.businessProfile.trialNotices ?? [];
  const due = dueTrialNotice(end, sent, now);
  if (!due || !end) return false;
  const mark = (kind: TrialNotice) => store.updateCompany({ businessProfile: { ...company.businessProfile, trialNotices: [...new Set([...sent, kind])] } });
  if (due === "skip") {
    await mark("ended");
    return false;
  }

  const to = await officeRecipients(store, (await store.getAssistant()).notifyEmail);
  if (!to.length) return false;
  const handled = (await store.listCases()).length;
  const price = pilotPriceFor(subscription.plan) ?? getPlan(subscription.plan).priceEur;
  const handledLine = handled ? `Bisher hat FallFlow ${handled} ${handled === 1 ? "Kundenanfrage" : "Kundenanfragen"} für Sie bearbeitet.` : "";
  const mail =
    due === "soon"
      ? {
          subject: `FallFlow: Ihre Testphase endet am ${formatDay(end)}`,
          text: [
            `Ihre kostenlose Testphase endet am ${formatDay(end)}.`,
            handledLine,
            `Damit FallFlow danach weiter für Sie antwortet, wählen Sie einfach Ihren Tarif – ${price} € im Monat, monatlich kündbar:\n${siteConfig.appUrl}/dashboard/settings/billing`,
            "Wenn Sie nichts tun, pausiert FallFlow einfach. Es entstehen keine Kosten.",
          ],
        }
      : {
          subject: "FallFlow ist pausiert – Ihre Kunden bekommen keine automatische Antwort mehr",
          text: [
            "Ihre kostenlose Testphase ist abgelaufen, deshalb ist FallFlow jetzt pausiert: Neue Kundenanfragen werden nicht mehr automatisch beantwortet, und laufende Anfragen werden nicht weiter bearbeitet. Die E-Mails liegen wie gewohnt in Ihrem Postfach – bitte antworten Sie dort selbst.",
            handledLine,
            `Weiter mit FallFlow – ${price} € im Monat, monatlich kündbar:\n${siteConfig.appUrl}/dashboard/payment`,
            `Fragen? Antworten Sie einfach auf diese E-Mail oder rufen Sie an: ${siteConfig.phone}`,
          ],
        };

  let delivered = false;
  for (const email of to) {
    await sendResendMail({ fromName: "FallFlow", to: email, replyTo: [siteConfig.supportEmail], subject: mail.subject, text: mail.text.filter(Boolean).join("\n\n") })
      .then(() => (delivered = true))
      .catch((err) => console.error("[trial-notice] Versand an", email, "fehlgeschlagen:", err instanceof Error ? err.message : "unbekannt"));
  }
  // Nur als verschickt merken, wenn es geklappt hat – sonst beim nächsten Durchlauf erneut versuchen.
  if (delivered) await mark(due);
  return delivered;
}
