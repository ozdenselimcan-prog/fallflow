import { ArrowRight, Check, Sparkles, X } from "lucide-react";
import Link from "next/link";
import type { ReactNode } from "react";
import { buttonStyles } from "@/components/ui/button";
import { GmailLogo, OutlookLogo } from "@/components/landing/mail-logos";
import { Card } from "@/components/ui/card";
import { PILOT_OFFER, plans } from "@/lib/config/pricing";

/** Preis in der Hero-Zeile: Einführungspreis, solange er gilt, sonst der kleinste Plan. */
const price = PILOT_OFFER.active ? PILOT_OFFER.priceEur : Math.min(...plans.map((p) => p.priceEur));

/** Eine E-Mail im Beispiel-Postfach: Absender, Betreff, Text – damit sofort klar ist, dass es um E-Mails geht. */
function MailCard({ from, subject, time, ours, delay, children }: { from: string; subject: string; time: string; ours?: boolean; delay: number; children: ReactNode }) {
  return (
    <div className={`hero-reveal rounded-xl border bg-white text-left shadow-sm ${ours ? "border-accent/40 ring-1 ring-accent/15" : "border-zinc-200"}`} style={{ animationDelay: `${delay}ms` }}>
      <div className="flex items-start gap-3 border-b border-zinc-100 px-4 py-3">
        <span className={`flex size-9 shrink-0 items-center justify-center rounded-full text-sm font-bold ${ours ? "bg-zinc-900 text-white" : "bg-zinc-100 text-zinc-600"}`}>
          {ours ? <Sparkles className="size-4" /> : from.charAt(0)}
        </span>
        <div className="min-w-0 flex-1">
          <p className="flex items-baseline justify-between gap-2 text-sm">
            <span className="truncate font-semibold text-zinc-900">{from}</span>
            <span className="shrink-0 text-xs text-zinc-500">{time}</span>
          </p>
          <p className="truncate text-sm text-zinc-700">{subject}</p>
        </div>
      </div>
      <p className="px-4 py-3 text-[14.5px] leading-relaxed text-zinc-700">{children}</p>
    </div>
  );
}

/** Startseite: sagt in einem Satz, dass es um E-Mail-Anfragen geht – daneben ein kleines Postfach mit Anfrage und Antwort. */
export function HeroChat() {
  return (
    <section id="produkt" className="hero-grid-bg relative overflow-hidden">
      <div className="relative z-10 mx-auto grid max-w-6xl items-center gap-10 px-4 py-12 sm:px-6 lg:grid-cols-[1.1fr_1fr] lg:gap-14 lg:py-20">
        <div className="text-center lg:text-left">
          <span className="hero-reveal mb-5 inline-flex items-center gap-2 rounded-full border border-zinc-200 bg-white/80 px-4 py-1.5 text-[13px] font-medium text-zinc-600 shadow-sm">
            <GmailLogo className="size-3.5" />
            <OutlookLogo className="size-3.5" />
            E-Mail-Automatik für Handwerksbetriebe
          </span>
          <h1 className="hero-reveal text-balance text-[clamp(2rem,4.4vw+0.6rem,3.5rem)] font-black leading-[1.07] tracking-[-0.03em] text-zinc-900 [animation-delay:80ms]">
            Ihre E-Mail-Anfragen –
            <span className="mt-1 block text-zinc-400">automatisch beantwortet.</span>
          </h1>
          <p className="hero-reveal mx-auto mt-5 max-w-xl text-base leading-relaxed text-zinc-600 [animation-delay:160ms] sm:text-lg lg:mx-0">
            Jede Kundenanfrage bekommt in wenigen Minuten eine Antwort – in Ihrem Namen, aus Ihrem Postfach. FallFlow fragt nach, was fehlt, und Sie bekommen den fertigen Auftrag.
          </p>
          <div className="hero-reveal mt-7 flex flex-col items-center gap-3 [animation-delay:240ms] sm:flex-row sm:justify-center lg:justify-start">
            <Link href="/einrichtung" className={buttonStyles({ size: "lg", className: "w-full sm:w-auto" })}>
              Kostenlos einrichten lassen <ArrowRight className="size-4" />
            </Link>
            <Link href="/demo" className={buttonStyles({ variant: "ghost", size: "lg", className: "w-full border border-zinc-200 bg-white hover:bg-zinc-50 sm:w-auto" })}>
              Demo ansehen
            </Link>
          </div>
          <p className="hero-reveal mt-5 text-sm text-zinc-500 [animation-delay:320ms]">
            7 Tage kostenlos testen · danach <strong className="font-semibold text-zinc-800">{price} € im Monat</strong> · monatlich kündbar
          </p>
          <p className="hero-reveal mt-4 flex flex-wrap items-center justify-center gap-x-4 gap-y-2 text-sm text-zinc-600 [animation-delay:360ms] lg:justify-start">
            <span className="text-zinc-500">Funktioniert mit</span>
            <span className="inline-flex items-center gap-1.5 font-medium">
              <GmailLogo className="size-5" /> Gmail
            </span>
            <span className="inline-flex items-center gap-1.5 font-medium">
              <OutlookLogo className="size-5" /> Outlook
            </span>
            <span className="text-zinc-500">und GMX, web.de, T-Online &amp; Co.</span>
          </p>
        </div>

        <div className="mx-auto flex w-full max-w-md flex-col gap-3" aria-label="Beispiel: Kunden-E-Mail und Antwort von FallFlow">
          <p className="hero-reveal flex items-center gap-2 text-xs font-semibold tracking-wider text-zinc-500 [animation-delay:380ms]">
            <GmailLogo className="size-3.5" />
            <OutlookLogo className="size-3.5" /> IHR POSTFACH
          </p>
          <MailCard from="Thomas Weber" subject="Sturmschaden am Dach" time="21:07" delay={420}>
            Hallo, bei uns fehlen nach dem Sturm ein paar Ziegel, es tropft schon ins Dachfenster. Können Sie sich das anschauen?
          </MailCard>
          <MailCard from="Dachdeckerei Ziegler" subject="Re: Sturmschaden am Dach" time="21:09" ours delay={1100}>
            Guten Abend Herr Weber, danke für Ihre Nachricht! Damit wir das schnell einschätzen können: Schicken Sie uns bitte 2–3 Fotos vom Schaden und Ihre Adresse – einfach als Antwort auf diese E-Mail.
          </MailCard>
          <p className="hero-reveal text-center text-xs text-zinc-500 [animation-delay:1500ms]">Automatisch beantwortet von FallFlow – 2 Minuten nach der Anfrage</p>
        </div>
      </div>
    </section>
  );
}

