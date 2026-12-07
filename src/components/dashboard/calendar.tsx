"use client";

import { ChevronLeft, ChevronRight, Plus, Trash2 } from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Dialog } from "@/components/ui/dialog";
import { Field, Input, Select, Textarea } from "@/components/ui/form";
import { Notice } from "@/components/ui/states";
import type { Appointment } from "@/lib/data/types";
import { apiFetch, useMutation } from "@/lib/use-api";
import { cn } from "@/lib/utils";

const pad = (n: number) => String(n).padStart(2, "0");
const toLocalInput = (d: Date) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
const dayKey = (d: Date) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
/** Immer deutsche Zeit – sonst rechnet der Server (UTC) anders als der Browser (Hydration-Fehler). */
const TZ = "Europe/Berlin";
const time = (iso: string) => new Date(iso).toLocaleTimeString("de-DE", { hour: "2-digit", minute: "2-digit", timeZone: TZ });
const WEEKDAYS = ["Mo", "Di", "Mi", "Do", "Fr", "Sa", "So"];

const mondayOf = (d: Date) => {
  const x = new Date(d.getFullYear(), d.getMonth(), d.getDate());
  x.setDate(x.getDate() - ((x.getDay() + 6) % 7));
  return x;
};
const addDays = (d: Date, n: number) => {
  const x = new Date(d);
  x.setDate(x.getDate() + n);
  return x;
};

interface Draft {
  id?: string;
  caseId: string | null;
  title: string;
  startsAt: string;
  durationMin: number;
  notes: string;
  status?: Appointment["status"];
}

