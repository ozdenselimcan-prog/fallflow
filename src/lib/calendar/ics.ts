import { berlinWallTimeToUtc } from "@/lib/intake/scheduling";

/**
 * Kalenderdateien (iCalendar, RFC 5545) – ohne externe Bibliothek, bewusst nur das, was wir brauchen:
 * 1) buildIcs: FallFlow-Termine als Kalender-Abo (iPhone, Google, Outlook abonnieren den Link).
 * 2) parseIcsBusy: belegte Zeiten aus der „geheimen Adresse“ des eigenen Kalenders (Google, iCloud …) lesen, damit
 *    FallFlow dort keine Termine vorschlägt. Wiederholungen (täglich, wöchentlich, monatlich, jährlich) werden aufgelöst.
 */

export interface Busy {
  startsAt: string;
  durationMin: number;
}

export interface FeedEvent {
  id: string;
  start: Date;
  durationMin: number;
  summary: string;
  location?: string;
  description?: string;
  tentative?: boolean;
}

const esc = (s: string) => s.replace(/\\/g, "\\\\").replace(/;/g, "\\;").replace(/,/g, "\\,").replace(/\r?\n/g, "\\n");
const stamp = (d: Date) => d.toISOString().replace(/[-:]/g, "").replace(/\.\d{3}/, "");

/** Lange Zeilen falten (max. 75 Bytes je Zeile; wir falten vorsichtig nach 60 Zeichen wegen Umlauten). */
function fold(line: string): string {
  if (line.length <= 60) return line;
  const parts: string[] = [];
  for (let i = 0; i < line.length; i += 60) parts.push(line.slice(i, i + 60));
  return parts.join("\r\n ");
}

export function buildIcs(calendarName: string, events: FeedEvent[], now = new Date()): string {
  const lines = [
    "BEGIN:VCALENDAR",
    "VERSION:2.0",
    "PRODID:-//FallFlow//Termine//DE",
    "CALSCALE:GREGORIAN",
    "METHOD:PUBLISH",
    `X-WR-CALNAME:${esc(calendarName)}`,
    "X-WR-TIMEZONE:Europe/Berlin",
    "REFRESH-INTERVAL;VALUE=DURATION:PT15M",
    "X-PUBLISHED-TTL:PT15M",
  ];
  for (const e of events) {
    const end = new Date(e.start.getTime() + e.durationMin * 60_000);
    lines.push(
      "BEGIN:VEVENT",
      `UID:${e.id}@fallflow.eu`,
      `DTSTAMP:${stamp(now)}`,
      `DTSTART:${stamp(e.start)}`,
      `DTEND:${stamp(end)}`,
      `SUMMARY:${esc(e.summary)}`,
      ...(e.location ? [`LOCATION:${esc(e.location)}`] : []),
      ...(e.description ? [`DESCRIPTION:${esc(e.description)}`] : []),
      `STATUS:${e.tentative ? "TENTATIVE" : "CONFIRMED"}`,
      "END:VEVENT",
    );
  }
  lines.push("END:VCALENDAR");
  return lines.map(fold).join("\r\n") + "\r\n";
}

interface Prop {
  params: Record<string, string>;
  value: string;
}

/** Zeilen entfalten und in Eigenschaften zerlegen ("DTSTART;TZID=Europe/Berlin:20261208T090000"). */
function parseLines(text: string): { name: string; prop: Prop }[] {
  const unfolded = text.replace(/\r\n/g, "\n").replace(/\n[ \t]/g, "");
  const out: { name: string; prop: Prop }[] = [];
  for (const raw of unfolded.split("\n")) {
    const line = raw.trimEnd();
    const colon = line.indexOf(":");
    if (colon < 0) continue;
    const [name, ...paramParts] = line.slice(0, colon).split(";");
    const params: Record<string, string> = {};
    for (const p of paramParts) {
      const eq = p.indexOf("=");
      if (eq > 0) params[p.slice(0, eq).toUpperCase()] = p.slice(eq + 1).replace(/^"|"$/g, "");
    }
    out.push({ name: name.toUpperCase(), prop: { params, value: line.slice(colon + 1) } });
  }
  return out;
}

