"use client";

import { CalendarPlus, Check, Copy, Link2 } from "lucide-react";
import Link from "next/link";
import { useEffect, useState } from "react";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/form";
import { Notice } from "@/components/ui/states";
import { apiFetch, useMutation } from "@/lib/use-api";

/**
 * Handy-Kalender verbinden – ohne Anmeldung bei Google/Apple:
 * 1) FallFlow-Termine per Abo-Link in den eigenen Kalender holen.
 * 2) Die „geheime Adresse“ des eigenen Kalenders eintragen, damit FallFlow belegte Zeiten nicht vorschlägt.
 */
export function CalendarSync({ canEdit, connected }: { canEdit: boolean; connected: boolean }) {
  const [feedUrl, setFeedUrl] = useState("");
  const [busyUrl, setBusyUrl] = useState("");
  const [saved, setSaved] = useState("");
  const [copied, setCopied] = useState(false);
  const [info, setInfo] = useState<string | null>(null);
  const { pending, error, setError, run } = useMutation();

  useEffect(() => {
    apiFetch<{ feedUrl: string; busyUrl: string }>("GET", "/api/calendar-sync")
      .then((d) => {
        setFeedUrl(d.feedUrl);
        setBusyUrl(d.busyUrl);
        setSaved(d.busyUrl);
      })
      .catch(() => {});
  }, []);

  const copy = async () => {
    await navigator.clipboard?.writeText(feedUrl).catch(() => {});
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const saveBusy = async (e: React.FormEvent) => {
    e.preventDefault();
    setInfo(null);
    const r = await run(() => apiFetch<{ busyUrl: string; found: number }>("PUT", "/api/calendar-sync", { busyUrl }), { refresh: false });
    if (r) {
      setSaved(r.busyUrl);
      setBusyUrl(r.busyUrl);
      setInfo(r.busyUrl ? `Verbunden – ${r.found} belegte ${r.found === 1 ? "Zeit" : "Zeiten"} in den nächsten 60 Tagen gefunden. Dort schlägt FallFlow keine Termine vor.` : "Kalender getrennt.");
    }
  };

  const renew = async () => {
    setError(null);
    const d = await run(() => apiFetch<{ feedUrl: string }>("POST", "/api/calendar-sync"), { refresh: false });
    if (d) {
      setFeedUrl(d.feedUrl);
      setInfo("Neuer Link erstellt – der alte funktioniert nicht mehr. Bitte im Handy-Kalender neu abonnieren.");
    }
  };

  const webcal = feedUrl.replace(/^https:\/\//, "webcal://");

  return (
    <Card className="p-5">
      <details open={!connected && !saved}>
        <summary className="flex cursor-pointer list-none items-center gap-2 font-semibold [&::-webkit-details-marker]:hidden">
          <CalendarPlus className="size-5 text-accent" aria-hidden />
          Mit Ihrem Handy-Kalender verbinden
          {(saved || connected) && <span className="ml-1 rounded-full bg-success-soft px-2 py-0.5 text-xs font-medium text-success">verbunden</span>}
        </summary>
        <div className="mt-4 space-y-6 text-sm">
          <section>
            <h3 className="font-medium">1. FallFlow-Termine in Ihrem Kalender sehen</h3>
            <p className="mt-1 text-muted-foreground">Einmal abonnieren – danach erscheinen alle Termine automatisch in Ihrem Kalender auf Handy und Rechner (Vorschläge als „noch nicht bestätigt“).</p>
            <div className="mt-3 flex flex-wrap gap-2">
              <a href={webcal} className="inline-flex items-center gap-1.5 rounded-xl bg-accent px-3 py-2 font-medium text-white hover:opacity-90">
                <Link2 className="size-4" /> Am iPhone abonnieren
              </a>
              <Button type="button" variant="ghost" className="border border-border" onClick={copy} disabled={!feedUrl}>
                {copied ? <Check className="size-4 text-success" /> : <Copy className="size-4" />} {copied ? "Kopiert" : "Link kopieren"}
              </Button>
            </div>
            <p className="mt-2 text-xs text-muted-foreground">
              Google-Kalender: auf calendar.google.com links bei „Weitere Kalender“ auf + → „Per URL“ und den kopierten Link einfügen. Outlook: „Kalender hinzufügen“ → „Aus dem Internet abonnieren“.
              {canEdit && (
                <>
                  {" "}
                  Link in falsche Hände geraten?{" "}
                  <button type="button" onClick={renew} className="underline underline-offset-2">
                    Neuen Link erstellen
                  </button>
                </>
              )}
            </p>
          </section>

          <section>
            <h3 className="font-medium">2. Belegte Zeiten aus Ihrem Kalender berücksichtigen</h3>
            <p className="mt-1 text-muted-foreground">Dann schlägt FallFlow keine Termine vor, an denen Sie schon verplant sind.</p>
            <form onSubmit={saveBusy} className="mt-3 flex flex-col gap-2 sm:flex-row">
              <Input value={busyUrl} onChange={(e) => setBusyUrl(e.target.value)} placeholder="https://calendar.google.com/calendar/ical/…/basic.ics" disabled={!canEdit} aria-label="Geheime Adresse Ihres Kalenders" />
              {canEdit && (
                <Button type="submit" loading={pending} className="shrink-0">
                  {busyUrl || !saved ? "Speichern" : "Trennen"}
                </Button>
              )}
            </form>
            <details className="mt-2 text-xs text-muted-foreground">
              <summary className="cursor-pointer">Wo finde ich diese Adresse?</summary>
              <ul className="mt-2 list-disc space-y-1 pl-5">
                <li>
                  <b>Google-Kalender</b> (am Rechner): calendar.google.com → Zahnrad → Einstellungen → links Ihren Kalender wählen → ganz unten „Privatadresse im iCal-Format“ kopieren.
                </li>
                <li>
                  <b>iPhone / iCloud</b>: In der Kalender-App unten „Kalender“ → beim Kalender auf ⓘ → „Öffentlicher Kalender“ einschalten → „Link teilen“ → kopieren.
                </li>
                <li>
                  <b>Outlook / Microsoft 365</b>: Am besten direkt verbinden unter{" "}
                  <Link href="/dashboard/settings/connections" className="underline underline-offset-2">
                    Einstellungen → Verbindungen
                  </Link>
                  .
                </li>
              </ul>
              <p className="mt-2">Die Adresse ist geheim – FallFlow liest damit nur, wann Sie belegt sind, und zeigt sie niemandem.</p>
            </details>
          </section>

          {info && <Notice tone="success">{info}</Notice>}
          {error && <Notice tone="error">{error}</Notice>}
        </div>
      </details>
    </Card>
  );
}
