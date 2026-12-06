import type { Metadata } from "next";
import Link from "next/link";
import { ArrowRight, CalendarCheck, CheckCircle2, Hourglass, Inbox, PartyPopper } from "lucide-react";
import { CaseTable } from "@/components/dashboard/case-table";
import { PushHint } from "@/components/dashboard/push-hint";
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
    { label: "Ihre Antwort nötig", value: cases.filter((c) => c.status === "NEEDS_REPLY").length, icon: Inbox, href: "/dashboard/intake?status=NEEDS_REPLY" },
    { label: "Bereit zur Prüfung", value: cases.filter((c) => c.status === "READY_FOR_REVIEW" || c.status === "COMPLETE").length, icon: CheckCircle2, href: "/dashboard/intake" },
    { label: "FallFlow fragt nach", value: cases.filter((c) => ["NEW", "QUALIFYING", "WAITING_FOR_CUSTOMER"].includes(c.status)).length, icon: Hourglass, href: "/dashboard/intake" },
    { label: "Termine heute", value: stats.appointmentsToday, icon: CalendarCheck, href: "/dashboard/calendar" },
  ];
  // Technische Protokoll-Einträge (Status-Wechsel, Benachrichtigungen) nicht zeigen – nur, was für den Betrieb interessant ist.
  const readable = events.filter((e) => !/^(Status:|Benachrichtigung an das Büro|KI hat erkannt|Fall automatisch vorbereitet)/.test(e.text));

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
        <p className="mt-1 text-sm text-muted-foreground">Hier sehen Sie, was neu ist und was Sie tun müssen.</p>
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

      {mailboxConnected && pushMissing && <PushHint />}

      {cases.length === 0 ? (
        <Card className="p-6">
          <p className="text-lg font-semibold">Willkommen bei FallFlow!</p>
          <p className="mt-2 max-w-2xl text-sm text-muted-foreground">
            {mailboxConnected
              ? "Ihr Postfach ist verbunden. Probieren Sie es aus: Schreiben Sie von einer anderen E-Mail-Adresse (z. B. Ihrer privaten) eine Test-Anfrage an Ihr Postfach – nach 2–3 Minuten sehen Sie hier, was FallFlow daraus macht."
              : "Sobald Ihr Postfach verbunden ist, erscheinen hier neue Anfragen – mit allem, was FallFlow schon herausgefunden hat."}
          </p>
          <p className="mt-3 text-sm text-muted-foreground">
            Fragen? Rufen Sie an: <a href="tel:+4917621546311" className="font-medium text-foreground underline underline-offset-2">+49 176 21546311</a>
          </p>
        </Card>
      ) : (
        <>
          <section aria-label="Überblick" className="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4">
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
              Für Sie zu tun
            </h2>
            {attention.length === 0 ? (
              <Card className="flex items-center gap-3 px-5 py-6 text-sm text-muted-foreground">
                <PartyPopper className="size-5 text-success" aria-hidden /> Alles erledigt – im Moment müssen Sie nichts tun.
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
              <h2 className="text-lg font-semibold">Aktuelle Anfragen</h2>
              <Link href="/dashboard/intake" className="text-sm font-medium text-accent hover:underline">
                Alle Anfragen
              </Link>
            </div>
            <CaseTable cases={active} meta={meta} />
          </section>

          {readable.length > 0 && (
            <Card>
              <CardHeader title="Zuletzt passiert" description="Was FallFlow für Sie erledigt hat" />
              <ol className="space-y-3 px-5 py-4">
                {readable.slice(0, 6).map((e) => (
                  <li key={e.id} className="flex gap-3">
                    <span className="mt-1.5 size-2 shrink-0 rounded-full bg-accent" aria-hidden />
                    <div className="min-w-0">
                      <p className="text-sm">{e.text}</p>
                      <p className="truncate text-xs text-muted-foreground">
                        <Link href={`/dashboard/cases/${e.caseId}`} className="hover:underline">
                          {nameOf.get(e.caseId) ?? "Anfrage"}
                        </Link>{" "}
                        · {timeAgo(e.createdAt)}
                      </p>
                    </div>
                  </li>
                ))}
              </ol>
            </Card>
          )}
        </>
      )}
    </div>
  );
}
