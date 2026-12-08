import { ArrowRight, Check, Mail, X } from "lucide-react";
import Image from "next/image";
import Link from "next/link";
import { buttonStyles } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { PILOT_OFFER, VAT_NOTE, getPlan } from "@/lib/config/pricing";
import { STATUS_LABELS } from "@/lib/cases/fields";
import { cn } from "@/lib/utils";

/** Gemeinsamer Rahmen der Startseiten-Abschnitte (wie Section in sections.tsx, aber ohne großen Abstand nach unten). */
function Block({ id, title, intro, tinted, children }: { id?: string; title: string; intro?: string; tinted?: boolean; children: React.ReactNode }) {
  return (
    <section id={id} className={cn("scroll-mt-16 py-14 sm:py-20", tinted && "border-y border-border bg-muted/60")}>
      <div className="mx-auto max-w-6xl px-4 sm:px-6">
        <h2 className="max-w-3xl text-3xl font-extrabold tracking-tight text-balance sm:text-4xl">{title}</h2>
        {intro && <p className="mt-4 max-w-2xl text-lg leading-relaxed text-muted-foreground">{intro}</p>}
        <div className="mt-8 sm:mt-10">{children}</div>
      </div>
    </section>
  );
}

// ---------- Vergleich: normale E-Mail-Programme vs. FallFlow (ein Abschnitt statt zwei) ----------

const compare: [string, string][] = [
  ["Schicken jedem dieselbe Antwort: „Danke, wir melden uns.“", "Echte Antwort passend zur Anfrage – mit Ihren Texten, in Ihrem Ton."],
  ["Adresse und Fotos müssen Sie selbst nachfragen.", "Fragt nur nach, was noch fehlt – Adresse, Fotos, Formular."],
  ["Antwortet der Kunde nicht, passiert nichts.", "Erinnert den Kunden von selbst."],
  ["Für den Termin geht das Mail-Pingpong los.", "Der Kunde nennt Wunschtage, FallFlow schlägt einen freien Termin vor."],
  ["KI-Schreibhilfen erfinden schon mal einen Preis.", "Preise nur aus Ihrer Preisliste. Notfälle meldet FallFlow Ihnen sofort per E-Mail."],
];

export function HomeCompare() {
  return (
    <Block id="vergleich" title="Mehr als eine automatische Antwort.">
      <div className="grid gap-4 md:grid-cols-2">
        <Card className="p-6">
          <p className="flex items-center gap-2 text-sm font-semibold tracking-wider text-muted-foreground">
            <X className="size-4 text-danger" aria-hidden /> NORMALE E-MAIL-PROGRAMME
          </p>
          <ul className="mt-4 space-y-3">
            {compare.map(([others]) => (
              <li key={others} className="flex gap-2.5 text-[15px] leading-relaxed text-muted-foreground">
                <X className="mt-1 size-4 shrink-0 text-danger" aria-hidden /> {others}
              </li>
            ))}
          </ul>
        </Card>
        <Card className="border-success/40 bg-success/5 p-6">
          <p className="flex items-center gap-2 text-sm font-semibold text-success">
            <Check className="size-4" aria-hidden />
            <Image src="/brand/logo-full.png" alt="FallFlow" width={775} height={209} className="h-5 w-auto" />
          </p>
          <ul className="mt-4 space-y-3">
            {compare.map(([, ours]) => (
              <li key={ours} className="flex gap-2.5 text-[15px] leading-relaxed">
                <Check className="mt-1 size-4 shrink-0 text-success" aria-hidden /> {ours}
              </li>
            ))}
          </ul>
        </Card>
      </div>
    </Block>
  );
}

// ---------- So sieht FallFlow bei Ihnen aus (Handy-Ansicht der Übersicht) ----------

/** Beispiel-Anfragen mit denselben Status-Bezeichnungen wie im echten Dashboard. */
const morning = [
  { name: "Thomas Weber", what: "Sturmschaden am Dach", status: STATUS_LABELS.READY_FOR_REVIEW, detail: "Terminvorschlag Do. 10:00 – bitte bestätigen", tone: "ok" as const },
  { name: "Familie Yilmaz", what: "Dachfenster undicht", status: STATUS_LABELS.NEEDS_REPLY, detail: "Notfall – sofort per E-Mail gemeldet", tone: "alarm" as const },
  { name: "Sabine Krüger", what: "Dachrinne erneuern", status: STATUS_LABELS.WAITING_FOR_CUSTOMER, detail: "Fotos angefordert, Erinnerung läuft", tone: "wait" as const },
  { name: "Michael Braun", what: "Neueindeckung", status: STATUS_LABELS.QUALIFYING, detail: "Adresse fehlt noch", tone: "wait" as const },
];

