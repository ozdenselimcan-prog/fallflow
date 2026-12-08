import type { Metadata } from "next";
import { Check, Phone } from "lucide-react";
import { Footer } from "@/components/landing/footer";
import { CustomerAvatar, RooferLogo } from "@/components/landing/example-avatars";
import { MailCard } from "@/components/landing/hero-chat";
import { GmailLogo, OutlookLogo } from "@/components/landing/mail-logos";
import { ManagedSetupForm } from "@/components/landing/managed-setup-form";
import { Navbar } from "@/components/landing/navbar";
import { SetupRequestForm } from "@/components/landing/setup-request-form";
import { siteConfig } from "@/lib/config/site";
import { PILOT_OFFER, plans } from "@/lib/config/pricing";

const regular = plans.find((p) => p.id === "starter")?.priceEur ?? 99;
const price = PILOT_OFFER.active ? PILOT_OFFER.priceEur : regular;

export const metadata: Metadata = {
  title: "Wir richten FallFlow für Sie ein",
  description: "Ein paar Fragen zu Ihrem Betrieb beantworten – wir richten FallFlow komplett für Sie ein und schicken Ihnen den fertigen Zugang. 7 Tage kostenlos.",
  alternates: { canonical: "/einrichtung" },
};

const points = [
  "Ein paar Fragen zu Ihrem Betrieb – dauert etwa 5 Minuten",
  "Wir richten Leistungen, Rückfragen und Texte ein und prüfen alles persönlich",
  "Sie bekommen den fertigen Zugang per E-Mail und verbinden Ihr Postfach – gern mit uns am Telefon",
];

const trust = [
  "FallFlow beantwortet nur Kundenanfragen – Rechnungen, Werbung und private Mails nicht.",
  "Nichts wird gelöscht oder verschoben. Den Zugang trennen Sie jederzeit.",
  "Beim ersten Anmelden hinterlegen Sie eine Zahlungsmethode – die ersten 7 Tage sind kostenlos, vorher jederzeit kündbar.",
];

/**
 * Seite für die Einrichtung durch uns (Ziel des QR-Codes in den Briefen). Am Handy kommt der Fragebogen direkt nach
 * Überschrift und Preis; Beispiel, Ablauf und Vertrauen stehen darunter. Am Rechner: links Infos, rechts der Fragebogen.
 */