const without = [
  "Die Anfrage kommt abends rein und liegt bis übermorgen im Postfach.",
  "Sie fragen per Mail nach Adresse und Fotos – und warten wieder.",
  "Für den Termin geht das Hin und Her los.",
  "Der Kunde hat inzwischen den Nächsten gefragt.",
];
const withFf = [
  "Der Kunde bekommt nach 2–3 Minuten eine Antwort – in Ihrem Ton.",
  "Adresse, Fotos und Formular kommen von selbst, FallFlow erinnert nach.",
  "Der Kunde nennt seine Wunschtage – FallFlow findet einen freien Termin.",
  "Sie öffnen morgens einen fertig vorbereiteten Auftrag.",
];

/** Grund 1: Vorher / Nachher. */
export function BeforeAfterSection() {
  return (
    <section className="scroll-mt-16 py-16 sm:py-20">
      <div className="mx-auto max-w-6xl px-4 sm:px-6">
        <h2 className="max-w-3xl text-3xl font-extrabold tracking-tight text-balance sm:text-4xl">Dieselbe Anfrage – zwei Wege.</h2>
        <div className="mt-10 grid gap-4 md:grid-cols-2">
          <Card className="p-6">
            <p className="text-sm font-semibold tracking-wider text-muted-foreground">OHNE FALLFLOW</p>
            <ul className="mt-4 space-y-3">
              {without.map((t) => (
                <li key={t} className="flex gap-2.5 text-[15px] leading-relaxed text-muted-foreground">
                  <X className="mt-1 size-4 shrink-0 text-danger" aria-hidden /> {t}
                </li>
              ))}
            </ul>
          </Card>
          <Card className="border-accent/40 p-6 ring-1 ring-accent/20">
            <p className="text-sm font-semibold tracking-wider text-accent">MIT FALLFLOW</p>
            <ul className="mt-4 space-y-3">
              {withFf.map((t) => (
                <li key={t} className="flex gap-2.5 text-[15px] leading-relaxed">
                  <Check className="mt-1 size-4 shrink-0 text-success" aria-hidden /> {t}
                </li>
              ))}
            </ul>
          </Card>
        </div>
      </div>
    </section>
  );
}
