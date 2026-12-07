"use client";

import { AlertCircle, ArrowRight, CalendarCheck, CheckCircle2, Circle, Mail as MailIcon, Paperclip, RotateCcw, Siren, Sparkles, Trash2 } from "lucide-react";
import { useEffect, useState } from "react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/card";
import { cn } from "@/lib/utils";

type Tone = "neutral" | "accent" | "success" | "warning" | "danger";

interface Mail {
  from: "customer" | "ai";
  sender: string;
  text: string;
  attachments?: string[];
}

interface CaseView {
  status: { label: string; tone: Tone };
  fields: [string, string][];
  /** Was FallFlow noch braucht (optional = nur „hilfreich“). */
  checklist: { label: string; done: boolean; optional?: boolean }[];
  note?: { tone: "success" | "warning" | "danger"; text: string };
}

interface Step {
  mail: Mail | null;
  /** Kurzer Hinweis, was FallFlow in diesem Schritt macht. */
  action: string;
  case: CaseView | null;
}

// Gleicher Beispielbetrieb wie auf der Startseite. Die Texte sind die, die FallFlow heute tatsächlich schickt
// (Standardtexte aus lib/config/customer-texts.ts, Unterschrift aus den Einstellungen).
const OFFICE = "Dachdeckerei Ziegler (FallFlow)";
const SIGN = "Viele Grüße\nDachdeckerei Ziegler\nTel. 08131 123456";
const SABINE = "Sabine Krüger <sabine.krueger@beispiel.de>";

const anfrage: [string, string][] = [
  ["Leistung", "Sturmschaden"],
  ["Name", "Sabine Krüger"],
  ["Anliegen", "Nach dem Sturm fehlen Ziegel auf dem Dach"],
];
const komplett: [string, string][] = [...anfrage, ["Adresse", "Lindenstraße 4, 85221 Dachau"], ["Telefon", "0171 2345678"]];
const offen = [
  { label: "Adresse", done: false },
  { label: "Telefonnummer", done: false },
  { label: "Fotos", done: false, optional: true },
];
const alles = offen.map((i) => ({ ...i, done: true }));

