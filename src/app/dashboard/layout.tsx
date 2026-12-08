import { redirect } from "next/navigation";
import { Suspense } from "react";
import { CheckoutConversion } from "@/components/consent/consent-banner";
import { PaymentSetup } from "@/components/dashboard/payment-setup";
import { SupportBanner } from "@/components/dashboard/support-banner";
import { isDirectPurchase, needsCardFirst, needsPaymentSetup, trialDaysLeft } from "@/lib/billing/access";
import { TrialBanner } from "@/components/dashboard/trial-banner";
import { DashboardShell } from "@/components/dashboard/shell";
import { can } from "@/lib/auth/permissions";
import { requireSession } from "@/lib/auth/session";
import { getStore } from "@/lib/data";

export default async function DashboardLayout({ children }: LayoutProps<"/dashboard">) {
  const session = await requireSession();
  const store = await getStore(session);
  const [company, stats, subscription] = await Promise.all([store.getCompany(), store.getStats(), store.getSubscription()]);
  // Im Support-Modus nie sperren: Wir richten Konten auch ein, bevor der Betrieb seine Zahlungsmethode hinterlegt hat.
  const paywall = !session.demo && !session.support && needsPaymentSetup(company, subscription);
  // Neues Konto: Testtage, die nach dem Hinterlegen der Karte kostenlos sind (0 = Testphase schon genutzt).
  const cardFirst = paywall && needsCardFirst(company, subscription);
  const offeredTrial = session.trialUsedBefore || company.businessProfile.managedSetup?.trialUsedBefore ? 0 : (company.businessProfile.managedSetup?.trialDays ?? session.trialDays ?? 7);
  // Direktkauf (ohne Testphase): erst bezahlen, dann einrichten – sonst erst einrichten.
  const direct = paywall && isDirectPurchase(company, subscription);
  if (!company.onboardingCompleted && can(session.role, "company:manage") && !session.demo && !direct) redirect("/onboarding");

  return (
    <DashboardShell
      companyName={company.name}
      userName={[session.firstName, session.lastName].filter(Boolean).join(" ") || session.email}
      userEmail={session.email}
      attentionCount={stats.needsAttention}
      demo={session.demo}
    >
      {/* Google-Ads-Conversion "Testphase gestartet" (nur mit Einwilligung, siehe lib/tracking.ts). */}
      <Suspense>
        <CheckoutConversion />
      </Suspense>
      {session.support && <SupportBanner companyName={session.support.companyName} />}
      {/* Testphase ohne Zahlungsmethode abgelaufen: nur noch die Bezahlseite. Während der Testphase: Hinweis oben. */}
      {paywall ? (
        <Suspense>
          <PaymentSetup canManage={can(session.role, "billing:manage")} preferredPlan={session.signupPlan} daysLeft={0} direct={direct} trialUsedBefore={session.trialUsedBefore} trialDays={cardFirst ? offeredTrial : 0} />
        </Suspense>
      ) : (
        <>
          {!session.demo && (trialDaysLeft(company, subscription) ?? 0) > 0 && (
            <TrialBanner daysLeft={trialDaysLeft(company, subscription)!} canManage={can(session.role, "billing:manage")} />
          )}
          {children}
        </>
      )}
    </DashboardShell>
  );
}