export default async function SetupPage({ searchParams }: PageProps<"/einrichtung">) {
  const raw = await searchParams;
  const referral = typeof raw.ref === "string" ? raw.ref.slice(0, 40) : "";
  const trialDays = referral ? 14 : 7;
  return (
    <>
      <Navbar />
      <main className="mx-auto w-full max-w-5xl flex-1 px-4 py-10 sm:px-6 sm:py-14">
        <div className="grid gap-8 lg:grid-cols-[1fr_1.3fr] lg:gap-10">
          {/* Oben: worum es geht und was es kostet */}
          <div className="lg:col-start-1">
            <h1 className="text-3xl font-extrabold tracking-tight text-balance sm:text-4xl">Wir richten FallFlow für Sie ein.</h1>
            <p className="mt-4 text-lg leading-relaxed text-muted-foreground">
              Beantworten Sie ein paar Fragen zu Ihrem Betrieb – danach beantwortet FallFlow Ihre E-Mail-Anfragen automatisch, in Ihrem Namen.
            </p>
            <p className="mt-4 flex flex-wrap items-center gap-x-4 gap-y-2 text-sm text-muted-foreground">
              Funktioniert mit
              <span className="inline-flex items-center gap-1.5 font-medium text-foreground">
                <GmailLogo className="size-5" /> Gmail
              </span>
              <span className="inline-flex items-center gap-1.5 font-medium text-foreground">
                <OutlookLogo className="size-5" /> Outlook
              </span>
              und GMX, web.de, T-Online &amp; Co.
            </p>
            <div className="mt-6 grid grid-cols-3 overflow-hidden rounded-xl border border-border text-center text-sm">
              <div className="p-3">
                <p className="text-lg font-bold">{trialDays} Tage</p>
                <p className="text-xs text-muted-foreground">kostenlos testen</p>
              </div>
              <div className="border-x border-border bg-muted/60 p-3">
                <p className="text-lg font-bold">
                  {price} €{PILOT_OFFER.active && <s className="ml-1 text-xs font-normal text-muted-foreground">{regular} €</s>}
                </p>
                <p className="text-xs text-muted-foreground">{PILOT_OFFER.active ? `im Monat, dauerhaft für die ersten ${PILOT_OFFER.slots} Betriebe` : "im Monat"}</p>
              </div>
              <div className="p-3">
                <p className="text-lg font-bold">monatlich</p>
                <p className="text-xs text-muted-foreground">kündbar</p>
              </div>
            </div>
          </div>

          {/* Fragebogen: am Handy direkt hier, am Rechner rechts über die ganze Höhe */}
          <div id="fragebogen" className="scroll-mt-20 rounded-2xl border border-border bg-card p-6 shadow-sm sm:p-8 lg:col-start-2 lg:row-span-2 lg:row-start-1 lg:self-start">
            <ManagedSetupForm referral={referral} />
          </div>

          {/* Darunter: Beispiel, Ablauf, Vertrauen, Telefon */}
          <div className="space-y-8 lg:col-start-1">
            <div className="space-y-3" aria-label="Beispiel: Kunden-E-Mail und Antwort von FallFlow">
              <p className="text-xs font-semibold tracking-wider text-muted-foreground">SO ANTWORTET FALLFLOW FÜR SIE</p>
              <MailCard from="Thomas Weber" subject="Sturmschaden am Dach" time="21:07" avatar={<CustomerAvatar className="size-10" />} delay={0}>
                Hallo, nach dem Sturm fehlen bei uns Ziegel. Können Sie sich das anschauen?
              </MailCard>
              <MailCard from="Dachdeckerei Ziegler" subject="Re: Sturmschaden am Dach" time="21:09" ours avatar={<RooferLogo className="size-10" />} delay={300}>
                Guten Abend Herr Weber, danke für Ihre Nachricht! Schicken Sie uns bitte 2–3 Fotos vom Schaden und Ihre Adresse – einfach als Antwort auf diese E-Mail.
              </MailCard>
            </div>
            <div>
              <h2 className="font-semibold">So geht es weiter</h2>
              <ul className="mt-3 space-y-3">
                {points.map((p) => (
                  <li key={p} className="flex items-start gap-3">
                    <Check className="mt-0.5 size-5 shrink-0 text-success" />
                    {p}
                  </li>
                ))}
              </ul>
            </div>
            <div>
              <h2 className="font-semibold">Ihr Postfach bleibt Ihr Postfach</h2>
              <ul className="mt-3 space-y-3 text-sm text-muted-foreground">
                {trust.map((t) => (
                  <li key={t} className="flex items-start gap-3">
                    <Check className="mt-0.5 size-4 shrink-0 text-success" />
                    {t}
                  </li>
                ))}
              </ul>
            </div>
            <a href={`tel:${siteConfig.phone.replace(/ /g, "")}`} className="flex items-center gap-3 rounded-xl border border-border p-4 hover:bg-muted/60">
              <span className="flex size-10 shrink-0 items-center justify-center rounded-full bg-accent-soft text-accent">
                <Phone className="size-5" />
              </span>
              <span>
                <span className="block text-sm text-muted-foreground">Lieber persönlich? Rufen Sie mich an:</span>
                <span className="text-lg font-bold">{siteConfig.phone}</span>
              </span>
            </a>
          </div>
        </div>
        <details className="mx-auto mt-12 max-w-xl rounded-2xl border border-border bg-card p-6">
          <summary className="cursor-pointer font-semibold">Lieber kurz telefonieren? Rückruf anfordern</summary>
          <p className="mt-2 mb-5 text-sm text-muted-foreground">Wir melden uns in der Regel innerhalb eines Werktags und richten FallFlow gemeinsam mit Ihnen ein.</p>
          <SetupRequestForm />
        </details>
      </main>
      <Footer />
    </>
  );
}
