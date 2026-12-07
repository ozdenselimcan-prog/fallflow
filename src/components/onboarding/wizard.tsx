"use client";
import { FEATURES } from "@/lib/config/features";

import { ArrowLeft, ArrowRight, CheckCircle2, CircleDashed } from "lucide-react";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Field, Input } from "@/components/ui/form";
import { Notice } from "@/components/ui/states";
import { EMPTY_DRAFT, type ProfileDraft } from "@/components/onboarding/business-profile-editor";
import { Interview, type InterviewInitial } from "@/components/onboarding/interview";
import { SetupSteps } from "@/components/onboarding/setup-steps";
import { TextsStep } from "@/components/onboarding/texts-step";
import { SetupVideoButton } from "@/components/ui/setup-video";
import { ConnectionsPanel, type ConnectionView } from "@/components/dashboard/connections-panel";
import { SupportAccessCard } from "@/components/dashboard/support-access-card";
import type { ServiceMessageView, ServiceTemplateView } from "@/components/dashboard/service-messages-panel";
import { WhatsAppCard } from "@/components/dashboard/whatsapp-card";
import { WidgetSnippet } from "@/components/dashboard/widget-snippet";
import { WEEKDAY_LABELS } from "@/lib/cases/fields";
import type { AssistantSettings } from "@/lib/data/types";
import { apiFetch, useMutation } from "@/lib/use-api";
import { cn } from "@/lib/utils";

interface Props {
  firstName: string;
  companyId: string;
  appUrl: string;
  initial: { name: string; website: string; phone: string; address: string; services: string[] };
  widgetReceived: boolean;
  connections: { gmail: ConnectionView | null; microsoftAvailable: boolean };
  /** Ergebnis der Microsoft-Anmeldung (?integration=…) – dann direkt beim Schritt "E-Mail verbinden" weitermachen. */
  integrationResult?: string;
  documentTemplates: ServiceTemplateView[];
  serviceMessages: ServiceMessageView[];
  /** Bereits gespeichertes Betriebsprofil (z. B. nach Microsoft-Anmeldung zurück in der Einrichtung) */
  initialProfile?: ProfileDraft;
  assistant: AssistantSettings;
  /** Bisherige Antworten aus dem Einrichtungs-Gespräch (zum Fortsetzen). */
  interviewInitial: InterviewInitial;
}

interface Availability {
  workingDays: number[];
  slotStart: string;
  slotEnd: string;
  slotMinutes: number;
  maxAppointmentsPerDay: number | null;
}

const DEFAULT_AVAILABILITY: Availability = { workingDays: [1, 2, 3, 4, 5], slotStart: "09:00", slotEnd: "17:00", slotMinutes: 60, maxAppointmentsPerDay: null };
/** Anzeigereihenfolge Mo–So; intern 0 (So) – 6 (Sa) wie JS Date.getDay(). */
const DISPLAY_ORDER = [1, 2, 3, 4, 5, 6, 0];

const STEPS = ["Willkommen", "Unternehmen", "Ihr Betrieb", "Einstellungen", "Ihre Texte", "Terminvergabe", "Website verbinden", "WhatsApp", "E-Mail verbinden"];
/**
 * Übersprungene Schritte: Website-Chat (6) und WhatsApp (7), solange ausgeblendet – und bewusst auch Einstellungen (3),
 * Texte (4) und Terminvergabe (5): Mit über 30 Bildschirmen vor dem Postfach hörten die meisten auf, bevor FallFlow je
 * eine Anfrage beantwortet hatte. Alles hat gute Voreinstellungen und lässt sich später im KI-Assistenten anpassen.
 */
const HIDDEN_STEPS = new Set([3, 4, 5, ...(FEATURES.websiteChat ? [] : [6]), ...(FEATURES.whatsapp ? [] : [7])]);
const VISIBLE_STEPS = STEPS.map((s, i) => ({ s, i })).filter(({ i }) => !HIDDEN_STEPS.has(i));
const nextStep = (i: number) => {
  let n = i + 1;
  while (HIDDEN_STEPS.has(n)) n++;
  return n;
};
const prevStep = (i: number) => {
  let n = i - 1;
  while (HIDDEN_STEPS.has(n)) n--;
  return n;
};
/** Diese Schritte führen ihre Fragen selbst (eine pro Bildschirm, mit eigenem Zurück/Weiter). */
const GUIDED_STEPS = [2, 3, 4];

