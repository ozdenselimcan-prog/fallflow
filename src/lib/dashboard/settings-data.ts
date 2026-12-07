import { microsoftProvider } from "@/lib/integrations/microsoft";
import { getReferralOverview } from "@/lib/billing/referrals";
import { can } from "@/lib/auth/permissions";
import type { Session } from "@/lib/auth/session";
import { siteConfig } from "@/lib/config/site";
import { CUSTOMER_TEXTS } from "@/lib/config/customer-texts";
import { getPlan, plans } from "@/lib/config/pricing";
import type { Store } from "@/lib/data/store";
import { listConnections, toStatus } from "@/lib/integrations/connections-store";

/**
 * Lädt alle Daten für den Einstellungsbereich (Profil, Unternehmen, Verbindungen, Abrechnung) in einem
 * Rutsch. Wird von jeder der vier Settings-Routen genutzt, damit der Tab-Wechsel danach komplett im
 * Browser läuft (siehe SettingsBoard) statt bei jedem Klick neu vom Server zu laden. Der KI-Assistent
 * hat eine eigene Seite (/dashboard/assistant) statt eines Reiters hier.
 */
export async function loadSettingsData(session: Session, store: Store) {
  const [company, connections, channels, subscription, referral, assistant] = await Promise.all([
    store.getCompany(),
    listConnections(session.companyId),
    store.listChannels(),
    store.getSubscription(),
    session.demo ? null : getReferralOverview(session.companyId).catch(() => null),
    store.getAssistant(),
  ]);

  const byProvider = new Map(connections.map((c) => [c.provider, toStatus(c)]));
  const website = channels.find((c) => c.kind === "website")?.status === "connected";

  return {
    profile: { firstName: session.firstName, lastName: session.lastName, email: session.email },
    notifications: { notifyAttention: assistant.notifyAttention, notifyReady: assistant.notifyReady, notifyEmail: assistant.notifyEmail, canEdit: can(session.role, "assistant:manage") },
    company: {
      name: company.name,
      website: company.website,
      phone: company.phone,
      address: company.address,
      services: company.services,
      foerderEnergyCertificate: company.foerderEnergyCertificate,
      foerderFloorplan: company.foerderFloorplan,
      industry: company.businessProfile.industry,
      signoff: company.businessProfile.texts?.["email.signoff"] ?? CUSTOMER_TEXTS.find((t) => t.key === "email.signoff")?.default ?? "",
    },
    connections: {
      appUrl: siteConfig.appUrl,
      companyId: session.companyId,
      canManage: can(session.role, "company:manage"),
      gmail: byProvider.get("microsoft") ?? byProvider.get("gmail") ?? null,
      microsoftAvailable: microsoftProvider.missingConfig().length === 0,
      /** Ergebnis der Microsoft-Anmeldung, setzt die Verbindungen-Seite aus ?integration=… */
      integrationResult: undefined as string | undefined,
      websiteConnected: website,
    },
    billing: {
      subscription,
      plan: getPlan(subscription.plan),
      upgrades: plans.filter((p) => p.priceEur > getPlan(subscription.plan).priceEur),
      canManage: can(session.role, "billing:manage"),
      stripeReady: Boolean(process.env.STRIPE_SECRET_KEY),
      /** Empfehlungsprogramm: eigener Link + wie viele Kollegen sich angemeldet haben bzw. zahlende Kunden wurden */
      referral,
    },
  };
}

export type SettingsData = Awaited<ReturnType<typeof loadSettingsData>>;
