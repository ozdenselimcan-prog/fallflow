"use client";
import { FEATURES } from "@/lib/config/features";

import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Card, CardHeader } from "@/components/ui/card";
import { Field, Input, Select, Switch, Textarea } from "@/components/ui/form";
import { Notice } from "@/components/ui/states";
import { TONE_LABELS, WEEKDAY_LABELS } from "@/lib/cases/fields";
import { TONES, type AssistantSettings } from "@/lib/data/types";
import { apiFetch, useMutation } from "@/lib/use-api";
import { cn } from "@/lib/utils";

const TOGGLES: { key: keyof Pick<AssistantSettings, "autoReply" | "autoFollowUp" | "appointmentBooking" | "humanHandoff">; label: string; hint: string }[] = [
  { key: "autoReply", label: "Automatisch antworten", hint: "An: FallFlow beantwortet neue Anfragen selbst. Aus: FallFlow bereitet die Anfragen nur vor (Angaben, Formulare, Unterlagen) und Sie antworten selbst." },
  { key: "autoFollowUp", label: "Fehlendes nachfragen", hint: "Fehlende Angaben und Unterlagen fragt FallFlow per E-Mail beim Kunden nach." },
  { key: "appointmentBooking", label: "Termine vereinbaren", hint: "Sind alle Angaben da, fragt FallFlow nach den Wunschtagen des Kunden und schlägt einen freien Termin vor. Aus: Sie vereinbaren Termine selbst." },
  { key: "humanHandoff", label: "Im Zweifel an Sie übergeben", hint: "Ist FallFlow unsicher oder möchte der Kunde persönlich mit Ihnen sprechen, antwortet FallFlow nicht selbst und gibt Ihnen Bescheid." },
];

/** Reihenfolge Mo–So in der Anzeige, intern 0 (So) – 6 (Sa) wie JS Date.getDay(). */
const DISPLAY_ORDER = [1, 2, 3, 4, 5, 6, 0];