const SCENARIOS: { id: string; label: string; steps: Step[] }[] = [
  {
    id: "anfrage",
    label: "Anfrage bis zum Termin",
    steps: [
      {
        mail: { from: "customer", sender: SABINE, text: "Guten Tag,\n\nnach dem Sturm fehlen bei uns einige Ziegel auf dem Dach. Können Sie sich das anschauen?\n\nViele Grüße\nSabine Krüger" },
        action: "21:07 Uhr – die Mail kommt in Ihrem Postfach an. FallFlow erkennt eine Kundenanfrage (Sturmschaden) und legt den Auftrag an.",
        case: { status: { label: "Neu", tone: "accent" }, fields: anfrage, checklist: offen },
      },
      {
        mail: {
          from: "ai",
          sender: OFFICE,
          text: `Guten Tag Frau Krüger,\n\nvielen Dank für Ihre Anfrage – wir kümmern uns gern darum.\n\nDamit wir weitermachen können, brauchen wir noch:\n– Ihre Adresse\n– Ihre Telefonnummer\n\nSehr hilfreich wären außerdem ein paar Fotos – einfach als Anhang an Ihre Antwort.\n\nSobald wir das haben, melden wir uns und machen gern einen Termin mit Ihnen aus.\n\n${SIGN}`,
        },
        action: "21:09 Uhr – Antwort in Ihrem Namen, aus Ihrem Postfach, mit Ihrer Unterschrift. Gefragt wird nur, was noch fehlt.",
        case: { status: { label: "Wartet auf Kunde", tone: "warning" }, fields: anfrage, checklist: offen },
      },
      {
        mail: { from: "customer", sender: SABINE, text: "Hallo,\n\nwir wohnen in der Lindenstraße 4, 85221 Dachau. Telefon 0171 2345678. Zwei Fotos hängen an.\n\nGruß, S. Krüger", attachments: ["Dach_1.jpg", "Dach_2.jpg"] },
        action: "FallFlow übernimmt Adresse und Telefonnummer in den Auftrag und legt die Fotos ab.",
        case: { status: { label: "Alle Angaben da", tone: "success" }, fields: komplett, checklist: alles },
      },
      {
        mail: {
          from: "ai",
          sender: OFFICE,
          text: `Guten Tag Frau Krüger,\n\nvielen Dank, damit haben wir alles, was wir brauchen.\n\nWann passt es Ihnen für einen Termin? Schreiben Sie einfach, an welchen Tagen es bei Ihnen geht – z. B. „Dienstag oder Donnerstag“ – oder ein Datum.\n\n${SIGN}`,
        },
        action: "Alles da – FallFlow fragt nach Wunschtagen. Ohne Link: Die Kundin antwortet einfach auf die E-Mail.",
        case: null,
      },
      {
        mail: { from: "customer", sender: SABINE, text: "Donnerstag passt uns gut." },
        action: "FallFlow gleicht das mit Ihren freien Zeiten und Ihrem Kalender ab und schlägt einen Termin vor.",
        case: {
          status: { label: "Alle Angaben da", tone: "success" },
          fields: komplett,
          checklist: alles,
          note: { tone: "success", text: "Terminvorschlag: Donnerstag, 10:00 Uhr – bitte bestätigen. Sie haben dazu eine E-Mail mit allen Angaben bekommen." },
        },
      },
      {
        mail: { from: "ai", sender: OFFICE, text: `Guten Tag Frau Krüger,\n\ndanke! Wir haben einen passenden Termin für Sie vorgemerkt – Sie bekommen in Kürze die Bestätigung mit Datum und Uhrzeit.\n\n${SIGN}` },
        action: "Sie tippen auf „Bestätigen“ – die Kundin bekommt: „Ihr Termin steht: Donnerstag um 10:00 Uhr bei Ihnen vor Ort (Lindenstraße 4, 85221 Dachau).“",
        case: null,
      },
    ],
  },
  {
    id: "frage",
    label: "Fachfrage",
    steps: [
      {
        mail: { from: "customer", sender: "Max Muster <max@beispiel.de>", text: "Hallo,\n\nwir möchten zwei Dachfenster einbauen lassen. Lohnt es sich, dabei gleich die Dämmung zu erneuern?\n\nViele Grüße\nMax Muster" },
        action: "FallFlow erkennt eine Fachfrage – die beantworten Sie, nicht die KI.",
        case: {
          status: { label: "Ihre Antwort nötig", tone: "warning" },
          fields: [
            ["Leistung", "Dachfenster"],
            ["Name", "Max Muster"],
          ],
          checklist: [],
          note: { tone: "warning", text: "Sie bekommen sofort eine E-Mail mit der Frage des Kunden – und können direkt darauf antworten." },
        },
      },
      {
        mail: { from: "ai", sender: OFFICE, text: `Guten Tag Herr Muster,\n\nvielen Dank für Ihre Nachricht – wir haben sie erhalten und melden uns persönlich bei Ihnen.\n\n${SIGN}` },
        action: "Der Kunde bekommt nur eine kurze Eingangsbestätigung – keine erfundene Antwort.",
        case: null,
      },
    ],
  },
  {
    id: "notfall",
    label: "Notfall",
    steps: [
      {
        mail: { from: "customer", sender: "Familie Yilmaz <yilmaz@beispiel.de>", text: "Hallo, seit heute Nacht tropft es durch die Decke ins Schlafzimmer! Können Sie schnell kommen? Lindenweg 7, 82166 Gräfelfing, 0151 1234567" },
        action: "FallFlow erkennt den Notfall – Wasser kommt ins Haus.",
        case: {
          status: { label: "Ihre Antwort nötig", tone: "danger" },
          fields: [
            ["Name", "Familie Yilmaz"],
            ["Adresse", "Lindenweg 7, 82166 Gräfelfing"],
            ["Telefon", "0151 1234567"],
          ],
          checklist: [],
          note: { tone: "danger", text: "Notfall: Sie bekommen sofort eine E-Mail mit Telefonnummer, Adresse und Nachricht – zum direkten Zurückrufen." },
        },
      },
      {
        mail: { from: "ai", sender: OFFICE, text: `Guten Tag Familie Yilmaz,\n\ndas klingt dringend – wir haben Ihre Nachricht erhalten und melden uns so schnell wie möglich bei Ihnen. In dringenden Fällen erreichen Sie uns telefonisch unter 08131 123456.\n\nViele Grüße\nDachdeckerei Ziegler` },
        action: "Die Familie weiß sofort, dass ihre Nachricht angekommen ist – und wie sie Sie erreicht.",
        case: null,
      },
    ],
  },
  {
    id: "spam",
    label: "Rechnung / Werbung",
    steps: [
      {
        mail: { from: "customer", sender: "Baustoffhandel Schmidt <buchhaltung@baustoffe-schmidt.de>", text: "Sehr geehrte Damen und Herren, anbei unsere Rechnung Nr. 4711.", attachments: ["Rechnung_4711.pdf"] },
        action: "Keine Kundenanfrage – FallFlow lässt die Mail in Ruhe. Kein Auftrag, keine Antwort; sie bleibt einfach in Ihrem Postfach.",
        case: null,
      },
    ],
  },
];

