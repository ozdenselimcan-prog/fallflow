import type { Metadata } from "next";
import Link from "next/link";
import { ArrowRight, ListChecks, MessageSquareMore } from "lucide-react";
import { StatusBadge } from "@/components/dashboard/badges";
import { CaseTable } from "@/components/dashboard/case-table";
import { LiveRefresh } from "@/components/dashboard/live-refresh";
import { Card, PageHeader } from "@/components/ui/card";
import { requireSession } from "@/lib/auth/session";
import { attentionOf } from "@/lib/cases/attention";
import { STATUS_LABELS } from "@/lib/cases/fields";
import { getStore } from "@/lib/data";
import { CASE_STATUSES, type CaseRecord, type CaseStatus } from "@/lib/data/types";
import { buildCaseMeta } from "@/lib/intake/meta";
import { timeAgo } from "@/lib/utils";

export const metadata: Metadata = { title: "Anfragen" };

const nameOf = (c: CaseRecord) => (c.customerName && c.customerName !== "Unbekannt" ? c.customerName : (c.fields.email ?? c.customerName));

function Row({ c, note, tone }: { c: CaseRecord; note: string; tone?: "warning" | "success" }) {
  return (
    <li>
      <Link href={`/dashboard/cases/${c.id}`} className="flex items-center gap-3 px-5 py-4 hover:bg-background/70">
        <div className="min-w-0 flex-1">
          <p className="flex flex-wrap items-center gap-x-2 font-medium">
            {nameOf(c)}
            <span className="text-sm font-normal text-muted-foreground">{c.service || ""}</span>
          </p>
          <p className={tone === "warning" ? "mt-0.5 text-sm text-warning" : tone === "success" ? "mt-0.5 text-sm text-success" : "mt-0.5 text-sm text-muted-foreground"}>{note}</p>
        </div>
        <span className="hidden shrink-0 text-xs text-muted-foreground sm:block" suppressHydrationWarning>
          {timeAgo(c.updatedAt)}
        </span>
        <ArrowRight className="size-4 shrink-0 text-muted-foreground" aria-hidden />
      </Link>
    </li>
  );
}

function Group({ title, hint, empty, children, count }: { title: string; hint: string; empty: string; children: React.ReactNode; count: number }) {
  return (
    <section>
      <h2 className="text-lg font-semibold">
        {title} <span className="text-muted-foreground tabular-nums">({count})</span>
      </h2>
      <p className="mb-3 text-sm text-muted-foreground">{hint}</p>
      {count === 0 ? (
        <Card className="px-5 py-5 text-sm text-muted-foreground">{empty}</Card>
      ) : (
        <ul className="divide-y divide-border overflow-hidden rounded-2xl border border-border bg-card">{children}</ul>
      )}
    </section>
  );
}

/**
 * Anfragen: EINE Liste statt Anfragen/Posteingang/Fälle. Oben, was der Betrieb tun muss; darunter, worum sich FallFlow
 * gerade kümmert; Erledigtes zugeklappt. Mit ?status=… gefiltert (Links aus dem Dashboard).
 */