/** Zeitpunkt aus DTSTART/DTEND/EXDATE. Ohne „Z“ gilt die Zeit als deutsche Ortszeit (unsere Nutzer sind in DE). */
function parseTime(value: string, params: Record<string, string>): { at: Date; allDay: boolean } | null {
  const m = value.trim().match(/^(\d{4})(\d{2})(\d{2})(?:T(\d{2})(\d{2})(\d{2})?(Z)?)?$/);
  if (!m) return null;
  const [, y, mo, d, hh, mi, , z] = m;
  if (params.VALUE === "DATE" || hh === undefined) return { at: berlinWallTimeToUtc(+y, +mo, +d, 0, 0), allDay: true };
  if (z) return { at: new Date(Date.UTC(+y, +mo - 1, +d, +hh, +mi)), allDay: false };
  return { at: berlinWallTimeToUtc(+y, +mo, +d, +hh, +mi), allDay: false };
}

/** ISO-Dauer wie PT1H30M oder P1D in Millisekunden. */
function parseDuration(value: string): number | null {
  const m = value.match(/^([+-])?P(?:(\d+)W)?(?:(\d+)D)?(?:T(?:(\d+)H)?(?:(\d+)M)?(?:(\d+)S)?)?$/);
  if (!m) return null;
  const [, , w, d, h, mi, s] = m;
  return (((+(w ?? 0) * 7 + +(d ?? 0)) * 24 + +(h ?? 0)) * 60 + +(mi ?? 0)) * 60_000 + +(s ?? 0) * 1000;
}

