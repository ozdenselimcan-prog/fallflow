import { ArrowRight, Check, ClipboardCheck, Clock, Mail, Moon, Sparkles, Sun, X } from "lucide-react";
import Link from "next/link";
import type { ReactNode } from "react";
import { buttonStyles } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { PILOT_OFFER, plans } from "@/lib/config/pricing";

const fromPrice = Math.min(...plans.map((p) => p.priceEur));

/** Eine Nachricht im Mini-Chat: links der Kunde, rechts die Antwort von FallFlow. */
function Bubble({ who, time, mine, delay, children }: { who: string; time: string; mine?: boolean; delay: number; children: ReactNode }) {
  return (
    <div className={`hero-reveal flex ${mine ? "justify-end" : "justify-start"}`} style={{ animationDelay: `${delay}ms` }}>
      <div className={`max-w-[88%] rounded-2xl px-4 py-3 text-left text-[15px] leading-relaxed shadow-sm ${mine ? "rounded-br-md bg-zinc-900 text-white" : "rounded-bl-md border border-zinc-200 bg-white text-zinc-800"}`}>
        <p className={`mb-1 flex items-center gap-1.5 text-xs font-semibold ${mine ? "text-zinc-300" : "text-zinc-500"}`}>
          {mine ? <Sparkles className="size-3.5" /> : <Mail className="size-3.5" />}
          {who} · {time}
        </p>
        {children}
      </div>
    </div>
  );
}

/** Startseite (neu): sagt in einem Satz, was FallFlow ist – darunter eine echte Beispiel-Unterhaltung, auch am Handy. */
export function HeroChat() {
  return (
    <section id="produkt" className="hero-grid-bg relative overflow-hidden">
      <div className="relative z-10 mx-auto grid max-w-6xl items-center gap-10 px-4 py-12 sm:px-6 lg:grid-cols-[1.1fr_1fr] lg:gap-14 lg:py-20">
        <div className="text-center lg:text-left">
          <span className="hero-reveal mb-5 inline-flex items-center rounded-full border border-zinc-200 bg-white/80 px-4 py-1.5 text-[13px] font-medium text-zinc-600 shadow-sm">
            Für Handwerker · ohne neues Programm
          </span>
          <h1 className="hero-reveal text-balance text-[clamp(2rem,4.4vw+0.6rem,3.5rem)] font-black leading-[1.07] tracking-[-0.03em] text-zinc-900 [animation-delay:80ms]">
            Ihr Assistent, der <span className="text-accent">Kundenanfragen beantwortet.</span>
          </h1>
          <p className="hero-reveal mx-auto mt-5 max-w-xl text-base leading-relaxed text-zinc-600 [animation-delay:160ms] sm:text-lg lg:mx-0">
            FallFlow antwortet jedem Kunden in 2–3 Minuten per E-Mail oder WhatsApp, fragt nach Adresse und Fotos und vereinbart den Termin. Mit Ihren Worten, aus Ihrem Postfach.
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
            7 Tage gratis · ab <strong className="font-semibold text-zinc-800">{fromPrice} €/Monat</strong>
            {PILOT_OFFER.active && (
              <>
                {" "}
                · für die ersten {PILOT_OFFER.slots} Betriebe dauerhaft <strong className="font-semibold text-zinc-800">{PILOT_OFFER.priceEur} €</strong>
              </>
            )}
            {" "}· monatlich kündbar
          </p>
        </div>

        <div className="mx-auto flex w-full max-w-md flex-col gap-3" aria-label="Beispiel: Kundenanfrage und Antwort von FallFlow">
          <Bubble who="Kunde" time="21:07" delay={420}>
            Hallo, bei uns fehlen nach dem Sturm ein paar Ziegel, es tropft schon ins Dachfenster. Können Sie sich das anschauen?
          </Bubble>
          <Bubble who="FallFlow für Dachdeckerei Ziegler" time="21:09" mine delay={1100}>
            Guten Abend Herr Weber, danke für Ihre Nachricht! Damit wir das schnell einschätzen können: Schicken Sie uns bitte 2–3 Fotos vom Schaden und Ihre Adresse. Bis dahin das Dachfenster möglichst abdecken.
          </Bubble>
          <div className="hero-reveal flex justify-center [animation-delay:1700ms]">
            <span className="inline-flex items-center gap-2 rounded-full bg-success/10 px-3 py-1 text-xs font-semibold text-success">
              <Check className="size-3.5" /> Fotos und Adresse da – Termin am Donnerstag gebucht
            </span>
          </div>
        </div>
      </div>
    </section>
  );
}

const points = [
  { icon: Clock, title: "Antwortet in 2–3 Minuten", text: "Auch abends und am Wochenende." },
  { icon: ClipboardCheck, title: "Fragt nach, was fehlt", text: "Adresse, Fotos, Wunschtermin – nur das, was noch nicht in der Anfrage steht." },
  { icon: Sparkles, title: "Wir richten alles ein", text: "Sie beantworten ein paar Fragen, den Rest machen wir." },
];

/** Drei kurze Punkte direkt unter dem Hero. */
export function QuickPoints() {
  return (
    <section className="border-y border-border bg-muted/60">
      <ul className="mx-auto grid max-w-6xl gap-6 px-4 py-8 sm:grid-cols-3 sm:px-6">
        {points.map(({ icon: I, title, text }) => (
          <li key={title} className="flex gap-3">
            <span className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-accent-soft text-accent">
              <I className="size-5" />
            </span>
            <span>
              <span className="block font-semibold">{title}</span>
              <span className="text-sm text-muted-foreground">{text}</span>
            </span>
          </li>
        ))}
      </ul>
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
  "Der Kunde wählt einen Termin aus Ihren freien Zeiten.",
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

/** Grund 2: Der Feierabend-Moment (wie Video 1). */
export function EveningSection() {
  return (
    <section className="scroll-mt-16 py-16 sm:py-20">
      <div className="mx-auto max-w-4xl px-4 sm:px-6">
        <div className="overflow-hidden rounded-2xl bg-zinc-900 text-white">
          <div className="grid gap-0 sm:grid-cols-2">
            <div className="p-7 sm:p-9">
              <p className="flex items-center gap-2 text-sm font-semibold text-zinc-400">
                <Moon className="size-4" /> 21:07 Uhr
              </p>
              <h2 className="mt-3 text-2xl font-extrabold tracking-tight text-balance sm:text-3xl">Ein Kunde schreibt. Sie haben Feierabend.</h2>
              <p className="mt-3 leading-relaxed text-zinc-300">Und das ist auch gut so. FallFlow antwortet für Sie, fragt nach, was fehlt, und schlägt einen Termin vor.</p>
            </div>
            <div className="border-t border-white/10 bg-white/5 p-7 sm:border-l sm:border-t-0 sm:p-9">
              <p className="flex items-center gap-2 text-sm font-semibold text-zinc-400">
                <Sun className="size-4" /> 7:30 Uhr, nächster Morgen
              </p>
              <ul className="mt-4 space-y-2.5 text-[15px]">
                {["Kunde hat Antwort bekommen", "Adresse und 3 Fotos sind da", "Termin für Donnerstag steht"].map((t) => (
                  <li key={t} className="flex items-center gap-2.5">
                    <Check className="size-4 shrink-0 text-emerald-400" aria-hidden /> {t}
                  </li>
                ))}
              </ul>
              <Link href="/einrichtung" className={buttonStyles({ variant: "ghost", className: "mt-6 bg-white text-zinc-900 hover:bg-zinc-100" })}>
                Kostenlos einrichten lassen <ArrowRight className="size-4" />
              </Link>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
