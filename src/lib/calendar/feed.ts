import { createHmac, timingSafeEqual } from "node:crypto";
import { siteConfig } from "@/lib/config/site";
import type { Store } from "@/lib/data/store";
import { outlookBusy } from "@/lib/integrations/outlook-calendar";
import { normalizeCalendarUrl, parseIcsBusy, type Busy } from "./ics";

const key = () => process.env.CONNECTIONS_SECRET || process.env.CRON_SECRET || "";
const sign = (companyId: string, version: number) => createHmac("sha256", key()).update(`calendar-feed.${companyId}.${version}`).digest("base64url").slice(0, 32);

/**
 * Geheimer Abo-Link für den Handy-Kalender: "<companyId>.<version>.<signatur>". Wer ihn kennt, sieht die Termine – daher
 * lässt er sich jederzeit erneuern (version + 1), dann funktioniert der alte nicht mehr.
 */
export const calendarFeedToken = (companyId: string, version: number) => `${companyId}.${version}.${sign(companyId, version)}`;

export function calendarFeedUrl(companyId: string, version: number): string {
  return `${siteConfig.appUrl}/api/calendar/feed/${calendarFeedToken(companyId, version)}.ics`;
}

/** Prüft den Link; gibt companyId und Version zurück (die Version muss noch zur gespeicherten passen). */
export function verifyCalendarFeedToken(token: string): { companyId: string; version: number } | null {
  const [companyId, v, sig] = token.replace(/\.ics$/i, "").split(".");
  const version = Number(v);
  if (!companyId || !sig || !Number.isInteger(version) || !key()) return null;
  const expected = Buffer.from(sign(companyId, version));
  const given = Buffer.from(sig);
  return expected.length === given.length && timingSafeEqual(expected, given) ? { companyId, version } : null;
}

/** So weit im Voraus schauen wir in den eigenen Kalender (passt zu den Terminvorschlägen). */
const HORIZON_DAYS = 60;
const MAX_BYTES = 3_000_000;

/** Belegte Zeiten aus der „geheimen Adresse“ eines Kalenders (Google, iCloud …). Fehler → leer (Termine gehen trotzdem). */
export async function icsBusy(url: string, now = new Date()): Promise<Busy[]> {
  const safe = normalizeCalendarUrl(url);
  if (!safe) return [];
  try {
    const res = await fetch(safe, { signal: AbortSignal.timeout(8000), redirect: "follow", headers: { Accept: "text/calendar" } });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const text = (await res.text()).slice(0, MAX_BYTES);
    if (!text.includes("BEGIN:VCALENDAR")) throw new Error("keine Kalenderdatei");
    return parseIcsBusy(text, now, new Date(now.getTime() + HORIZON_DAYS * 86_400_000));
  } catch (err) {
    console.error("[calendar] Eigener Kalender nicht abrufbar:", err instanceof Error ? err.message : "unbekannt");
    return [];
  }
}

/** Alle Zeiten, in denen der Betrieb schon verplant ist: Outlook-Verbindung und/oder eigener Kalender per Adresse. */
export async function busyTimes(store: Store, companyId: string): Promise<Busy[]> {
  const url = (await store.getCompany()).businessProfile.busyCalendarUrl ?? "";
  const [outlook, ics] = await Promise.all([outlookBusy(companyId), url ? icsBusy(url) : Promise.resolve([])]);
  return [...outlook, ...ics];
}
