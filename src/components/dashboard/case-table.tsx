import Link from "next/link";
import { ListChecks } from "lucide-react";
import { EmptyState } from "@/components/ui/states";
import type { CaseRecord } from "@/lib/data/types";
import type { CaseMeta } from "@/lib/intake/meta";
import { formatDate, timeAgo } from "@/lib/utils";
import { Completeness, StatusBadge } from "./badges";

/** Solange kein Name bekannt ist (z. B. bei E-Mail-Anfragen ohne erkannten Absendernamen), die
 * E-Mail-Adresse statt "Unbekannt" anzeigen – besser als Platzhalter. */
const displayName = (c: Pick<CaseRecord, "customerName" | "fields">) => (c.customerName && c.customerName !== "Unbekannt" ? c.customerName : c.fields.email || c.customerName);

/** Ort des Kunden für die Übersicht (PLZ/Ort) – leer, wenn unbekannt (kein „–“). */
function placeLabel(f: Record<string, string>): string {
  const fromStreet = (f.street ?? "").match(/\b\d{5}\s+[^,]+/)?.[0] ?? "";
  return [f.postalCode, f.city].filter(Boolean).join(" ") || fromStreet;
}

/** Nur solange FallFlow noch Angaben sammelt, ist ein Prozentwert sinnvoll – danach zählt der Stand. */
const IN_PROGRESS = new Set<CaseRecord["status"]>(["NEW", "QUALIFYING", "WAITING_FOR_CUSTOMER"]);

/** Zeigt die fehlenden Angaben zum Anklicken – ohne dass man erst den Fall öffnen muss. */
function MissingCell({ meta }: { meta?: CaseMeta }) {
  if (!meta || meta.missing.length === 0) return <span className="text-muted-foreground">–</span>;
  return (
    <details className="group relative [&::-webkit-details-marker]:hidden">
      <summary className="flex w-fit cursor-pointer list-none items-center gap-1.5 rounded-lg px-1.5 py-0.5 text-warning hover:bg-warning-soft">
        <ListChecks className="size-3.5 shrink-0" aria-hidden />
        {meta.missing.length} {meta.missing.length === 1 ? "Angabe fehlt" : "Angaben fehlen"}
      </summary>
      <div className="absolute z-10 mt-1 w-56 rounded-xl border border-border bg-card p-3 text-xs shadow-lg">
        <ul className="space-y-1">
          {meta.missing.map((m) => (
            <li key={m} className="text-foreground">
              {m}
            </li>
          ))}
        </ul>
      </div>
    </details>
  );
}

/** Desktop: Tabelle, Mobile: Karten. */
export function CaseTable({ cases, meta = {}, emptyDescription }: { cases: CaseRecord[]; meta?: Record<string, CaseMeta>; emptyDescription?: string }) {
  if (cases.length === 0) {
    return <EmptyState title="Noch keine Anfragen." description={emptyDescription ?? "Sobald eine neue Anfrage eingeht, erscheint sie hier."} />;
  }
  return (
    <>
      <div className="hidden overflow-hidden rounded-2xl border border-border bg-card md:block">
        <table className="w-full text-sm">
          <thead className="border-b border-border bg-background text-left text-xs uppercase tracking-wide text-muted-foreground">
            <tr>
              {["Kunde", "Anliegen", "Angaben", "Fehlt noch", "Stand", "Zuletzt"].map((h) => (
                <th key={h} scope="col" className="px-4 py-3 font-medium">
                  {h}
                </th>
              ))}
            </tr>
          </thead>
          <tbody className="divide-y divide-border">
            {cases.map((c) => (
              <tr key={c.id} className="hover:bg-background/70">
                <td className="px-4 py-3">
                  <Link href={`/dashboard/cases/${c.id}`} className="font-medium hover:text-accent hover:underline">
                    {displayName(c)}
                  </Link>
                  {placeLabel(c.fields) && <p className="text-xs text-muted-foreground">{placeLabel(c.fields)}</p>}
                </td>
                <td className="px-4 py-3">{c.service || "–"}</td>
                <td className="px-4 py-3">
                  {IN_PROGRESS.has(c.status) ? <Completeness value={meta[c.id]?.percent ?? c.completeness} /> : <span className="text-muted-foreground">komplett</span>}
                </td>
                <td className="px-4 py-3 text-muted-foreground">
                  <MissingCell meta={meta[c.id]} />
                </td>
                <td className="px-4 py-3">
                  <StatusBadge status={c.status} />
                </td>
                <td className="px-4 py-3 whitespace-nowrap text-muted-foreground" suppressHydrationWarning>{timeAgo(c.updatedAt)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <ul className="space-y-3 md:hidden">
        {cases.map((c) => (
          <li key={c.id} className="rounded-2xl border border-border bg-card p-4">
            <Link href={`/dashboard/cases/${c.id}`} className="block">
              <div className="flex items-start justify-between gap-3">
                <p className="font-medium">{displayName(c)}</p>
                <StatusBadge status={c.status} />
              </div>
              <p className="mt-1 text-sm text-muted-foreground">
                {[c.service, placeLabel(c.fields)].filter(Boolean).join(" · ") || "Anliegen noch unklar"}
              </p>
              <div className="mt-3 flex items-center justify-between">
                {IN_PROGRESS.has(c.status) ? <Completeness value={meta[c.id]?.percent ?? c.completeness} /> : <span />}
                <span className="text-xs text-muted-foreground">{formatDate(c.createdAt)}</span>
              </div>
            </Link>
            {meta[c.id] && meta[c.id].missing.length > 0 && (
              <div className="mt-2 border-t border-border pt-2">
                <MissingCell meta={meta[c.id]} />
              </div>
            )}
          </li>
        ))}
      </ul>
    </>
  );
}