export function OnboardingWizard({ firstName, companyId, appUrl, initial, widgetReceived, connections, integrationResult, initialProfile, interviewInitial }: Props) {
  // Zurück von der Microsoft-Anmeldung: Angaben davor sind schon gespeichert, weiter beim letzten Schritt.
  const [step, setStep] = useState(integrationResult ? STEPS.length - 1 : 0);
  const [company, setCompany] = useState({ name: initial.name, website: initial.website, phone: initial.phone, address: initial.address });
  const [services, setServices] = useState<string[]>(initial.services);
  const [profile, setProfile] = useState<ProfileDraft>(initialProfile ?? EMPTY_DRAFT);
  const [availability, setAvailability] = useState<Availability>(DEFAULT_AVAILABILITY);
  const [saved, setSaved] = useState(Boolean(integrationResult));
  const { pending, error, run } = useMutation();

  const toggleDay = (day: number) => {
    const has = availability.workingDays.includes(day);
    const next = has ? availability.workingDays.filter((d) => d !== day) : [...availability.workingDays, day];
    setAvailability({ ...availability, workingDays: next.sort((a, b) => a - b) });
  };

  const save = () => run(() => apiFetch("POST", "/api/onboarding", { ...company, services, availability }), { refresh: false });

  // Vor dem letzten Schritt (Kanäle verbinden) vorab speichern, damit bis dahin eingegebene Angaben
  // nicht verloren gehen, falls der nächste Schritt die Seite verlässt (z. B. Gmail-Test).
  const next = async () => {
    // "Unternehmensdaten" gleich speichern – wer die Einrichtung unterbricht, soll Telefon und Adresse nicht neu eingeben
    // müssen (sonst fehlen sie z. B. in den Kundentexten).
    if (step === 1) {
      const ok = await run(() => apiFetch("PUT", "/api/company", company), { refresh: false });
      if (!ok) return;
    }
    if (nextStep(step) === STEPS.length - 1 && !saved) {
      const ok = await save();
      if (!ok) return;
      setSaved(true);
    }
    setStep(nextStep(step));
  };

  // Nach den Fragen zum Betrieb direkt zum Postfach – vorher alles speichern (die Microsoft-Anmeldung verlässt die Seite).
  const toMailbox = async () => {
    if (!saved) {
      const ok = await save();
      if (!ok) return;
      setSaved(true);
    }
    setStep(STEPS.length - 1);
  };

  const finish = async () => {
    if (!saved) {
      const ok = await save();
      if (!ok) return;
    }
    // Volles Neuladen statt Client-Navigation: sonst kann eine zwischengespeicherte Weiterleitung zurück ins Onboarding führen.
    window.location.href = "/dashboard";
  };

  return (
    <div className="mx-auto w-full max-w-2xl">
      <ol className="mb-6 flex gap-1.5" aria-label="Fortschritt">
        {VISIBLE_STEPS.map(({ s, i }) => (
          <li key={s} className="flex-1">
            <div className={cn("h-1.5 rounded-full", i <= step ? "bg-accent" : "bg-border")} />
            <span className={cn("mt-1.5 hidden text-xs sm:block", i === step ? "font-medium" : "text-muted-foreground")}>{s}</span>
          </li>
        ))}
      </ol>
      <p className="mb-2 text-xs text-muted-foreground sm:hidden">
        Schritt {VISIBLE_STEPS.findIndex((v) => v.i === step) + 1} von {VISIBLE_STEPS.length}: {STEPS[step]}
      </p>

      <Card className="p-6 sm:p-8">
        {step === 0 && (
          <div className="space-y-3">
            <h1 className="text-2xl font-semibold tracking-tight">Willkommen bei FallFlow{firstName ? `, ${firstName}` : ""}</h1>
            <p className="text-muted-foreground">
              In wenigen Schritten richten wir FallFlow für Ihren Betrieb ein: Firmendaten, Ihre Leistungen und was FallFlow bei Kunden erfragen soll – dann verbinden Sie Ihr E-Mail-Postfach. Alles lässt sich später ändern.
            </p>
            <SetupVideoButton label="Erst kurz ansehen, wie es geht" className="mt-4" />
            {/* Wer sich das nicht selbst zutraut: Einrichtung durch uns, ohne Passwort weiterzugeben. */}
            <div className="pt-4">
              <SupportAccessCard canManage />
            </div>
          </div>
        )}

        {step === 1 && (
          <div className="space-y-4">
            <h1 className="text-2xl font-semibold tracking-tight">Unternehmensdaten</h1>
            <Field label="Firmenname">
              <Input value={company.name} onChange={(e) => setCompany({ ...company, name: e.target.value })} required maxLength={120} />
            </Field>
            <Field label="Website">
              <Input type="url" placeholder="https://" value={company.website} onChange={(e) => setCompany({ ...company, website: e.target.value })} maxLength={200} />
            </Field>
            <Field label="Telefonnummer">
              <Input type="tel" value={company.phone} onChange={(e) => setCompany({ ...company, phone: e.target.value })} maxLength={40} />
            </Field>
            <Field label="Adresse">
              <Input value={company.address} onChange={(e) => setCompany({ ...company, address: e.target.value })} maxLength={300} />
            </Field>
          </div>
        )}

        {step === 2 && (
          <Interview
            profile={profile}
            onProfile={setProfile}
            company={company}
            firstName={firstName}
            initial={interviewInitial}
            onBack={() => setStep(1)}
            onDone={() => {
              setServices(profile.services);
              void toMailbox();
            }}
          />
        )}

        {step === 3 && <SetupSteps onBack={() => setStep(2)} onDone={() => setStep(4)} />}

        {step === 4 && <TextsStep onBack={() => setStep(3)} onDone={() => setStep(5)} />}

        {step === 5 && (
          <div className="space-y-4">
            <h1 className="text-2xl font-semibold tracking-tight">Wann können Sie Termine anbieten?</h1>
            <p className="text-sm text-muted-foreground">
              Sobald alle Angaben da sind, fragt FallFlow den Kunden nach seinen Wunschtagen und schlägt einen freien Termin vor – nur an diesen Tagen, in diesem Zeitfenster. Den Termin bestätigen Sie mit einem Klick im Kalender (oder lassen FallFlow das später automatisch tun).
            </p>
            <div className="flex flex-wrap gap-2" role="group" aria-label="Verfügbare Wochentage">
              {DISPLAY_ORDER.map((day) => {
                const isActive = availability.workingDays.includes(day);
                return (
                  <button
                    key={day}
                    type="button"
                    aria-pressed={isActive}
                    onClick={() => toggleDay(day)}
                    className={cn(
                      "flex size-10 items-center justify-center rounded-xl border text-sm font-medium transition-colors",
                      isActive ? "border-accent bg-accent-soft text-accent" : "border-border bg-card text-muted-foreground hover:bg-muted",
                    )}
                  >
                    {WEEKDAY_LABELS[day]}
                  </button>
                );
              })}
            </div>
            <div className="grid gap-3 sm:grid-cols-2">
              <Field label="Von">
                <Input type="time" value={availability.slotStart} onChange={(e) => setAvailability({ ...availability, slotStart: e.target.value })} required />
              </Field>
              <Field label="Bis">
                <Input type="time" value={availability.slotEnd} onChange={(e) => setAvailability({ ...availability, slotEnd: e.target.value })} required />
              </Field>
              <Field label="Termindauer (Minuten)">
                <Input type="number" min={15} max={480} step={15} value={availability.slotMinutes} onChange={(e) => setAvailability({ ...availability, slotMinutes: Number(e.target.value) })} required />
              </Field>
              <Field label="Max. Termine pro Tag (optional)" hint="Leer lassen für unbegrenzt (nur durch das Zeitfenster begrenzt).">
                <Input
                  type="number"
                  min={1}
                  max={50}
                  placeholder="unbegrenzt"
                  value={availability.maxAppointmentsPerDay ?? ""}
                  onChange={(e) => setAvailability({ ...availability, maxAppointmentsPerDay: e.target.value ? Number(e.target.value) : null })}
                />
              </Field>
            </div>
          </div>
        )}

        {step === 6 && (
          <div className="space-y-4">
            <h1 className="text-2xl font-semibold tracking-tight">Website verbinden</h1>
            <p className="text-sm text-muted-foreground">Optional. Sie können diesen Schritt auch später in den Einstellungen erledigen.</p>
            <ol className="list-decimal space-y-1 pl-5 text-sm text-muted-foreground">
              <li>Code kopieren.</li>
              <li>Vor dem schließenden &lt;/body&gt;-Tag Ihrer Website einfügen (bei Website-Baukästen im Bereich „Eigener Code“).</li>
              <li>Website neu laden – der Button „Fragen? Chat starten“ erscheint unten rechts.</li>
            </ol>
            <WidgetSnippet appUrl={appUrl} companyId={companyId} />
            <div className="flex items-center gap-2 rounded-xl bg-background px-4 py-3 text-sm">
              {widgetReceived ? <CheckCircle2 className="size-4 text-success" /> : <CircleDashed className="size-4 text-muted-foreground" />}
              {widgetReceived ? "Erste Widget-Nachricht empfangen." : "Status: Noch keine Widget-Nachricht empfangen. Sie können diesen Schritt überspringen."}
            </div>
            <a href={`/widget/${companyId}`} target="_blank" rel="noreferrer" className="inline-block text-sm font-medium text-accent hover:underline">
              Widget in neuem Tab testen →
            </a>
            <div>
              <button type="button" onClick={next} className="text-sm font-medium text-muted-foreground hover:underline">
                Später erledigen →
              </button>
            </div>
          </div>
        )}

        {step === 7 && (
          <div className="space-y-4">
            <h1 className="text-2xl font-semibold tracking-tight">WhatsApp (optional)</h1>
            <p className="text-sm text-muted-foreground">
              Ihre Kunden schreiben Ihnen lieber per WhatsApp? Dann beantwortet die KI auch dort die Anfragen – mit den Fragen, die Sie selbst festlegen. Sie können diesen Schritt auch später unter Einstellungen → Verbindungen erledigen.
            </p>
            <WhatsAppCard canEdit />
            <div>
              <button type="button" onClick={next} className="text-sm font-medium text-muted-foreground hover:underline">
                Später erledigen →
              </button>
            </div>
          </div>
        )}

        {step === 8 && (
          <div className="space-y-4">
            <h1 className="text-2xl font-semibold tracking-tight">Letzter Schritt: Ihr Postfach verbinden</h1>
            <p className="text-sm text-muted-foreground">
              Ab dann beantwortet FallFlow neue Kundenanfragen automatisch – mit dem, was Sie gerade eingestellt haben. Dauert etwa 2 Minuten. Lieber gemeinsam? Rufen Sie an: <a href="tel:+4917621546311" className="font-medium text-foreground underline underline-offset-2">+49 176 21546311</a>
            </p>
            <ConnectionsPanel
              appUrl={appUrl}
              companyId={companyId}
              canManage
              gmail={connections.gmail}
              microsoftAvailable={connections.microsoftAvailable}
              returnTo="/onboarding"
              integrationResult={integrationResult}
              websiteConnected={false}
              showWebsite={false}
            />
            <div className="space-y-2 rounded-xl bg-accent-soft/50 p-4 text-sm">
              <p className="font-medium">Gut zu wissen</p>
              <ul className="list-disc space-y-1.5 pl-5 text-muted-foreground">
                <li>
                  <span className="font-medium text-foreground">Testmail ausprobieren:</span> Unter KI-Assistent → Antworten je Leistung sehen Sie genau, was Ihre Kunden bekommen – ohne dass etwas verschickt wird.
                </li>
                <li>
                  <span className="font-medium text-foreground">Fragen beantworten Sie selbst:</span> Stellt ein Kunde eine Frage (z. B. zum Preis), antwortet die KI nicht. Sie bekommen eine E-Mail mit seiner Frage und finden die Anfrage unter „Ihre Antwort nötig“.
                </li>
                <li>
                  <span className="font-medium text-foreground">Feinschliff, wann Sie möchten:</span> Terminzeiten, Ihre Texte und weitere Einstellungen haben gute Voreinstellungen – anpassen können Sie alles im KI-Assistenten.
                </li>
                <li>
                  <span className="font-medium text-foreground">Fertige Anfragen:</span> Sobald alle Angaben und Unterlagen da sind, bekommen Sie ebenfalls eine E-Mail. Empfänger und Benachrichtigungen ändern Sie unter Einstellungen → Profil.
                </li>
              </ul>
            </div>
          </div>
        )}

        {error && <Notice tone="error" className="mt-4">{error}</Notice>}

        {!GUIDED_STEPS.includes(step) && (
        <div className="mt-8 flex items-center justify-between">
          <Button variant="ghost" onClick={() => setStep(prevStep(step))} disabled={step === 0 || pending}>
            <ArrowLeft className="size-4" /> Zurück
          </Button>
          {step < STEPS.length - 1 ? (
            <Button onClick={next} loading={pending && nextStep(step) === STEPS.length - 1} disabled={step === 1 && !company.name.trim()}>
              Weiter <ArrowRight className="size-4" />
            </Button>
          ) : (
            <Button onClick={finish} loading={pending}>
              Abschließen
            </Button>
          )}
        </div>
        )}
      </Card>
    </div>
  );
}