export function HomeMorning() {
  return (
    <Block tinted title="Das sehen Sie morgens." intro="Alle Anfragen auf einen Blick – auf dem Handy oder am Rechner. Was fertig ist, bestätigen Sie mit einem Klick.">
      <div className="grid items-start gap-10 md:grid-cols-2">
        <div className="mx-auto w-full max-w-[320px] rounded-[2.2rem] border-[10px] border-zinc-900 bg-white shadow-xl" aria-label="Beispiel: Übersicht in FallFlow auf dem Handy">
          <div className="border-b border-border px-4 pb-3 pt-4">
            <p className="text-xs text-muted-foreground">Anfragen</p>
            <p className="font-semibold">4 neue seit gestern Abend</p>
          </div>
          <ul className="divide-y divide-border">
            {morning.map((m) => (
              <li key={m.name} className="px-4 py-3">
                <p className="text-sm font-semibold">{m.name}</p>
                <p className="text-xs text-muted-foreground">{m.what}</p>
                <p
                  className={cn(
                    "mt-1.5 inline-flex rounded-full px-2 py-0.5 text-[11px] font-semibold",
                    m.tone === "ok" && "bg-success/10 text-success",
                    m.tone === "alarm" && "bg-danger/10 text-danger",
                    m.tone === "wait" && "bg-muted text-muted-foreground",
                  )}
                >
                  {m.status}
                </p>
                <p className="mt-1 text-[11px] text-muted-foreground">{m.detail}</p>
              </li>
            ))}
          </ul>
          <p className="px-4 pb-4 pt-2 text-center text-[11px] text-muted-foreground">Beispielansicht</p>
        </div>
        <ul className="space-y-6 md:pt-10">
          {[
            ["Fertige Aufträge", "Name, Adresse, Fotos und Wunschtermin – alles an einer Stelle, ohne Suchen im Postfach."],
            ["Ein Klick zum Termin", "Den vorgeschlagenen Termin bestätigen Sie mit einem Klick – die Bestätigung geht automatisch an den Kunden."],
            ["Notfälle zuerst", "Wasserschaden oder Reklamation? Kommt sofort als Nachricht aufs Handy."],
          ].map(([t, d]) => (
            <li key={t} className="flex gap-3">
              <Check className="mt-1 size-5 shrink-0 text-success" aria-hidden />
              <span>
                <span className="block font-semibold">{t}</span>
                <span className="text-muted-foreground">{d}</span>
              </span>
            </li>
          ))}
        </ul>
      </div>
    </Block>
  );
}

// ---------- Fragen zwischendurch (als kleine E-Mails statt Sprechblasen) ----------

const answers: { q: string; a: string; note: string }[] = [
  { q: "Kommen Sie auch nach Dachau?", a: "Ja, Dachau liegt in unserem Einsatzgebiet.", note: "aus Ihrem Einsatzgebiet" },
  { q: "Was kostet die Dachrinnenreinigung?", a: "Die Dachrinnenreinigung kostet bei uns ab 120 € für ein Einfamilienhaus.", note: "nur wörtlich aus Ihrer Preisliste" },
  { q: "Wann kommen Sie denn?", a: "Ihr Termin steht: Donnerstag um 10:00 Uhr.", note: "aus dem Kalender" },
  { q: "Machen Sie auch Fensterputzen?", a: "Das gehört leider nicht zu unseren Leistungen. Wir übernehmen Dachreparaturen und Dachrinnen.", note: "freundliche Absage" },
];

export function HomeAnswers() {
  return (
    <Block title="Auch die Fragen zwischendurch." intro="FallFlow beantwortet sie aus Ihren Angaben – nie mit erfundenen. Fachfragen, Reklamationen und Notfälle landen bei Ihnen.">
      <ul className="grid gap-4 md:grid-cols-2">
        {answers.map((x) => (
          <li key={x.q}>
            <Card className="h-full p-5">
              <p className="flex items-center gap-2 text-xs font-semibold text-muted-foreground">
                <Mail className="size-3.5" /> Kunde fragt
              </p>
              <p className="mt-1 font-medium">„{x.q}“</p>
              <p className="mt-3 border-l-2 border-success pl-3 text-[15px] leading-relaxed text-muted-foreground">{x.a}</p>
              <p className="mt-2 text-right text-xs text-muted-foreground">{x.note}</p>
            </Card>
          </li>
        ))}
      </ul>
    </Block>
  );
}

