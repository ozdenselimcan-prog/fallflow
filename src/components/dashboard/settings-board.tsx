"use client";
import { FEATURES } from "@/lib/config/features";

import { Check, Copy, Download, FileText, Pencil } from "lucide-react";
import Link from "next/link";
import { useState } from "react";
import { pilotPriceFor, PILOT_OFFER, type Plan } from "@/lib/config/pricing";
import { ConnectionsPanel } from "@/components/dashboard/connections-panel";
import { CompanyForm, ProfileForm } from "@/components/dashboard/settings-forms";
import { CalendarCard } from "@/components/dashboard/calendar-card";
import { WhatsAppCard } from "@/components/dashboard/whatsapp-card";
import { Button, buttonStyles } from "@/components/ui/button";
import { Badge, Card, CardHeader } from "@/components/ui/card";
import { Dialog } from "@/components/ui/dialog";
import { Notice } from "@/components/ui/states";
import { apiFetch } from "@/lib/use-api";
import { cn, formatDate } from "@/lib/utils";
import type { SettingsData } from "@/lib/dashboard/settings-data";

/** Empfehlungsprogramm: eigener Link zum Kopieren und Stand der Empfehlungen (siehe lib/billing/referrals.ts). */
function ReferralCard({ referral: initial, canEdit }: { referral: NonNullable<SettingsData["billing"]["referral"]>; canEdit: boolean }) {
  const [referral, setReferral] = useState(initial);
  const [copied, setCopied] = useState(false);
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState(initial.code);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const prefix = referral.link.slice(0, referral.link.length - referral.code.length);

  async function copy() {
    try {
      await navigator.clipboard.writeText(referral.link);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      setCopied(false);
    }
  }
  async function save() {
    setSaving(true);
    setError(null);
    try {
      const res = await apiFetch<{ referral: typeof referral }>("PUT", "/api/referral", { code: draft });
      setReferral(res.referral);
      setDraft(res.referral.code);
      setEditing(false);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Der Link konnte nicht geändert werden.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <Card>
      <CardHeader title="Kollegen empfehlen – 1 Monat gratis" description="Empfehlen Sie FallFlow anderen Betrieben. Ihr Kollege testet 14 statt 7 Tage kostenlos. Sobald er danach Kunde wird, schreiben wir Ihnen einen Monatsbeitrag gut – für jeden geworbenen Kollegen." />
      <div className="space-y-3 p-5">
        {editing ? (
          <div className="space-y-2">
            <div className="flex flex-col gap-2 sm:flex-row">
              <div className="flex h-10 min-w-0 flex-1 items-center rounded-lg border border-border bg-card text-sm focus-within:border-accent">
                <span className="hidden shrink-0 pl-3 text-muted-foreground sm:inline">{prefix}</span>
                <input
                  autoFocus
                  value={draft}
                  onChange={(e) => setDraft(e.target.value)}
                  onKeyDown={(e) => e.key === "Enter" && save()}
                  aria-label="Name Ihres Empfehlungslinks"
                  placeholder="z. B. energie-mueller"
                  className="h-full min-w-0 flex-1 bg-transparent px-3 outline-none sm:pl-0"
                />
              </div>
              <Button onClick={save} loading={saving}>
                Speichern
              </Button>
              <Button variant="ghost" disabled={saving} onClick={() => { setEditing(false); setDraft(referral.code); setError(null); }}>
                Abbrechen
              </Button>
            </div>
            <p className="text-xs text-muted-foreground">
              3–30 Zeichen: Buchstaben, Ziffern und Bindestriche (z. B. Ihr Büroname). Achtung: Ihr bisheriger Link funktioniert danach nicht mehr – bereits geworbene Kollegen bleiben Ihnen zugeordnet.
            </p>
            {error && <Notice tone="error">{error}</Notice>}
          </div>
        ) : (
          <div className="flex flex-col gap-2 sm:flex-row">
            <input readOnly value={referral.link} onFocus={(e) => e.currentTarget.select()} aria-label="Ihr Empfehlungslink" className="h-10 min-w-0 flex-1 rounded-lg border border-border bg-muted/40 px-3 text-sm" />
            <Button variant="secondary" onClick={copy}>
              {copied ? <Check className="size-4" /> : <Copy className="size-4" />} {copied ? "Kopiert" : "Link kopieren"}
            </Button>
            {canEdit && (
              <Button variant="ghost" onClick={() => setEditing(true)}>
                <Pencil className="size-4" /> Namen ändern
              </Button>
            )}
          </div>
        )}
        <p className="text-sm text-muted-foreground">
          {referral.signedUp === 0
            ? "Noch niemand hat sich über Ihren Link angemeldet."
            : `${referral.signedUp} ${referral.signedUp === 1 ? "Kollege hat" : "Kollegen haben"} sich angemeldet, davon ${referral.rewarded} bereits Kunde – ${referral.rewarded} ${referral.rewarded === 1 ? "Monat" : "Monate"} gutgeschrieben.`}
        </p>
        <p className="text-xs text-muted-foreground">Die Gutschrift wird automatisch mit Ihrer nächsten Rechnung verrechnet.</p>
      </div>
    </Card>
  );
}

// Der KI-Assistent hat eine eigene, vollwertige Seite mit Live-Vorschau (siehe /dashboard/assistant,
// in der Sidebar verlinkt) – kein eigener Reiter hier, um die Einstellung nicht doppelt zu pflegen.
export type SettingsTab = "profile" | "company" | "connections" | "billing";

const TABS: { id: SettingsTab; label: string }[] = [
  { id: "profile", label: "Profil" },
  { id: "company", label: "Unternehmen" },
  { id: "connections", label: "Verbindungen" },
  { id: "billing", label: "Abrechnung" },
];

const SUB_STATUS_LABELS = { trialing: "Testphase", active: "Aktiv", past_due: "Zahlung offen", canceled: "Gekündigt" } as const;

interface Props {
  data: SettingsData;
  initialTab: SettingsTab;
  integrationNotice?: boolean;
}

/**
 * Alle Einstellungs-Reiter (Profil, Unternehmen, Verbindungen, Assistent, Abrechnung) sind hier bereits
 * mit Daten geladen; der Wechsel zwischen ihnen ist ein reiner Zustandswechsel im Browser, ohne dass für
 * jeden Klick eine neue Serveranfrage nötig ist.
 */
export function SettingsBoard({ data, initialTab, integrationNotice }: Props) {
  const [tab, setTab] = useState<SettingsTab>(initialTab);
  const [billingBusy, setBillingBusy] = useState(false);
  const [billingError, setBillingError] = useState<string | null>(null);
  const { plan, upgrades, subscription, canManage: canManageBilling, stripeReady } = data.billing;
  const hasStripeCustomer = Boolean(subscription.stripeCustomerId);

  const [cancelAtPeriodEnd, setCancelAtPeriodEnd] = useState(subscription.cancelAtPeriodEnd);
  const [cancelDialogOpen, setCancelDialogOpen] = useState(false);

  async function goToStripe(path: "/api/billing/checkout" | "/api/billing/portal", body?: { plan: Plan["id"] }) {
    setBillingError(null);
    setBillingBusy(true);
    try {
      const res = await fetch(path, { method: "POST", headers: { "Content-Type": "application/json" }, body: body ? JSON.stringify(body) : undefined });
      const json = (await res.json()) as { url?: string; error?: string };
      if (!res.ok || !json.url) throw new Error(json.error ?? "Aktion fehlgeschlagen");
      window.location.href = json.url;
    } catch (err) {
      setBillingError(err instanceof Error ? err.message : "Aktion fehlgeschlagen");
      setBillingBusy(false);
    }
  }

  async function setCancellation(cancel: boolean) {
    setBillingError(null);
    setBillingBusy(true);
    try {
      const res = await fetch(cancel ? "/api/billing/cancel" : "/api/billing/resume", { method: "POST" });
      const json = (await res.json()) as { ok?: boolean; error?: string };
      if (!res.ok || !json.ok) throw new Error(json.error ?? "Aktion fehlgeschlagen");
      setCancelAtPeriodEnd(cancel);
    } catch (err) {
      setBillingError(err instanceof Error ? err.message : "Aktion fehlgeschlagen");
    } finally {
      setBillingBusy(false);
    }
  }

  return (
    <div>
      <nav aria-label="Einstellungen" className="mb-6 grid grid-cols-4 border-b border-border sm:flex sm:gap-1">
        {TABS.map((t) => (
          <button
            key={t.id}
            type="button"
            onClick={() => setTab(t.id)}
            aria-current={tab === t.id ? "page" : undefined}
            className={cn("truncate border-b-2 px-1 py-2.5 text-xs font-medium sm:px-4 sm:text-sm", tab === t.id ? "border-accent text-accent" : "border-transparent text-muted-foreground hover:text-foreground")}
          >
            {t.label}
          </button>
        ))}
      </nav>

      <div className={cn(tab === "connections" ? "max-w-none" : "max-w-3xl")}>
        {tab === "profile" && <ProfileForm {...data.profile} />}

        {tab === "company" && (
          <div className="space-y-4">
            <CompanyForm initial={data.company} canEdit={data.connections.canManage} />
            <Card className="flex flex-wrap items-center justify-between gap-3 p-5">
              <div>
                <h2 className="font-semibold">PDF-Vorlagen & Nachrichtentexte</h2>
                <p className="text-sm text-muted-foreground">Werden jetzt beim KI-Assistenten gepflegt, zusammen mit den Fragen.</p>
              </div>
              <Link href="/dashboard/assistant/templates" className={buttonStyles({ variant: "secondary" })}>
                <FileText className="size-4" /> Vorlagen & Nachrichten
              </Link>
            </Card>
          </div>
        )}

        {tab === "connections" && (
          <>
            {integrationNotice && (
              <div className="mb-4">
                <Notice>Die Anmeldung wurde empfangen, aber der Vorgang konnte nicht abgeschlossen werden. Bitte erneut versuchen.</Notice>
              </div>
            )}
            <p className="mb-4 max-w-2xl text-sm text-muted-foreground">
              Verbinden Sie hier Ihr E-Mail-Postfach – ab dann beantwortet FallFlow neue Anfragen automatisch. Ihre Zugangsdaten werden verschlüsselt und nur für Ihren Betrieb gespeichert.
            </p>
            <ConnectionsPanel {...data.connections} />
            {FEATURES.whatsapp && <WhatsAppCard canEdit={data.connections.canManage} />}
            {data.connections.gmail?.provider === "microsoft" ? (
              <CalendarCard canEdit={data.connections.canManage} />
            ) : (
              <details className="rounded-2xl border border-border bg-card">
                <summary className="cursor-pointer px-5 py-3 text-sm font-medium">Weitere Verbindungen (Outlook-Kalender)</summary>
                <div className="border-t border-border p-2">
                  <CalendarCard canEdit={data.connections.canManage} />
                </div>
              </details>
            )}
          </>
        )}

        {tab === "billing" && (
          <div className="space-y-4">
            <Card>
              <CardHeader title="Aktueller Plan" action={<Badge tone="accent">{SUB_STATUS_LABELS[subscription.status]}</Badge>} />
              <div className="space-y-4 p-5">
                <p className="flex flex-wrap items-baseline gap-x-2">
                  <span className="text-2xl font-semibold">{plan.name}</span>
                  {pilotPriceFor(plan.id) !== null ? (
                    <>
                      <span className="font-semibold">{pilotPriceFor(plan.id)} €/Monat</span>
                      <s className="text-muted-foreground">{plan.priceEur} €</s>
                    </>
                  ) : (
                    <span className="text-muted-foreground">{plan.priceEur} €/Monat</span>
                  )}
                </p>
                {pilotPriceFor(plan.id) !== null && <p className="-mt-2 text-sm text-muted-foreground">Einführungspreis – dauerhaft für die ersten {PILOT_OFFER.slots} Betriebe.</p>}
                {!hasStripeCustomer && canManageBilling && (
                  <div className="rounded-xl border border-border bg-muted/50 p-4">
                    <p className="text-sm font-medium">
                      {subscription.currentPeriodEnd ? `Ihre kostenlose Testphase läuft bis ${formatDate(subscription.currentPeriodEnd)}.` : "Sie testen FallFlow gerade kostenlos."}
                    </p>
                    <p className="mt-1 text-sm text-muted-foreground">Danach pausiert FallFlow, bis Sie weitermachen. Abgebucht wird erst nach Ende der Testphase.</p>
                    <Link href="/dashboard/payment" className={buttonStyles({ className: "mt-3" })}>
                      Weiter mit FallFlow – {pilotPriceFor(plan.id) ?? plan.priceEur} €/Monat
                    </Link>
                  </div>
                )}
                <ul className="space-y-1.5 text-sm">
                  {plan.features.map((f) => (
                    <li key={f} className="flex items-center gap-2">
                      <Check className="size-4 text-accent" /> {f}
                    </li>
                  ))}
                </ul>
                {hasStripeCustomer && subscription.currentPeriodEnd && <p className="text-sm text-muted-foreground">Bezahlt bis {formatDate(subscription.currentPeriodEnd)}</p>}
                {cancelAtPeriodEnd && (
                  <Notice tone="info">
                    Gekündigt{subscription.currentPeriodEnd ? ` zum ${formatDate(subscription.currentPeriodEnd)}` : ""}. Bis dahin stehen alle Funktionen weiterhin zur Verfügung. 30 Tage nach Vertragsende werden alle Daten gelöscht – laden Sie sie vorher unten herunter.
                  </Notice>
                )}
                {subscription.status === "canceled" && (
                  <Notice tone="error">
                    Ihr Abo ist beendet. E-Mails werden nicht mehr abgerufen oder beantwortet.
                    {subscription.canceledAt ? ` Alle Daten werden am ${formatDate(new Date(Date.parse(subscription.canceledAt) + 30 * 86_400_000).toISOString())} endgültig gelöscht.` : ""} Sie können sie bis dahin unten herunterladen oder wieder ein Abo abschließen.
                  </Notice>
                )}
                {billingError && <p className="text-sm text-destructive">{billingError}</p>}
                {upgrades.length > 0 && canManageBilling && (
                  <div className="space-y-2">
                    <Button
                      variant="ghost"
                      size="sm"
                      className="border border-border bg-card"
                      disabled={!stripeReady || billingBusy}
                      title={stripeReady ? undefined : "Stripe ist noch nicht konfiguriert"}
                      onClick={() => goToStripe("/api/billing/checkout", { plan: upgrades[0].id })}
                    >
                      Mehr Anfragen nötig? Auf {upgrades[0].name} wechseln
                    </Button>
                    {!stripeReady && <p className="text-xs text-muted-foreground">Die Zahlungsabwicklung (Stripe) ist vorbereitet, aber noch nicht aktiviert: STRIPE_SECRET_KEY und STRIPE_WEBHOOK_SECRET fehlen.</p>}
                  </div>
                )}
                {canManageBilling && hasStripeCustomer && (
                  <div>
                    {cancelAtPeriodEnd ? (
                      <Button variant="secondary" disabled={billingBusy} onClick={() => setCancellation(false)}>
                        Kündigung zurücknehmen
                      </Button>
                    ) : (
                      <Button variant="ghost" disabled={billingBusy} onClick={() => setCancelDialogOpen(true)}>
                        Vertrag kündigen
                      </Button>
                    )}
                  </div>
                )}
              </div>
            </Card>
            {data.billing.referral && <ReferralCard referral={data.billing.referral} canEdit={data.connections.canManage} />}
            {data.connections.canManage && (
              <Card>
                <CardHeader title="Ihre Daten" description="Alle Anfragen mit Angaben, Nachrichten und Dokumenten, alle Termine und Ihre Vorlagen als ZIP-Datei – z. B. zur Sicherung oder vor einer Kündigung." />
                <div className="p-5">
                  <a href="/api/export" download className={buttonStyles({ variant: "secondary" })}>
                    <Download className="size-4" /> Alle Daten exportieren
                  </a>
                </div>
              </Card>
            )}
            <Card>
              <CardHeader title="Rechnungen" />
              <div className="space-y-3 p-5">
                {stripeReady && hasStripeCustomer && canManageBilling ? (
                  <Button variant="secondary" disabled={billingBusy} onClick={() => goToStripe("/api/billing/portal")}>
                    Zahlungsmethode & Rechnungen im Kundenportal öffnen
                  </Button>
                ) : (
                  <p className="text-sm text-muted-foreground">Noch keine Rechnungen. Sobald ein Plan über Stripe gebucht wurde, erscheinen Zahlungsmethode und Rechnungen hier.</p>
                )}
              </div>
            </Card>

            <Dialog open={cancelDialogOpen} onClose={() => setCancelDialogOpen(false)} title="Vertrag kündigen?">
              <p className="text-sm text-muted-foreground">
                Ihr {plan.name}-Plan wird zum Ende der aktuellen Abrechnungsperiode{subscription.currentPeriodEnd ? ` (${formatDate(subscription.currentPeriodEnd)})` : ""} gekündigt. Bis dahin
                können Sie FallFlow weiterhin uneingeschränkt nutzen. Die Kündigung lässt sich bis dahin jederzeit zurücknehmen. 30 Tage nach Vertragsende werden alle Daten gelöscht; unter „Ihre Daten“ können Sie vorher alles herunterladen.
              </p>
              <div className="mt-5 flex justify-end gap-2">
                <Button variant="ghost" onClick={() => setCancelDialogOpen(false)}>
                  Abbrechen
                </Button>
                <Button
                  variant="secondary"
                  disabled={billingBusy}
                  onClick={async () => {
                    await setCancellation(true);
                    setCancelDialogOpen(false);
                  }}
                >
                  Jetzt kündigen
                </Button>
              </div>
            </Dialog>
          </div>
        )}
      </div>
    </div>
  );
}
