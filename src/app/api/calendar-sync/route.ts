import { z } from "zod";
import { apiError, json, parseBody, withSession } from "@/lib/api";
import { calendarFeedUrl, icsBusy } from "@/lib/calendar/feed";
import { normalizeCalendarUrl } from "@/lib/calendar/ics";

/** Handy-Kalender: Abo-Link für die FallFlow-Termine und die Adresse des eigenen Kalenders (belegte Zeiten). */
export const GET = withSession(async (_req, { store, session }) => {
  const p = (await store.getCompany()).businessProfile;
  return json({ feedUrl: calendarFeedUrl(session.companyId, p.calendarFeedVersion ?? 0), busyUrl: p.busyCalendarUrl ?? "" });
});

const schema = z.object({ busyUrl: z.string().trim().max(1000) });

/** Adresse des eigenen Kalenders speichern (leer = entfernen). Vorher einmal abrufen, damit Tippfehler sofort auffallen. */
export const PUT = withSession(
  async (req, { store }) => {
    const body = await parseBody(req, schema);
    if (!body.ok) return body.res;
    const company = await store.getCompany();
    const raw = body.data.busyUrl;
    if (!raw) {
      await store.updateCompany({ businessProfile: { ...company.businessProfile, busyCalendarUrl: "" } });
      return json({ busyUrl: "", found: 0 });
    }
    const url = normalizeCalendarUrl(raw);
    if (!url) return apiError("Das ist keine gültige Kalender-Adresse. Sie beginnt mit https:// oder webcal://", 400);
    const res = await fetch(url, { signal: AbortSignal.timeout(8000), headers: { Accept: "text/calendar" } }).catch(() => null);
    const text = res?.ok ? await res.text().catch(() => "") : "";
    if (!text.includes("BEGIN:VCALENDAR")) return apiError("Unter dieser Adresse ist kein Kalender erreichbar. Bitte die „geheime Adresse im iCal-Format“ kopieren (siehe Anleitung).", 400);
    await store.updateCompany({ businessProfile: { ...company.businessProfile, busyCalendarUrl: url } });
    const found = (await icsBusy(url)).length;
    return json({ busyUrl: url, found });
  },
  { permission: "company:manage" },
);

/** Abo-Link erneuern: Der alte Link funktioniert danach nicht mehr (z. B. wenn er in falsche Hände geraten ist). */
export const POST = withSession(
  async (_req, { store, session }) => {
    const company = await store.getCompany();
    const version = (company.businessProfile.calendarFeedVersion ?? 0) + 1;
    await store.updateCompany({ businessProfile: { ...company.businessProfile, calendarFeedVersion: version } });
    return json({ feedUrl: calendarFeedUrl(session.companyId, version) });
  },
  { permission: "company:manage" },
);