// ---------- Vertrauen: drei ehrliche Sätze ----------

const trust = [
  ["Nur Kundenanfragen", "FallFlow liest neue E-Mails, um Anfragen zu erkennen. Rechnungen, Werbung und private Mails beantwortet es nicht – und nichts wird gelöscht oder verschoben."],
  ["Sie entscheiden", "Antworten gehen in Ihrem Namen raus, mit Texten, die Sie vorher sehen und ändern. Auf Wunsch schlägt FallFlow nur vor und Sie schicken selbst ab."],
  ["Daten in der EU", "Gespeichert wird in der EU. Die KI von OpenAI nutzt Ihre Daten nicht zum Training und löscht sie nach spätestens 30 Tagen. Den Zugang trennen Sie jederzeit."],
];

export function HomeTrust() {
  return (
    <Block tinted title="Ihr Postfach bleibt Ihr Postfach.">
      <ul className="grid gap-4 md:grid-cols-3">
        {trust.map(([t, d]) => (
          <li key={t}>
            <Card className="h-full p-5">
              <p className="flex items-center gap-2 font-semibold">
                <Check className="size-4 shrink-0 text-success" aria-hidden /> {t}
              </p>
              <p className="mt-2 text-sm leading-relaxed text-muted-foreground">{d}</p>
            </Card>
          </li>
        ))}
      </ul>
    </Block>
  );
}

// ---------- Preis: ein Paket groß, die anderen in einer Zeile ----------

export function HomePricing() {
  const starter = getPlan("starter");
  const pro = getPlan("pro");
  const business = getPlan("business");
  const price = PILOT_OFFER.active ? PILOT_OFFER.priceEur : starter.priceEur;
  return (
    <Block id="preise" title={`${price} € im Monat. Alles drin.`}>
      <Card className="mx-auto max-w-xl border-accent p-6 ring-1 ring-accent sm:p-8">
        <p className="font-semibold">FallFlow</p>
        <p className="mt-2 flex items-baseline gap-2">
          <span className="text-5xl font-black tracking-tight">{price} €</span>
          <span className="text-muted-foreground">im Monat</span>
          {PILOT_OFFER.active && <s className="text-muted-foreground">{starter.priceEur} €</s>}
        </p>
        {PILOT_OFFER.active && <p className="mt-1 text-sm text-muted-foreground">Einführungspreis – dauerhaft für die ersten {PILOT_OFFER.slots} Betriebe</p>}
        <ul className="mt-6 space-y-2.5">
          {[
            `Bis zu ${starter.caseLimit} Kundenanfragen im Monat`,
            "Antworten in Ihrem Namen, aus Ihrem Postfach",
            "Fragt Adresse, Fotos und Formulare nach",
            "Termine per E-Mail ohne Hin und Her",
            "Einrichtung durch uns inklusive",
          ].map((f) => (
            <li key={f} className="flex gap-2.5">
              <Check className="mt-0.5 size-5 shrink-0 text-success" aria-hidden /> {f}
            </li>
          ))}
        </ul>
        <Link href="/einrichtung" className={buttonStyles({ size: "lg", className: "mt-7 w-full" })}>
          Kostenlos einrichten lassen <ArrowRight className="size-4" />
        </Link>
        <p className="mt-3 text-center text-sm text-muted-foreground">7 Tage kostenlos · danach monatlich kündbar</p>
        <p className="mt-1 text-center text-sm text-muted-foreground">Zahlungsmethode beim Start hinterlegen – abgebucht wird erst nach 7 Tagen. Vorher kündbar, dann kostet es nichts.</p>
      </Card>
      <div className="mx-auto mt-6 max-w-xl space-y-2 text-center text-sm text-muted-foreground">
        <p>
          Mehr als {starter.caseLimit} Anfragen im Monat? <strong className="font-semibold text-foreground">{pro.name}</strong> ({pro.caseLimit} Anfragen) {pro.priceEur} € ·{" "}
          <strong className="font-semibold text-foreground">{business.name}</strong> (unbegrenzt) {business.priceEur} € ·{" "}
          <Link href="/preise" className="font-medium text-foreground underline underline-offset-2">
            alle Preise
          </Link>
        </p>
        <p className="text-xs">{VAT_NOTE}</p>
      </div>
    </Block>
  );
}
