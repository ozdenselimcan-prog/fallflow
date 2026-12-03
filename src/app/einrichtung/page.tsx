import type { Metadata } from "next";
import { ArrowDown, Check, Mail, Phone, Sparkles } from "lucide-react";
import Link from "next/link";
import { buttonStyles } from "@/components/ui/button";
import { Footer } from "@/components/landing/footer";
import { ManagedSetupForm } from "@/components/landing/managed-setup-form";
import { Navbar } from "@/components/landing/navbar";
import { SetupRequestForm } from "@/components/landing/setup-request-form";
import { siteConfig } from "@/lib/config/site";
import { PILOT_OFFER, plans } from "@/lib/config/pricing";

const regular = plans.find((p) => p.id === "starter")?.priceEur ?? 99;

/** Kurzes Beispiel für alle, die FallFlow noch nicht kennen (z. B. über den QR-Code im Brief). */
function Example() {
  return (
    <div className="mt-6 space-y-2.5 rounded-2xl border border-border bg-muted/50 p-4 text-sm leading-relaxed">
      <p className="text-xs font-semibold tracking-wider text-muted-foreground">SO ARBEITET FALLFLOW</p>
      <div className="max-w-[92%] rounded-2xl rounded-bl-md border border-zinc-200 bg-white px-3.5 py-2.5">
        <p className="mb-0.5 flex items-center gap-1.5 text-xs font-semibold text-zinc-500">
          <Mail className="size-3.5" /> Kunde · 21:07
        </p>
        Hallo, nach dem Sturm fehlen bei uns Ziegel. Können Sie sich das anschauen?
      </div>
      <div className="ml-auto max-w-[92%] rounded-2xl rounded-br-md bg-zinc-900 px-3.5 py-2.5 text-white">
        <p className="mb-0.5 flex items-center gap-1.5 text-xs font-semibold text-zinc-300">
          <Sparkles className="size-3.5" /> FallFlow für Ihren Betrieb · 21:09
        </p>
        Guten Abend Herr Weber, danke für Ihre Nachricht! Schicken Sie uns bitte 2–3 Fotos vom Schaden und Ihre Adresse – dann melden wir uns mit einem Termin.
      </div>
      <p className="text-muted-foreground">Jeder Kunde bekommt in wenigen Minuten eine Antwort – mit Ihren Worten, aus Ihrem Postfach. Sie bekommen den fertig vorbereiteten Auftrag.</p>
    </div>
  );
}

export const metadata: Metadata = {
  title: "Wir richten FallFlow für Sie ein",
  description: "Ein paar Fragen zu Ihrem Betrieb beantworten – wir richten FallFlow komplett für Sie ein und schicken Ihnen den fertigen Zugang. Kostenlos.",
  alternates: { canonical: "/einrichtung" },
};

const points = [
  "Ein paar Fragen zu Ihrem Betrieb – dauert etwa 5 Minuten",
  "Wir richten Leistungen, Rückfragen und Texte für jede Leistung ein",
  "Wir prüfen alles persönlich, bevor es losgeht",
  "Sie bekommen den fertigen Zugang per E-Mail und testen 7 Tage kostenlos",
];

export default function SetupPage() {
  return (
    <>
      <Navbar />
      <main className="mx-auto w-full max-w-5xl flex-1 px-4 py-10 sm:px-6 sm:py-14">
        <div className="grid gap-10 lg:grid-cols-[1fr_1.3fr]">
          <div>
            <h1 className="text-3xl font-extrabold tracking-tight text-balance sm:text-4xl">Wir richten FallFlow für Sie ein.</h1>
            <p className="mt-4 text-lg leading-relaxed text-muted-foreground">Keine Lust auf Einstellungen? Erzählen Sie uns kurz von Ihrem Betrieb – den Rest machen wir.</p>
            <a href="#fragebogen" className={buttonStyles({ size: "lg", className: "mt-5 w-full lg:hidden" })}>
              Jetzt starten <ArrowDown className="size-4" />
            </a>
            <Example />
            <ul className="mt-6 space-y-3">
              {points.map((p) => (
                <li key={p} className="flex items-start gap-3">
                  <Check className="mt-0.5 size-5 shrink-0 text-accent" />
                  {p}
                </li>
              ))}
            </ul>
            <div className="mt-6 grid grid-cols-3 overflow-hidden rounded-xl border border-border text-center text-sm">
              <div className="p-3">
                <p className="text-lg font-bold">7 Tage</p>
                <p className="text-xs text-muted-foreground">kostenlos testen</p>
              </div>
              <div className="border-x border-border bg-muted/60 p-3">
                <p className="text-lg font-bold">
                  {PILOT_OFFER.active ? PILOT_OFFER.priceEur : regular} €{PILOT_OFFER.active && <s className="ml-1 text-xs font-normal text-muted-foreground">{regular} €</s>}
                </p>
                <p className="text-xs text-muted-foreground">{PILOT_OFFER.active ? `pro Monat, dauerhaft für die ersten ${PILOT_OFFER.slots} Betriebe` : "pro Monat"}</p>
              </div>
              <div className="p-3">
                <p className="text-lg font-bold">monatlich</p>
                <p className="text-xs text-muted-foreground">kündbar</p>
              </div>
            </div>
            <a href={`tel:${siteConfig.phone.replace(/ /g, "")}`} className="mt-6 flex items-center gap-3 rounded-xl border border-border p-4 hover:bg-muted/60">
              <span className="flex size-10 shrink-0 items-center justify-center rounded-full bg-accent-soft text-accent">
                <Phone className="size-5" />
              </span>
              <span>
                <span className="block text-sm text-muted-foreground">Lieber persönlich? Rufen Sie mich an:</span>
                <span className="text-lg font-bold">{siteConfig.phone}</span>
              </span>
            </a>
            <p className="mt-8 text-sm text-muted-foreground">
              Lieber gleich selbst loslegen?{" "}
              <Link href="/signup" className="font-medium text-foreground underline underline-offset-2">
                7 Tage kostenlos testen
              </Link>
            </p>
          </div>
          <div id="fragebogen" className="scroll-mt-20 rounded-2xl border border-border bg-card p-6 shadow-sm sm:p-8">
            <ManagedSetupForm />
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
