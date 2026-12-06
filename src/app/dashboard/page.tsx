import type { Metadata } from "next";
import Link from "next/link";
import { ArrowRight, CalendarCheck, CheckCircle2, Hourglass, Inbox, PartyPopper, Sparkles } from "lucide-react";
import { CaseTable } from "@/components/dashboard/case-table";
import { LiveRefresh } from "@/components/dashboard/live-refresh";
import { Card, CardHeader } from "@/components/ui/card";
import { buttonStyles } from "@/components/ui/button";
import { SetupVideoButton } from "@/components/ui/setup-video";
import { listConnections } from "@/lib/integrations/connections-store";
import { requireSession } from "@/lib/auth/session";
import { pushConfigured, pushSubscriptionsOf } from "@/lib/push";
import { getStore } from "@/lib/data";
import { buildAttention } from "@/lib/intake/attention";
import { buildCaseMeta } from "@/lib/intake/meta";
import { cn, greeting, timeAgo } from "@/lib/utils";

export const metadata: Metadata = { title: "Dashboard" };

const dot = { accent: "bg-accent", warning: "bg-warning", success: "bg-success" } as const;

export default async function DashboardPage() {
  const session = await requireSession();
  const store = await getStore(session);
  const [stats, cases, documents, appointments, events, questions, company, templateDocs, templates, serviceMessages] = await Promise.all([
    store.getStats(),
    store.listCases({ sort: "newest" }),
    store.listDocuments(),
    store.listAppointments(),
    store.listRecentEvents(12),
    store.listQuestions(),
    store.getCompany(),
    store.listTemplateDocuments(),
    store.listDocumentTemplates(),
    store.listServiceMessages(),
  ]);
  // Noch kein Postfach verbunden: Hinweis mit Einrichtungs-Video (nicht im Demo-Modus).
  const mailboxConnected = session.demo || (await listConnections(session.companyId).catch(() => [])).some((c) => c.status === "connected");

  // Kein Gerät für Benachrichtigungen angemeldet (oder die Anmeldung war veraltet und wurde entfernt): Hinweis zeigen.
  const pushMissing = !session.demo && pushConfigured() && !pushSubscriptionsOf(company.businessProfile).some((s) => s.userId === session.userId);

  const tiles = [
    { label: "Neue Anfragen", value: stats.newRequests, icon: Inbox, href: "/dashboard/intake?status=NEW" },
    { label: "Vollständige Fälle", value: stats.completeCases, icon: CheckCircle2, href: "/dashboard/cases?status=READY_FOR_REVIEW" },
    { label: "Warten auf Kundendaten", value: stats.waitingForCustomer, icon: Hourglass, href: "/dashboard/intake?status=WAITING_FOR_CUSTOMER" },
    { label: "Heute anstehende Termine", value: stats.appointmentsToday, icon: CalendarCheck, href: "/dashboard/calendar" },
    { label: "Von der KI vorbereitet", value: stats.autoQualified, icon: Sparkles, href: "/dashboard/intake" },
  ];

  const attention = buildAttention({ cases, documents, appointments });
  const active = cases.filter((c) => c.status !== "CONVERTED").sort((a, b) => b.updatedAt.localeCompare(a.updatedAt)).slice(0, 6);
  const meta = buildCaseMeta(active, questions, documents, { energyCertificate: company.foerderEnergyCertificate, floorplan: company.foerderFloorplan, profiled: Boolean(company.businessProfile?.industry) }, templateDocs, templates, serviceMessages);
  const nameOf = new Map(cases.map((c) => [c.id, c.customerName && c.customerName !== "Unbekannt" ? c.customerName : (c.fields.email ?? c.customerName)]));

  return (
    <div className="space-y-8">
      <LiveRefresh active everyMs={15000} />
      <div>
        <h1 className="text-2xl font-semibold tracking-tight sm:text-3xl">
          {greeting()}
          {session.firstName ? `, ${session.firstName}` : ""}.
        </h1>
        <p className="mt-1 text-sm text-muted-foreground">Von der ersten Kundenanfrage zum vollständig vorbereiteten Auftrag.</p>
      </div>

      {!mailboxConnected && (
        <Card className="flex flex-col gap-4 p-5 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <p className="font-semibold">Fast geschafft: Verbinden Sie Ihr E-Mail-Postfach</p>
            <p className="mt-1 text-sm text-muted-foreground">Erst dann übernimmt FallFlow Ihre Kundenanfragen automatisch. Im Video sehen Sie in 90 Sekunden, wie die Einrichtung funktioniert.</p>
          </div>
          <div className="flex shrink-0 flex-wrap items-center gap-4">
            <SetupVideoButton />
            <Link href="/dashboard/settings/connections" className={buttonStyles({ size: "sm" })}>
              Postfach verbinden
            </Link>
          </div>
        </Card>
      )}

      {mailboxConnected && pushMissing && (
        <Card className="flex flex-col gap-3 p-5 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <p className="font-semibold">Benachrichtigungen aufs Handy einschalten</p>
            <p className="mt-1 text-sm text-muted-foreground">Damit Sie Notfälle und neue Termine sofort mitbekommen – auch wenn FallFlow nicht offen ist. Am besten direkt auf Ihrem Handy einschalten.</p>
          </div>
          <Link href="/dashboard/assistant#benachrichtigungen" className={buttonStyles({ size: "sm", className: "shrink-0" })}>
            Einschalten
          </Link>
        </Card>
      )}

      <section aria-label="Kennzahlen" className="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-5">
        {tiles.map(({ label, value, icon: Icon, href }) => (
          <Link key={label} href={href} className="group rounded-2xl border border-border bg-card p-4 transition-colors hover:border-accent/50 sm:p-5">
            <div className="flex items-start justify-between gap-2 text-muted-foreground">
              <span className="text-sm leading-snug">{label}</span>
              <Icon className="size-4 shrink-0" aria-hidden />
            </div>
            <p className="mt-3 text-3xl font-semibold tabular-nums">{value}</p>
          </Link>
        ))}
      </section>

      <section aria-labelledby="attention-title">
        <h2 id="attention-title" className="mb-3 text-lg font-semibold">
          Anfragen, die Ihre Aufmerksamkeit brauchen
        </h2>
        {attention.length === 0 ? (
          <Card className="flex items-center gap-3 px-5 py-6 text-sm text-muted-foreground">
            <PartyPopper className="size-5 text-success" aria-hidden /> Alles erledigt – im Moment gibt es nichts, das Ihre Aufmerksamkeit braucht.
          </Card>
        ) : (
          <ul className="divide-y divide-border overflow-hidden rounded-2xl border border-border bg-card">
            {attention.map((item) => (
              <li key={item.id}>
                <Link href={item.href} className="flex items-center gap-3 px-5 py-4 text-sm hover:bg-background/70">
                  <span className={cn("size-2 shrink-0 rounded-full", dot[item.tone])} aria-hidden />
                  <span className="flex-1 font-medium">{item.text}</span>
                  <ArrowRight className="size-4 text-muted-foreground" aria-hidden />
                </Link>
              </li>
            ))}
          </ul>
        )}
      </section>

      <section>
          <div className="mb-3 flex items-center justify-between">
            <h2 className="text-lg font-semibold">Aktuelle Vorgänge</h2>
            <Link href="/dashboard/intake" className="text-sm font-medium text-accent hover:underline">
              Alle Anfragen
            </Link>
          </div>
          <CaseTable cases={active} meta={meta} />
      </section>

      <div>
          <Card>
            <CardHeader title="KI-Aktivitäten" description="Was FallFlow zuletzt automatisch erledigt hat" />
            <ol className="space-y-3 px-5 py-4">
              {events.length === 0 && <li className="text-sm text-muted-foreground">Noch keine Aktivitäten.</li>}
              {events.slice(0, 8).map((e) => (
                <li key={e.id} className="flex gap-3">
                  <span className="mt-1.5 size-2 shrink-0 rounded-full bg-accent" aria-hidden />
                  <div className="min-w-0">
                    <p className="text-sm">{e.text}</p>
                    <p className="truncate text-xs text-muted-foreground">
                      <Link href={`/dashboard/cases/${e.caseId}`} className="hover:underline">
                        {nameOf.get(e.caseId) ?? "Fall"}
                      </Link>{" "}
                      · {timeAgo(e.createdAt)}
                    </p>
                  </div>
                </li>
              ))}
            </ol>
          </Card>

      </div>
    </div>
  );
}
