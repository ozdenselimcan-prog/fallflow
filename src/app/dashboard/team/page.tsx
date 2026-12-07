import type { Metadata } from "next";
import { SupportAccessCard } from "@/components/dashboard/support-access-card";
import { TeamManager } from "@/components/dashboard/team-manager";
import { PageHeader } from "@/components/ui/card";
import { can } from "@/lib/auth/permissions";
import { requireSession } from "@/lib/auth/session";
import { getStore } from "@/lib/data";

export const metadata: Metadata = { title: "Team" };

export default async function TeamPage() {
  const session = await requireSession();
  const store = await getStore(session);
  const [members, company] = await Promise.all([store.listMembers(), store.getCompany()]);
  const setUpByUs = Boolean(company.businessProfile.managedSetup);

  return (
    <>
      <PageHeader title="Team" description="Laden Sie Kollegen ein – Mitarbeiter sehen und bearbeiten Anfragen und Termine, Inhaber und Admins auch die Einstellungen." />
      <TeamManager members={members} canManage={can(session.role, "team:manage")} />
      {!session.support && (
        <div className="mt-6 max-w-2xl">
          <SupportAccessCard canManage={can(session.role, "company:manage")} onlyIfActive={setUpByUs} />
        </div>
      )}
    </>
  );
}