const BERLIN_PARTS = new Intl.DateTimeFormat("en-US", { timeZone: "Europe/Berlin", hourCycle: "h23", year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit", weekday: "short" });
const WD: Record<string, number> = { Sun: 0, Mon: 1, Tue: 2, Wed: 3, Thu: 4, Fri: 5, Sat: 6 };
const RRULE_DAYS: Record<string, number> = { SU: 0, MO: 1, TU: 2, WE: 3, TH: 4, FR: 5, SA: 6 };

function berlinParts(d: Date) {
  const p = Object.fromEntries(BERLIN_PARTS.formatToParts(d).map((x) => [x.type, x.value])) as Record<string, string>;
  return { y: +p.year, m: +p.month, d: +p.day, hh: +p.hour, mi: +p.minute, wd: WD[p.weekday] };
}

/** Termine einer Wiederholungsregel (Startzeitpunkte), bis `to` bzw. COUNT – in deutscher Ortszeit, also sommerzeitfest. */
function expandRule(start: Date, rule: string, to: Date): Date[] {
  const r = Object.fromEntries(rule.split(";").map((kv) => kv.split("=") as [string, string]));
  const freq = r.FREQ;
  const interval = Math.max(1, Number(r.INTERVAL) || 1);
  const count = r.COUNT ? Number(r.COUNT) : Infinity;
  const until = r.UNTIL ? (parseTime(r.UNTIL, {})?.at ?? to) : to;
  const end = until < to ? until : to;
  const s = berlinParts(start);
  const at = (y: number, m: number, d: number) => berlinWallTimeToUtc(y, m, d, s.hh, s.mi);
  const out: Date[] = [];
  const byDay = (r.BYDAY ?? "")
    .split(",")
    .map((x) => RRULE_DAYS[x.replace(/^[+-]?\d+/, "")])
    .filter((x) => x !== undefined);
  for (let i = 0; out.length < count && i < 3000; i++) {
    let batch: Date[] = [];
    if (freq === "DAILY") batch = [at(s.y, s.m, s.d + i * interval)];
    else if (freq === "WEEKLY") {
      // Montag der Woche des Starts, dann die gewünschten Wochentage dieser (i-ten) Woche.
      const mondayOffset = (s.wd + 6) % 7;
      const days = byDay.length ? byDay : [s.wd];
      batch = days
        .map((wd) => at(s.y, s.m, s.d - mondayOffset + i * 7 * interval + ((wd + 6) % 7)))
        .sort((a, b) => a.getTime() - b.getTime())
        .filter((d) => d >= start);
    } else if (freq === "MONTHLY") batch = [at(s.y, s.m + i * interval, s.d)];
    else if (freq === "YEARLY") batch = [at(s.y + i * interval, s.m, s.d)];
    else return [start];
    if (batch.length && batch[0] > end) break;
    for (const d of batch) {
      if (d > end || out.length >= count) break;
      out.push(d);
    }
  }
  return out;
}

/** Belegte Zeiten im Zeitraum [from, to] – ohne abgesagte und als „frei“ markierte Einträge. */
export function parseIcsBusy(text: string, from: Date, to: Date): Busy[] {
  const busy: Busy[] = [];
  let ev: { name: string; prop: Prop }[] | null = null;
  let depth = 0;
  for (const item of parseLines(text)) {
    if (item.name === "BEGIN") {
      if (item.prop.value.toUpperCase() === "VEVENT") ev = [];
      else if (ev) depth++;
      continue;
    }
    if (item.name === "END") {
      if (ev && depth > 0) depth--;
      else if (ev && item.prop.value.toUpperCase() === "VEVENT") {
        busy.push(...eventBusy(ev, from, to));
        ev = null;
      }
      continue;
    }
    if (ev && depth === 0) ev.push(item);
  }
  return busy;
}

function eventBusy(props: { name: string; prop: Prop }[], from: Date, to: Date): Busy[] {
  const get = (n: string) => props.find((p) => p.name === n)?.prop;
  if (get("STATUS")?.value.toUpperCase() === "CANCELLED") return [];
  if (get("TRANSP")?.value.toUpperCase() === "TRANSPARENT") return [];
  const dtstart = get("DTSTART");
  const start = dtstart && parseTime(dtstart.value, dtstart.params);
  if (!start) return [];
  const dtend = get("DTEND");
  const endTime = dtend && parseTime(dtend.value, dtend.params);
  const dur = get("DURATION");
  const length = endTime ? endTime.at.getTime() - start.at.getTime() : dur ? (parseDuration(dur.value) ?? 0) : start.allDay ? 86_400_000 : 0;
  if (length <= 0) return [];
  const rule = get("RRULE")?.value;
  const exdates = new Set(
    props
      .filter((p) => p.name === "EXDATE")
      .flatMap((p) => p.prop.value.split(",").map((v) => parseTime(v, p.prop.params)?.at.getTime()))
      .filter((x): x is number => x !== undefined),
  );
  const starts = rule ? expandRule(start.at, rule, to) : [start.at];
  return starts
    .filter((s) => !exdates.has(s.getTime()) && s.getTime() + length > from.getTime() && s <= to)
    .map((s) => ({ startsAt: s.toISOString(), durationMin: Math.round(length / 60_000) }));
}

/**
 * Adresse eines Kalenders, die FallFlow abrufen darf: webcal:// wird zu https://, nur https, keine internen Adressen
 * (kein localhost, keine IP-Adressen) – der Server soll nicht auf Wunsch beliebige interne Dienste aufrufen.
 */
export function normalizeCalendarUrl(raw: string): string | null {
  const s = raw.trim().replace(/^webcals?:\/\//i, "https://");
  let u: URL;
  try {
    u = new URL(s);
  } catch {
    return null;
  }
  if (u.protocol !== "https:" || u.username || u.password) return null;
  const host = u.hostname.toLowerCase();
  if (host === "localhost" || host.endsWith(".local") || host.endsWith(".internal") || /^[\d.]+$/.test(host) || host.includes(":")) return null;
  return u.toString();
}