export function Calendar({ appointments, canWrite }: { appointments: Appointment[]; canWrite: boolean }) {
  const [view, setView] = useState<"list" | "month" | "week">("month");
  // Am Handy ist eine einfache Liste der nächsten Termine übersichtlicher als ein Monatsraster.
  useEffect(() => {
    // Erst nach dem ersten Rendern (Bildschirmbreite gibt es nur im Browser) – wie beim Cookie-Hinweis.
    const t = setTimeout(() => {
      if (window.matchMedia("(max-width: 767px)").matches) setView("list");
    }, 0);
    return () => clearTimeout(t);
  }, []);
  const upcoming = useMemo(() => {
    const startOfToday = new Date();
    startOfToday.setHours(0, 0, 0, 0);
    const list = appointments.filter((a) => new Date(a.startsAt) >= startOfToday).sort((a, b) => a.startsAt.localeCompare(b.startsAt));
    const groups = new Map<string, Appointment[]>();
    for (const a of list) {
      const k = dayKey(new Date(a.startsAt));
      groups.set(k, [...(groups.get(k) ?? []), a]);
    }
    return [...groups.entries()].map(([k, items]) => ({ day: new Date(items[0].startsAt), key: k, items }));
  }, [appointments]);
  const [cursor, setCursor] = useState(() => new Date());
  const [draft, setDraft] = useState<Draft | null>(null);
  const [declining, setDeclining] = useState(false);
  const [declineAt, setDeclineAt] = useState("");
  const { pending, error, setError, run } = useMutation();

  const byDay = useMemo(() => {
    const map = new Map<string, Appointment[]>();
    for (const a of appointments) {
      const k = dayKey(new Date(a.startsAt));
      map.set(k, [...(map.get(k) ?? []), a]);
    }
    return map;
  }, [appointments]);

  const days = useMemo(() => {
    if (view === "week") {
      const start = mondayOf(cursor);
      return Array.from({ length: 7 }, (_, i) => addDays(start, i));
    }
    const first = new Date(cursor.getFullYear(), cursor.getMonth(), 1);
    const start = mondayOf(first);
    return Array.from({ length: 42 }, (_, i) => addDays(start, i));
  }, [view, cursor]);

  const shift = (dir: -1 | 1) => {
    const d = new Date(cursor);
    if (view === "week") d.setDate(d.getDate() + dir * 7);
    else d.setMonth(d.getMonth() + dir, 1);
    setCursor(d);
  };

  const title =
    view === "list"
      ? "Demnächst"
      : view === "month"
      ? cursor.toLocaleDateString("de-DE", { month: "long", year: "numeric", timeZone: TZ })
      : `${days[0].toLocaleDateString("de-DE", { day: "numeric", month: "short", timeZone: TZ })} – ${days[6].toLocaleDateString("de-DE", { day: "numeric", month: "short", year: "numeric", timeZone: TZ })}`;

  const openNew = (day: Date) => {
    setError(null);
    const d = new Date(day);
    d.setHours(10, 0, 0, 0);
    setDraft({ caseId: null, title: "", startsAt: toLocalInput(d), durationMin: 60, notes: "" });
  };
  const openEdit = (a: Appointment) => {
    setError(null);
    setDeclining(false);
    setDraft({ id: a.id, caseId: a.caseId, title: a.title, startsAt: toLocalInput(new Date(a.startsAt)), durationMin: a.durationMin, notes: a.notes, status: a.status });
  };

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!draft) return;
    const body = { ...draft, startsAt: new Date(draft.startsAt).toISOString() };
    const ok = await run(() => apiFetch(draft.id ? "PUT" : "POST", "/api/appointments", body));
    if (ok) setDraft(null);
  };

  const remove = async () => {
    if (!draft?.id) return;
    const ok = await run(() => apiFetch("DELETE", `/api/appointments?id=${encodeURIComponent(draft.id!)}`));
    if (ok) setDraft(null);
  };

  const isAiProposal = draft?.id && draft.status === "proposed" && draft.caseId;

  const accept = async () => {
    if (!draft?.id) return;
    const ok = await run(() => apiFetch("POST", `/api/appointments/${draft.id}/accept`));
    if (ok) setDraft(null);
  };

  const startDeclining = () => {
    setError(null);
    setDeclineAt(draft?.startsAt ?? "");
    setDeclining(true);
  };

  const sendDecline = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!draft?.id || !declineAt) return;
    const ok = await run(() => apiFetch("POST", `/api/appointments/${draft.id}/decline`, { startsAt: new Date(declineAt).toISOString() }));
    if (ok) {
      setDeclining(false);
      setDraft(null);
    }
  };

  const today = dayKey(new Date());

  const chips = (day: Date) =>
    (byDay.get(dayKey(day)) ?? []).map((a) => (
      <button
        key={a.id}
        type="button"
        onClick={() => openEdit(a)}
        title={a.status === "proposed" ? "KI-Vorschlag – wartet auf Ihre Freigabe" : undefined}
        className={cn(
          "block w-full truncate rounded-md px-1.5 py-0.5 text-left text-xs hover:bg-accent hover:text-white",
          a.status === "proposed" ? "border border-dashed border-warning bg-warning-soft text-warning" : "bg-accent-soft text-accent",
        )}
      >
        {time(a.startsAt)} {a.title}
        {a.status === "proposed" ? " (vorgeschlagen)" : ""}
      </button>
    ));

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2">
          {view !== "list" && (
            <>
              <Button variant="ghost" size="sm" className="border border-border" aria-label="Zurück" onClick={() => shift(-1)}>
                <ChevronLeft className="size-4" />
              </Button>
              <Button variant="ghost" size="sm" className="border border-border" onClick={() => setCursor(new Date())}>
                Heute
              </Button>
              <Button variant="ghost" size="sm" className="border border-border" aria-label="Weiter" onClick={() => shift(1)}>
                <ChevronRight className="size-4" />
              </Button>
            </>
          )}
          <h2 className={cn("text-lg font-semibold capitalize", view !== "list" && "ml-2")}>{title}</h2>
        </div>
        <div className="flex gap-2">
          <div className="inline-flex rounded-xl border border-border bg-card p-0.5" role="group" aria-label="Ansicht">
            {(["list", "month", "week"] as const).map((v) => (
              <button key={v} type="button" aria-pressed={view === v} onClick={() => setView(v)} className={cn("rounded-lg px-3 py-1.5 text-sm", view === v ? "bg-accent text-white" : "text-muted-foreground")}>
                {v === "list" ? "Liste" : v === "month" ? "Monat" : "Woche"}
              </button>
            ))}
          </div>
          {canWrite && (
            <Button size="sm" onClick={() => openNew(new Date())}>
              <Plus className="size-4" /> Termin
            </Button>
          )}
        </div>
      </div>

      {/* Liste: die nächsten Termine (Standard am Handy) */}
      {view === "list" && (
        <div className="space-y-2">
          {upcoming.length === 0 && (
            <p className="rounded-2xl border border-dashed border-border bg-card px-4 py-8 text-center text-sm text-muted-foreground">
              Noch keine Termine. Sobald bei einer Anfrage alle Angaben da sind, fragt FallFlow den Kunden nach Wunschtagen und schlägt Ihnen hier einen Termin vor.
            </p>
          )}
          {upcoming.map((g) => (
            <Card key={g.key} className="p-3">
              <p className="mb-2 text-sm font-medium">
                {g.key === today ? "Heute, " : ""}
                {g.day.toLocaleDateString("de-DE", { weekday: "long", day: "numeric", month: "long", timeZone: TZ })}
              </p>
              <div className="space-y-1">{chips(g.day)}</div>
            </Card>
          ))}
        </div>
      )}

      {/* Desktop: Raster */}
      <Card className={cn("hidden overflow-hidden", view !== "list" && "md:block")}>
        <div className="grid grid-cols-7 border-b border-border bg-background text-center text-xs font-medium text-muted-foreground">
          {WEEKDAYS.map((w) => (
            <div key={w} className="py-2">
              {w}
            </div>
          ))}
        </div>
        <div className="grid grid-cols-7">
          {days.map((d) => {
            const outside = view === "month" && d.getMonth() !== cursor.getMonth();
            return (
              <div key={d.toISOString()} className={cn("min-h-28 space-y-1 border-b border-r border-border p-1.5", outside && "bg-background/60", view === "week" && "min-h-64")}>
                <button type="button" disabled={!canWrite} onClick={() => openNew(d)} className={cn("flex size-6 items-center justify-center rounded-full text-xs", dayKey(d) === today ? "bg-accent font-semibold text-white" : outside ? "text-muted-foreground/50" : "hover:bg-muted")} aria-label={`Termin am ${d.toLocaleDateString("de-DE", { timeZone: TZ })} anlegen`}>
                  {d.getDate()}
                </button>
                {chips(d)}
              </div>
            );
          })}
        </div>
      </Card>

      {/* Mobil: Agenda-Liste der sichtbaren Tage mit Terminen */}
      <div className={cn("space-y-2 md:hidden", view === "list" && "hidden")}>
        {days.filter((d) => byDay.has(dayKey(d)) && (view === "week" || d.getMonth() === cursor.getMonth())).length === 0 && (
          <p className="rounded-2xl border border-dashed border-border bg-card px-4 py-8 text-center text-sm text-muted-foreground">Keine Termine in diesem Zeitraum.</p>
        )}
        {days
          .filter((d) => byDay.has(dayKey(d)) && (view === "week" || d.getMonth() === cursor.getMonth()))
          .map((d) => (
            <Card key={d.toISOString()} className="p-3">
              <p className="mb-2 text-sm font-medium">{d.toLocaleDateString("de-DE", { weekday: "long", day: "numeric", month: "long", timeZone: TZ })}</p>
              <div className="space-y-1">{chips(d)}</div>
            </Card>
          ))}
      </div>

      <Dialog
        open={draft !== null}
        onClose={() => {
          setDraft(null);
          setDeclining(false);
        }}
        title={isAiProposal ? "KI-Terminvorschlag" : draft?.id ? "Termin bearbeiten" : "Termin erstellen"}
      >
        {draft && isAiProposal && !declining && (
          <div className="space-y-4">
            <p className="text-sm text-muted-foreground">
              Die KI hat diesen Termin vorbereitet. Der Kunde kennt den genauen Zeitpunkt noch nicht – erst nach Ihrer Freigabe (oder einem anderen von Ihnen gewählten Termin) erhält er eine Nachricht mit dem Termin.
            </p>
            <p className="rounded-xl bg-background px-4 py-3 text-sm font-medium">{new Date(draft.startsAt).toLocaleString("de-DE", { weekday: "long", day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit", timeZone: TZ })} Uhr</p>
            {error && <Notice tone="error">{error}</Notice>}
            <div className="flex items-center justify-between gap-2">
              <Button variant="ghost" onClick={remove} loading={pending}>
                <Trash2 className="size-4 text-danger" /> Löschen
              </Button>
              <div className="flex gap-2">
                <Button variant="secondary" onClick={startDeclining} disabled={pending}>
                  Ablehnen – anderen Termin wählen
                </Button>
                <Button onClick={accept} loading={pending}>
                  Akzeptieren
                </Button>
              </div>
            </div>
          </div>
        )}

        {draft && isAiProposal && declining && (
          <form onSubmit={sendDecline} className="space-y-4">
            <p className="text-sm text-muted-foreground">Welcher Termin soll dem Kunden stattdessen bestätigt werden?</p>
            <Field label="Neuer Termin">
              <Input type="datetime-local" value={declineAt} onChange={(e) => setDeclineAt(e.target.value)} required />
            </Field>
            {error && <Notice tone="error">{error}</Notice>}
            <div className="flex items-center justify-end gap-2">
              <Button type="button" variant="ghost" onClick={() => setDeclining(false)}>
                Zurück
              </Button>
              <Button type="submit" loading={pending}>
                Termin bestätigen und Kunden informieren
              </Button>
            </div>
          </form>
        )}

        {draft && !isAiProposal && (
          <form onSubmit={submit} className="space-y-4">
            <fieldset disabled={!canWrite} className="space-y-4">
              <Field label="Titel">
                <Input value={draft.title} onChange={(e) => setDraft({ ...draft, title: e.target.value })} required maxLength={160} />
              </Field>
              <div className="grid grid-cols-2 gap-3">
                <Field label="Beginn (verschieben durch Ändern)">
                  <Input type="datetime-local" value={draft.startsAt} onChange={(e) => setDraft({ ...draft, startsAt: e.target.value })} required />
                </Field>
                <Field label="Dauer (Min.)">
                  <Input type="number" min={5} max={1440} step={5} value={draft.durationMin} onChange={(e) => setDraft({ ...draft, durationMin: Number(e.target.value) })} required />
                </Field>
              </div>
              {draft.id && (
                <Field label="Status">
                  <Select value={draft.status ?? "confirmed"} onChange={(e) => setDraft({ ...draft, status: e.target.value as Appointment["status"] })}>
                    <option value="proposed">Vorgeschlagen</option>
                    <option value="confirmed">Bestätigt</option>
                  </Select>
                </Field>
              )}
              <Field label="Notiz">
                <Textarea value={draft.notes} onChange={(e) => setDraft({ ...draft, notes: e.target.value })} maxLength={1000} />
              </Field>
            </fieldset>
            {error && <Notice tone="error">{error}</Notice>}
            <div className="flex items-center justify-between gap-2">
              {draft.id && canWrite ? (
                <Button variant="ghost" onClick={remove} loading={pending}>
                  <Trash2 className="size-4 text-danger" /> Löschen
                </Button>
              ) : (
                <span />
              )}
              <div className="flex gap-2">
                <Button variant="ghost" onClick={() => setDraft(null)}>
                  Schließen
                </Button>
                {canWrite && (
                  <Button type="submit" loading={pending}>
                    Speichern
                  </Button>
                )}
              </div>
            </div>
          </form>
        )}
      </Dialog>
    </div>
  );
}
