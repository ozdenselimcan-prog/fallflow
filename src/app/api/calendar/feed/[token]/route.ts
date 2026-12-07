import type { NextRequest } from "next/server";
import { buildIcs } from "@/lib/calendar/ics";
import { verifyCalendarFeedToken } from "@/lib/calendar/feed";
import { getPublicStore } from "@/lib/data";

/**
 * Kalender-Abo für den Handy-Kalender (iPhone, Google, Outlook): alle FallFlow-Termine ab vor 30 Tagen. Ohne Login –
 * geschützt durch den geheimen Link (siehe calendar/feed.ts). Terminvorschläge erscheinen als „vorläufig“.
 */
export async function GET(_req: NextRequest, ctx: RouteContext<"/api/calendar/feed/[token]">) {
  const { token } = await ctx.params;
  const parsed = verifyCalendarFeedToken(token);
  const notFound = () => new Response("Nicht gefunden", { status: 404 });
  if (!parsed) return notFound();
  const store = await getPublicStore(parsed.companyId);
  if (!store) return notFound();
  const company = await store.getCompany();
  if ((company.businessProfile.calendarFeedVersion ?? 0) !== parsed.version) return notFound();

  const since = Date.now() - 30 * 86_400_000;
  const [appointments, cases] = await Promise.all([store.listAppointments(), store.listCases()]);
  const caseById = new Map(cases.map((c) => [c.id, c]));
  const events = appointments
    .filter((a) => Date.parse(a.startsAt) >= since)
    .map((a) => {
      const c = a.caseId ? caseById.get(a.caseId) : undefined;
      const f = c?.fields ?? {};
      const name = c?.customerName && c.customerName !== "Unbekannt" ? c.customerName : "";
      const service = c?.service && c.service !== "Sonstiges" ? c.service : "";
      const street = f.street ?? "";
      const location = /\b\d{5}\b/.test(street) ? street : [street, [f.postalCode, f.city].filter(Boolean).join(" ")].filter(Boolean).join(", ");
      const summary = name ? `${name}${service ? ` – ${service}` : ""}` : a.title;
      return {
        id: a.id,
        start: new Date(a.startsAt),
        durationMin: a.durationMin,
        summary: a.status === "proposed" ? `Vorschlag (noch nicht bestätigt): ${summary}` : summary,
        location: location || undefined,
        description: [f.phone ? `Telefon: ${f.phone}` : "", f.email ? `E-Mail: ${f.email}` : "", a.notes && !/Automatisch von der KI vorgeschlagen/.test(a.notes) ? a.notes : "", c ? `In FallFlow: https://fallflow.eu/dashboard/cases/${c.id}` : ""]
          .filter(Boolean)
          .join("\n"),
        tentative: a.status === "proposed",
      };
    });

  return new Response(buildIcs(`FallFlow – ${company.name}`, events), {
    headers: { "Content-Type": "text/calendar; charset=utf-8", "Cache-Control": "private, max-age=300", "Content-Disposition": 'inline; filename="fallflow-termine.ics"' },
  });
}