export default async function IntakePage({ searchParams }: PageProps<"/dashboard/intake">) {
  const raw = await searchParams;
  const statusParam = typeof raw.status === "string" ? raw.status : "";
  const status = (CASE_STATUSES as readonly string[]).includes(statusParam) ? (statusParam as CaseStatus) : null;

  const session = await requireSession();
  const store = await getStore(session);
  const [cases, documents, questions, company, templateDocs, templates, serviceMessages, appointments] = await Promise.all([
    store.listCases({ sort: "newest" }),
    store.listDocuments(),
    store.listQuestions(),
    store.getCompany(),
    store.listTemplateDocuments(),
    store.listDocumentTemplates(),
    store.listServiceMessages(),
    store.listAppointments(),
  ]);
  const meta = buildCaseMeta(cases, questions, documents, { energyCertificate: company.foerderEnergyCertificate, floorplan: company.foerderFloorplan, profiled: Boolean(company.businessProfile?.industry) }, templateDocs, templates, serviceMessages);
  const byActivity = (list: CaseRecord[]) => [...list].sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
  const now = new Date().toISOString();
  const proposedFor = new Set(appointments.filter((a) => a.status === "proposed" && a.startsAt >= now).map((a) => a.caseId));

  const todo = byActivity(cases.filter((c) => c.status === "NEEDS_REPLY" || c.status === "READY_FOR_REVIEW" || c.status === "COMPLETE" || proposedFor.has(c.id)));
  const running = byActivity(cases.filter((c) => ["NEW", "QUALIFYING", "WAITING_FOR_CUSTOMER"].includes(c.status) && !proposedFor.has(c.id)));
  const done = byActivity(cases.filter((c) => c.status === "CONVERTED"));

  const todoNote = (c: CaseRecord) => {
    if (c.status === "NEEDS_REPLY") {
      const raw = attentionOf(c.fields);
      const question = /^Frage des Kunden:\s*/.test(raw);
      const why = raw.replace(/^Frage des Kunden:\s*/, "");
      return why ? `Ihre Antwort nötig – ${question ? `„${why}?“` : why}` : "Ihre Antwort nötig – der Kunde möchte von Ihnen persönlich hören.";
    }
    if (proposedFor.has(c.id)) return "Terminvorschlag wartet auf Ihre Bestätigung.";
    return "Alle Angaben da – bitte prüfen und übernehmen.";
  };
  const runningNote = (c: CaseRecord) => {
    const missing = meta[c.id]?.missing ?? [];
    if (c.status === "NEW") return "Gerade eingegangen – FallFlow wertet die Anfrage aus.";
    return missing.length ? `Fehlt noch: ${missing.join(", ")}` : "FallFlow fragt beim Kunden nach.";
  };

  return (
    <>
      <LiveRefresh active={running.some((c) => c.status === "NEW" || c.status === "QUALIFYING")} everyMs={15000} />
      <PageHeader title="Anfragen" description="Alle Kundenanfragen an einem Ort – oben steht, was Sie tun müssen." />

      {status ? (
        <section className="space-y-3">
          <div className="flex items-center justify-between">
            <h2 className="text-lg font-semibold">{STATUS_LABELS[status]}</h2>
            <Link href="/dashboard/intake" className="text-sm font-medium text-accent hover:underline">
              Alle Anfragen zeigen
            </Link>
          </div>
          <CaseTable cases={byActivity(cases.filter((c) => c.status === status))} meta={meta} emptyDescription="Keine Anfragen in dieser Ansicht." />
        </section>
      ) : cases.length === 0 ? (
        <Card className="px-5 py-8 text-center">
          <p className="font-semibold">Noch keine Anfragen.</p>
          <p className="mx-auto mt-1 max-w-md text-sm text-muted-foreground">Sobald ein Kunde Ihnen schreibt, erscheint die Anfrage hier – mit allem, was FallFlow schon herausgefunden hat.</p>
        </Card>
      ) : (
        <div className="space-y-8">
          <Group title="Für Sie zu tun" hint="Hier sind Sie gefragt." empty="Gerade nichts – FallFlow kümmert sich um alles Weitere." count={todo.length}>
            {todo.map((c) => (
              <Row key={c.id} c={c} note={todoNote(c)} tone={c.status === "NEEDS_REPLY" ? "warning" : "success"} />
            ))}
          </Group>

          <Group title="FallFlow kümmert sich" hint="Hier müssen Sie nichts tun – FallFlow fragt nach und erinnert den Kunden." empty="Gerade läuft nichts." count={running.length}>
            {running.map((c) => (
              <Row key={c.id} c={c} note={runningNote(c)} />
            ))}
          </Group>

          {done.length > 0 && (
            <details className="rounded-2xl border border-border bg-card">
              <summary className="cursor-pointer px-5 py-3 font-semibold">
                Erledigt <span className="font-normal text-muted-foreground">({done.length})</span>
              </summary>
              <ul className="divide-y divide-border border-t border-border">
                {done.map((c) => (
                  <li key={c.id} className="flex items-center justify-between gap-3 px-5 py-3 text-sm">
                    <Link href={`/dashboard/cases/${c.id}`} className="font-medium hover:underline">
                      {nameOf(c)}
                    </Link>
                    <StatusBadge status={c.status} />
                  </li>
                ))}
              </ul>
            </details>
          )}

          <div className="flex flex-wrap gap-x-6 gap-y-2 text-sm">
            <Link href="/dashboard/cases" className="inline-flex items-center gap-1.5 font-medium text-muted-foreground hover:text-foreground">
              <ListChecks className="size-4" /> Liste mit Suche & Filtern
            </Link>
            <Link href="/dashboard/inbox" className="inline-flex items-center gap-1.5 font-medium text-muted-foreground hover:text-foreground">
              <MessageSquareMore className="size-4" /> Alle Nachrichten
            </Link>
          </div>
        </div>
      )}
    </>
  );
}
