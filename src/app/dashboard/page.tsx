import type { Metadata } from "next";
import Link from "next/link";
import { ArrowRight, PartyPopper, Siren } from "lucide-react";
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
import { attentionOf } from "@/lib/cases/attention";
import { buildAttention } from "@/lib/intake/attention";
import { friendlyEvent } from "@/lib/intake/event-text";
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
  // Postfach: nicht verbunden (Hinweis mit Video), gestört (rote Karte) oder läuft (grüner Punkt mit „zuletzt geprüft“).
  const mailbox = session.demo ? null : ((await listConnections(session.companyId).catch(() => [])).find((c) => c.provider === "gmail" || c.provider === "microsoft") ?? null);
  const mailboxConnected = session.demo || mailbox?.status === "connected";
  const mailboxBroken = !session.demo && mailbox?.status === "error";

  // Kein Gerät für Benachrichtigungen angemeldet (oder die Anmeldung war veraltet und wurde entfernt): Hinweis zeigen.
  const pushMissing = !session.demo && pushConfigured() && !pushSubscriptionsOf(company.businessProfile).some((s) => s.userId === session.userId);

  // Wer auf eine persönliche Antwort wartet – mit seiner Frage, direkt zum Antworten (nicht nur „1 Kunde wartet“).
  const waiting = cases
    .filter((c) => c.status === "NEEDS_REPLY")
    .sort((a, b) => Number(/notfall/i.test(attentionOf(b.fields))) - Number(/notfall/i.test(attentionOf(a.fields))) || b.updatedAt.localeCompare(a.updatedAt))
    .slice(0, 5);
  const running = cases.filter((c) => c.status !== "CONVERTED").length;
  // Technische Protokoll-Einträge (Status-Wechsel, Benachrichtigungen) nicht zeigen – nur, was für den Betrieb interessant ist.
  const readable = events.filter((e) => !/^(Status:|Benachrichtigung an das Büro|Notfall-Mail an das Büro|KI hat erkannt|KI fragt nach|Fall automatisch vorbereitet)/.test(e.text));

  // Die wartenden Kunden stehen oben einzeln – hier nur die übrigen Aufgaben.
  const attention = buildAttention({ cases, documents, appointments }).filter((a) => a.id !== "reply");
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
        {mailbox?.status === "connected" ? (
          <p className="mt-1 flex items-center gap-2 text-sm text-muted-foreground">
            <span className="relative flex size-2.5" aria-hidden>
              <span className="absolute inline-flex size-full animate-ping rounded-full bg-success opacity-60" />
              <span className="relative inline-flex size-2.5 rounded-full bg-success" />
            </span>
            <span>
              FallFlow läuft{mailbox.lastSyncedAt ? <> · Postfach zuletzt geprüft <span suppressHydrationWarning>{timeAgo(mailbox.lastSyncedAt)}</span></> : null}
            </span>
          </p>
        ) : (
          <p className="mt-1 text-sm text-muted-foreground">Hier sehen Sie, was neu ist und was Sie tun müssen.</p>
        )}
      </div>

      {mailboxBroken && (
        <Card className="flex flex-col gap-4 border-danger/40 bg-danger-soft/40 p-5 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <p className="font-semibold text-danger">FallFlow kann Ihr Postfach gerade nicht abrufen</p>
            <p className="mt-1 text-sm">
              Neue Anfragen werden so lange nicht beantwortet. {mailbox?.lastError ? `Grund: ${mailbox.lastError}` : ""} Meist wurde das Passwort bzw. App-Passwort geändert.
            </p>
          </div>
          <Link href="/dashboard/settings/connections" className={buttonStyles({ size: "sm", className: "shrink-0" })}>
            Neu verbinden
          </Link>
        </Card>
      )}

      {!mailboxConnected && !mailboxBroken && (
        <Card className="flex flex-col gap-4 p-5 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <p className="font-semibold">Fast geschafft: Verbinden Sie Ihr E-Mail-Postfach</p>
            <p className="mt-1 text-sm text-muted-foreground">Erst dann übernimmt FallFlow Ihre Kundenanfragen automatisch. Im Video sehen Sie in knapp 2 Minuten, wie die Einrichtung funktioniert.</p>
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
          <section aria-labelledby="attention-title">
            <h2 id="attention-title" className="mb-3 text-lg font-semibold">
              Für Sie zu tun
            </h2>
            {waiting.length > 0 && (
              <ul className="mb-3 space-y-3">
                {waiting.map((c) => {
                  const reason = attentionOf(c.fields);
                  const emergency = /notfall/i.test(reason);
                  const question = reason.replace(/^Frage des Kunden(?: per WhatsApp)?: /, "").replace(/^Notfall: /, "");
                  const asks = /^Frage des Kunden/.test(reason) && !emergency;
                  return (
                    <li key={c.id}>
                      <Card className={cn("p-4 sm:p-5", emergency && "border-danger/50 bg-danger-soft/40")}>
                        <p className="flex items-center gap-2 font-semibold">
                          {emergency && <Siren className="size-4 shrink-0 text-danger" aria-hidden />}
                          {nameOf.get(c.id)}
                          {c.service && c.service !== "Sonstiges" && <span className="font-normal text-muted-foreground">· {c.service}</span>}
                        </p>
                        <p className="mt-1 text-sm">
                          {emergency ? `Notfall: ${question}` : asks ? `Fragt: „${question.replace(/[.?!]*$/, "")}?“` : question || "Möchte persönlich von Ihnen hören."}
                        </p>
                        <div className="mt-3 flex flex-wrap items-center gap-3">
                          <Link href={`/dashboard/cases/${c.id}#antworten`} className={buttonStyles({ size: "sm" })}>
                            Antworten
                          </Link>
                          {c.fields.phone && (
                            <a href={`tel:${c.fields.phone.replace(/[^\d+]/g, "")}`} className="text-sm font-medium text-accent hover:underline">
                              Anrufen: {c.fields.phone}
                            </a>
                          )}
                        </div>
                      </Card>
                    </li>
                  );
                })}
              </ul>
            )}
            {attention.length === 0 && waiting.length === 0 ? (
              <Card className="flex items-center gap-3 px-5 py-6 text-sm text-muted-foreground">
                <PartyPopper className="size-5 text-success" aria-hidden /> Alles erledigt – im Moment müssen Sie nichts tun.
              </Card>
            ) : attention.length === 0 ? null : (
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
              <div>
                <h2 className="text-lg font-semibold">Aktuelle Anfragen</h2>
                <p className="text-sm text-muted-foreground">
                  {running} {running === 1 ? "Anfrage läuft" : "Anfragen laufen"} ·{" "}
                  <Link href="/dashboard/calendar" className="hover:underline">
                    {stats.appointmentsToday} {stats.appointmentsToday === 1 ? "Termin" : "Termine"} heute
                  </Link>
                </p>
              </div>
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
                      <p className="text-sm">{friendlyEvent(e.text)}</p>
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