export function AssistantForm({ initial, canEdit }: { initial: AssistantSettings; canEdit: boolean }) {
  const [s, setS] = useState(initial);
  const [saved, setSaved] = useState(false);
  const { pending, error, run } = useMutation();
  const set = <K extends keyof AssistantSettings>(k: K, v: AssistantSettings[K]) => {
    setS((prev) => ({ ...prev, [k]: v }));
    setSaved(false);
  };

  const toggleDay = (day: number) => {
    const has = s.workingDays.includes(day);
    const next = has ? s.workingDays.filter((d) => d !== day) : [...s.workingDays, day];
    set("workingDays", next.sort((a, b) => a - b));
  };

  return (
    <Card>
      <CardHeader title="Antworten & Termine" description="Wie FallFlow antwortet und wann Sie Termine anbieten." />
      <form
        className="space-y-5 p-5"
        onSubmit={async (e) => {
          e.preventDefault();
          const ok = await run(() => apiFetch("PUT", "/api/assistant", s));
          if (ok) setSaved(true);
        }}
      >
        <fieldset disabled={!canEdit || pending} className="space-y-5">
          {FEATURES.websiteChat && (
            <>
              <Field label="Name des Assistenten">
                <Input value={s.name} onChange={(e) => set("name", e.target.value)} maxLength={40} required />
              </Field>
              <Field label="Begrüßung">
                <Textarea value={s.greeting} onChange={(e) => set("greeting", e.target.value)} maxLength={300} required />
              </Field>
            </>
          )}
          <Field label="Ton Ihrer Antworten">
            <Select value={s.tone} onChange={(e) => set("tone", e.target.value as AssistantSettings["tone"])}>
              {TONES.map((t) => (
                <option key={t} value={t}>
                  {TONE_LABELS[t]}
                </option>
              ))}
            </Select>
          </Field>
          <ul className="divide-y divide-border rounded-xl border border-border">
            {TOGGLES.map((t) => (
              <li key={t.key} className="flex items-center justify-between gap-4 px-4 py-3">
                <div>
                  <p className="text-sm font-medium">{t.label}</p>
                  <p className="text-xs text-muted-foreground">{t.hint}</p>
                </div>
                <Switch checked={s[t.key]} onChange={(v) => set(t.key, v)} label={t.label} />
              </li>
            ))}
          </ul>

          {s.appointmentBooking && (
            <div id="termine" className="scroll-mt-20 space-y-3 rounded-xl border border-border p-4">
              <p className="text-sm font-medium">Termine: wann Sie Zeit haben</p>
              <p className="text-xs text-muted-foreground">
                FallFlow schlägt Termine nur an diesen Wochentagen und in diesem Zeitfenster vor – passend zu den Wunschtagen, die der Kunde nennt.
              </p>
              <div className="flex flex-wrap gap-2" role="group" aria-label="Verfügbare Wochentage">
                {DISPLAY_ORDER.map((day) => {
                  const active = s.workingDays.includes(day);
                  return (
                    <button
                      key={day}
                      type="button"
                      aria-pressed={active}
                      onClick={() => toggleDay(day)}
                      className={cn(
                        "flex size-10 items-center justify-center rounded-xl border text-sm font-medium transition-colors",
                        active ? "border-accent bg-accent-soft text-accent" : "border-border bg-card text-muted-foreground hover:bg-muted",
                      )}
                    >
                      {WEEKDAY_LABELS[day]}
                    </button>
                  );
                })}
              </div>
              <div className="grid gap-3 sm:grid-cols-2">
                <Field label="Von">
                  <Input type="time" value={s.slotStart} onChange={(e) => set("slotStart", e.target.value)} required />
                </Field>
                <Field label="Bis">
                  <Input type="time" value={s.slotEnd} onChange={(e) => set("slotEnd", e.target.value)} required />
                </Field>
                <Field label="Termindauer (Min.)">
                  <Input type="number" min={15} max={480} step={15} value={s.slotMinutes} onChange={(e) => set("slotMinutes", Number(e.target.value))} required />
                </Field>
                <Field label="Max. Termine pro Tag" hint="Leer lassen für unbegrenzt (nur durch das Zeitfenster begrenzt).">
                  <Input
                    type="number"
                    min={1}
                    max={50}
                    placeholder="unbegrenzt"
                    value={s.maxAppointmentsPerDay ?? ""}
                    onChange={(e) => set("maxAppointmentsPerDay", e.target.value ? Number(e.target.value) : null)}
                  />
                </Field>
              </div>
            </div>
          )}

          <div className="space-y-3 rounded-xl border border-border p-4">
            <p className="text-sm font-medium">Benachrichtigungen per E-Mail</p>
            <p className="text-xs text-muted-foreground">
              FallFlow schickt Ihnen eine kurze E-Mail, damit nichts liegen bleibt. Notfälle melden wir Ihnen immer.
            </p>
            <div className="flex items-center justify-between gap-4">
              <div>
                <p className="text-sm">Kunde hat eine Frage / Leistung unklar</p>
                <p className="text-xs text-muted-foreground">FallFlow antwortet dann bewusst nicht – Sie sollten zeitnah selbst antworten.</p>
              </div>
              <Switch checked={s.notifyAttention} onChange={(v) => set("notifyAttention", v)} label="Benachrichtigung bei Aufmerksamkeit benötigt" />
            </div>
            <div className="flex items-center justify-between gap-4">
              <div>
                <p className="text-sm">Anfrage fertig – alle Angaben da</p>
                <p className="text-xs text-muted-foreground">Alle Angaben und Unterlagen liegen vor, ggf. wartet ein Terminvorschlag auf Ihre Bestätigung.</p>
              </div>
              <Switch checked={s.notifyReady} onChange={(v) => set("notifyReady", v)} label="Benachrichtigung bei fertiger Anfrage" />
            </div>
            <Field label="Empfänger (optional)" hint="Leer lassen = an alle Inhaber und Admins Ihres Teams.">
              <Input type="email" value={s.notifyEmail} onChange={(e) => set("notifyEmail", e.target.value)} placeholder="z. B. buero@ihre-domain.de" maxLength={200} />
            </Field>
          </div>

          <div className="space-y-3 rounded-xl border border-border p-4">
            <p className="text-sm font-medium">Urlaub / Pause</p>
            <p className="text-xs text-muted-foreground">
              In diesem Zeitraum schlägt FallFlow keine Termine vor, sondern den nächsten freien Termin danach. Anfragen werden ganz normal weiter beantwortet.
            </p>
            <div className="grid gap-3 sm:grid-cols-2">
              <Field label="Von">
                <Input type="date" value={s.vacationFrom ?? ""} onChange={(e) => set("vacationFrom", e.target.value || null)} />
              </Field>
              <Field label="Bis">
                <Input type="date" value={s.vacationUntil ?? ""} onChange={(e) => set("vacationUntil", e.target.value || null)} />
              </Field>
            </div>
            {s.vacationFrom && s.vacationUntil && (
              <div className="flex items-center justify-between gap-3">
                <p className="text-xs text-muted-foreground">
                  Urlaub eingetragen: {s.vacationFrom} bis {s.vacationUntil}.
                </p>
                <button
                  type="button"
                  onClick={() => {
                    set("vacationFrom", null);
                    set("vacationUntil", null);
                  }}
                  className="shrink-0 text-xs font-medium text-accent hover:underline"
                >
                  Zurücksetzen
                </button>
              </div>
            )}
          </div>
        </fieldset>
        <p className="rounded-xl bg-muted px-4 py-3 text-xs text-muted-foreground">
          FallFlow nennt Preise nur wörtlich aus Ihrer Preisliste und gibt keine Fach- oder Rechtsauskünfte – solche Fragen landen bei Ihnen.
        </p>
        {error && <Notice tone="error">{error}</Notice>}
        {saved && <Notice tone="success">Gespeichert.</Notice>}
        {canEdit ? (
          <Button type="submit" loading={pending}>
            Speichern
          </Button>
        ) : (
          <Notice>Nur Inhaber und Admins können den Assistenten ändern.</Notice>
        )}
      </form>
    </Card>
  );
}