/**
 * Demo des echten Ablaufs per E-Mail: Schritt für Schritt, was der Kunde schreibt, was FallFlow antwortet und wie der
 * Auftrag entsteht. Läuft von selbst ab (alle paar Sekunden ein Schritt). Rein im Browser, feste Beispieldaten.
 */
export function MailDemo() {
  const [scenarioId, setScenarioId] = useState(SCENARIOS[0].id);
  const [shown, setShown] = useState(1);
  const scenario = SCENARIOS.find((s) => s.id === scenarioId)!;
  const visible = scenario.steps.slice(0, shown);
  const current = [...visible].reverse().find((s) => s.case !== null)?.case ?? null;
  const finished = shown >= scenario.steps.length;
  const ignored = scenario.id === "spam";

  // Von selbst weiterlaufen – wer lieber klickt, kann mit „Weiter“ vorspulen. Lange Mails brauchen etwas mehr Lesezeit.
  useEffect(() => {
    if (finished) return;
    const len = scenario.steps[shown - 1]?.mail?.text.length ?? 0;
    const t = setTimeout(() => setShown((n) => n + 1), len > 200 ? 6500 : 4000);
    return () => clearTimeout(t);
  }, [shown, finished, scenario]);

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap gap-2" role="tablist" aria-label="Beispiel wählen">
        {SCENARIOS.map((s) => (
          <button
            key={s.id}
            type="button"
            role="tab"
            aria-selected={s.id === scenarioId}
            onClick={() => {
              setScenarioId(s.id);
              setShown(1);
            }}
            className={cn("rounded-full border px-3 py-1.5 text-sm", s.id === scenarioId ? "border-accent bg-accent-soft text-accent" : "border-border bg-card hover:bg-muted")}
          >
            {s.label}
          </button>
        ))}
      </div>

      <div className="grid gap-4 lg:grid-cols-2">
        <div className="flex flex-col rounded-2xl border border-border bg-card shadow-sm">
          <div className="flex items-center justify-between border-b border-border px-4 py-3">
            <p className="flex items-center gap-1.5 text-sm font-semibold">
              <MailIcon className="size-4" aria-hidden /> Ihr Postfach
            </p>
            <span className="text-xs text-muted-foreground">Beispiel – keine echten Daten</span>
          </div>
          {/* Am Handy: was in FallFlow passiert, als kleine Leiste über den Mails (rechts daneben ist kein Platz). */}
          <div className="sticky top-16 z-10 border-b border-border bg-card/95 px-4 py-2.5 text-sm backdrop-blur lg:hidden" aria-live="polite">
            {ignored ? (
              <p className="flex items-center gap-2 text-muted-foreground">
                <Trash2 className="size-4 shrink-0" aria-hidden /> Keine Anfrage angelegt – FallFlow lässt die Mail in Ruhe.
              </p>
            ) : current ? (
              <div className="space-y-1.5">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="text-xs font-semibold tracking-wider text-muted-foreground">IN FALLFLOW</span>
                  <Badge tone={current.status.tone === "danger" ? "warning" : current.status.tone}>{current.status.label}</Badge>
                  {current.checklist.length > 0 && (
                    <span className="text-xs text-muted-foreground">
                      {current.checklist.filter((i) => !i.done && !i.optional).length === 0
                        ? "alle Angaben da"
                        : `fehlt: ${current.checklist
                            .filter((i) => !i.done && !i.optional)
                            .map((i) => i.label)
                            .join(", ")}`}
                    </span>
                  )}
                </div>
                {current.note && <p className={cn("text-xs", current.note.tone === "success" ? "text-success" : current.note.tone === "danger" ? "text-danger" : "text-warning")}>{current.note.text}</p>}
              </div>
            ) : null}
          </div>
          <ol className="flex-1 space-y-3 p-4">
            {visible.map((step, i) =>
              step.mail ? (
                <li key={i} className="ff-fade-in space-y-1.5">
                  <div className={cn("rounded-xl border p-3 text-sm", step.mail.from === "ai" ? "border-accent/30 bg-accent-soft/40" : "border-border bg-background")}>
                    <p className="mb-1 flex items-center gap-1.5 text-xs font-medium text-muted-foreground">
                      {step.mail.from === "ai" && <Sparkles className="size-3 text-accent" aria-hidden />}
                      {step.mail.sender}
                    </p>
                    <p className="whitespace-pre-line leading-relaxed">{step.mail.text}</p>
                    {step.mail.attachments && (
                      <div className="mt-2 flex flex-wrap gap-1.5">
                        {step.mail.attachments.map((a) => (
                          <span key={a} className="inline-flex items-center gap-1 rounded-full border border-border bg-card px-2 py-0.5 text-xs">
                            <Paperclip className="size-3" aria-hidden /> {a}
                          </span>
                        ))}
                      </div>
                    )}
                  </div>
                  <p className="px-1 text-xs text-muted-foreground">↳ {step.action}</p>
                </li>
              ) : null,
            )}
          </ol>
          <div className="flex items-center justify-between gap-2 border-t border-border px-4 py-3">
            <Button variant="ghost" size="sm" onClick={() => setShown(1)} disabled={shown === 1}>
              <RotateCcw className="size-3.5" /> Neu starten
            </Button>
            {!finished && (
              <Button size="sm" onClick={() => setShown(shown + 1)}>
                Weiter <ArrowRight className="size-3.5" />
              </Button>
            )}
          </div>
        </div>

        <div className="hidden space-y-3 lg:block">
          <p className="text-sm font-medium text-muted-foreground">So sehen Sie die Anfrage in FallFlow</p>
          {ignored ? (
            <div className="flex items-start gap-3 rounded-2xl border border-dashed border-border bg-card p-5 text-sm text-muted-foreground">
              <Trash2 className="mt-0.5 size-4 shrink-0" aria-hidden />
              Keine Anfrage angelegt – Rechnungen, Newsletter und Werbung lässt FallFlow in Ruhe.
            </div>
          ) : current ? (
            <div className="rounded-2xl border border-border bg-card p-5 shadow-sm">
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-semibold tracking-wider text-muted-foreground">ANFRAGE</span>
                <Badge tone={current.status.tone === "danger" ? "warning" : current.status.tone}>{current.status.label}</Badge>
              </div>
              <dl className="mt-3 space-y-1 text-sm">
                {current.fields.map(([k, v]) => (
                  <div key={k} className="flex justify-between gap-4">
                    <dt className="text-muted-foreground">{k}</dt>
                    <dd className="text-right font-medium">{v}</dd>
                  </div>
                ))}
              </dl>
              {current.checklist.length > 0 && (
                <>
                  <p className="mt-4 mb-1.5 text-sm text-muted-foreground">Was FallFlow noch braucht</p>
                  <ul className="space-y-1 text-sm">
                    {current.checklist.map((item) => (
                      <li key={item.label} className="flex items-center gap-2">
                        {item.done ? <CheckCircle2 className="size-4 text-success" aria-label="da" /> : <Circle className="size-4 text-muted-foreground/50" aria-label="fehlt" />}
                        <span className={cn(!item.done && "text-muted-foreground")}>
                          {item.label}
                          {item.optional && <span className="text-muted-foreground"> (hilfreich)</span>}
                        </span>
                      </li>
                    ))}
                  </ul>
                </>
              )}
              {current.note && (
                <p
                  className={cn(
                    "mt-4 flex items-start gap-2 rounded-xl px-3 py-2 text-sm",
                    current.note.tone === "success" ? "bg-success-soft text-success" : current.note.tone === "danger" ? "bg-danger-soft text-danger" : "bg-warning-soft text-warning",
                  )}
                >
                  {current.note.tone === "success" ? <CalendarCheck className="mt-0.5 size-4 shrink-0" aria-hidden /> : current.note.tone === "danger" ? <Siren className="mt-0.5 size-4 shrink-0" aria-hidden /> : <AlertCircle className="mt-0.5 size-4 shrink-0" aria-hidden />}
                  {current.note.text}
                </p>
              )}
            </div>
          ) : null}
        </div>
      </div>
    </div>
  );
}
