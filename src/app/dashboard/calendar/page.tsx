import type { Metadata } from "next";
import Link from "next/link";
import { Calendar } from "@/components/dashboard/calendar";
import { CalendarSync } from "@/components/dashboard/calendar-sync";
import { PageHeader } from "@/components/ui/card";
import { can } from "@/lib/auth/permissions";
import { requireSession } from "@/lib/auth/session";
import { getStore } from "@/lib/data";
import { getConnection } from "@/lib/integrations/connections-store";

export const metadata: Metadata = { title: "Termine" };

const DAY = ["So", "Mo", "Di", "Mi", "Do", "Fr", "Sa"];

/** „Mo–Fr“ bzw. „Mo, Mi, Fr“ – so kurz wie möglich. */
function dayRange(days: number[]): string {
  const sorted = [...days].sort((a, b) => ((a + 6) % 7) - ((b + 6) % 7));
  const idx = sorted.map((d) => (d + 6) % 7);
  const consecutive = idx.every((d, i) => i === 0 || d === idx[i - 1] + 1);
  return consecutive && sorted.length > 2 ? `${DAY[sorted[0]]}–${DAY[sorted[sorted.length - 1]]}` : sorted.map((d) => DAY[d]).join(", ");
}

export default async function CalendarPage() {
  const session = await requireSession();
  const store = await getStore(session);
  const [appointments, settings, company, outlook] = await Promise.all([
    store.listAppointments(),
    store.getAssistant(),
    store.getCompany(),
    session.demo ? Promise.resolve(null) : getConnection(session.companyId, "outlook_calendar").catch(() => null),
  ]);
  const canManage = can(session.role, "company:manage");

  return (
    <>
      <PageHeader title="Termine" description="Ihre Termine mit Kunden – bestätigen, verschieben, absagen." />
      <div className="mb-4 space-y-3">
        <p className="text-sm text-muted-foreground">
          {settings.appointmentBooking ? (
            <>
              FallFlow bietet Termine an: <span className="font-medium text-foreground">{dayRange(settings.workingDays)}, {settings.slotStart}–{settings.slotEnd} Uhr, je {settings.slotMinutes} Min.</span>
            </>
          ) : (
            <>FallFlow schlägt gerade keine Termine vor.</>
          )}{" "}
          ·{" "}
          <Link href="/dashboard/assistant#termine" className="font-medium text-accent hover:underline">
            Ändern
          </Link>
        </p>
        {!session.demo && <CalendarSync canEdit={canManage} connected={Boolean(outlook) || Boolean(company.businessProfile.busyCalendarUrl)} />}
      </div>
      <Calendar appointments={appointments} canWrite={can(session.role, "appointments:write")} />
    </>
  );
}
