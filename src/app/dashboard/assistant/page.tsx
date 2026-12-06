import { FEATURES } from "@/lib/config/features";
import type { Metadata } from "next";
import Link from "next/link";
import { ArrowRight, BookOpen, Building2, CalendarDays, FileText, ListChecks, MessageCircle, MessageSquareText, Zap } from "lucide-react";
import { AssistantForm } from "@/components/dashboard/assistant-form";
import { AssistantPreview } from "@/components/dashboard/assistant-preview";
import { AutomationCard } from "@/components/dashboard/automation-card";
import { PageHeader } from "@/components/ui/card";
import { can } from "@/lib/auth/permissions";
import { requireSession } from "@/lib/auth/session";
import { getStore } from "@/lib/data";

export const metadata: Metadata = { title: "KI-Assistent" };

/** Übersicht: klar benannte Bereiche statt einer Reihe grauer Knöpfe – jeweils mit einem Satz, was man dort ändert. */
const SECTIONS = [
  { href: "/dashboard/assistant/profile", icon: Building2, title: "Leistungen & Betrieb", text: "Was Sie anbieten, Ihr Einsatzgebiet und die Angaben, nach denen FallFlow fragt." },
  { href: "/dashboard/assistant/knowledge", icon: BookOpen, title: "Preise & häufige Fragen", text: "Was FallFlow Ihren Kunden sagen darf – Preise nur wörtlich aus dieser Liste." },
  { href: "/dashboard/assistant/templates", icon: FileText, title: "Antworten je Leistung", text: "Der Text und die PDF-Formulare, die zu jeder Leistung an den Kunden gehen." },
  { href: "/dashboard/assistant/texts", icon: MessageSquareText, title: "Alle weiteren Texte", text: "Rückfragen, Erinnerungen, Terminfragen, Absagen – jeder Satz lässt sich ändern." },
  { href: "#termine", icon: CalendarDays, title: "Termine", text: "An welchen Tagen und zu welchen Zeiten Sie Termine anbieten, Urlaub." },
  { href: "#automatik", icon: Zap, title: "Automatik", text: "Was FallFlow ganz allein erledigt: antworten, nachfragen, erinnern." },
];

export default async function AssistantPage() {
  const session = await requireSession();
  const store = await getStore(session);
  const assistant = await store.getAssistant();
  const canEdit = can(session.role, "assistant:manage");

  return (
    <>
      <PageHeader title="KI-Assistent" description="Hier legen Sie fest, wie FallFlow Ihre Kunden-E-Mails beantwortet. Wählen Sie, was Sie ändern möchten:" />
      <ul className="mb-8 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        {SECTIONS.map(({ href, icon: I, title, text }) => (
          <li key={title}>
            <Link href={href} className="flex h-full items-start gap-3 rounded-2xl border border-border bg-card p-4 transition-colors hover:border-accent/50">
              <span className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-accent-soft text-accent">
                <I className="size-5" />
              </span>
              <span className="min-w-0 flex-1">
                <span className="block font-semibold">{title}</span>
                <span className="text-sm text-muted-foreground">{text}</span>
              </span>
              <ArrowRight className="mt-1 size-4 shrink-0 text-muted-foreground" aria-hidden />
            </Link>
          </li>
        ))}
        {FEATURES.whatsapp && (
          <li>
            <Link href="/dashboard/assistant/whatsapp" className="flex h-full items-start gap-3 rounded-2xl border border-border bg-card p-4 hover:border-accent/50">
              <MessageCircle className="size-5" /> WhatsApp-Fragen
            </Link>
          </li>
        )}
      </ul>
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <AssistantForm initial={assistant} canEdit={canEdit} />
        <div className="space-y-6">
          <div id="automatik" className="scroll-mt-20">
            <AutomationCard canEdit={canEdit} />
          </div>
          {FEATURES.websiteChat && <AssistantPreview name={assistant.name} greeting={assistant.greeting} />}
          <Link href="/dashboard/assistant/fragebogen" className="inline-flex items-center gap-2 text-sm font-medium text-muted-foreground hover:text-foreground">
            <ListChecks className="size-4" /> Alles noch einmal als kurzen Fragebogen durchgehen
          </Link>
        </div>
      </div>
    </>
  );
}
