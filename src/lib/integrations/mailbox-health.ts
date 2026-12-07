import { getPublicStore } from "@/lib/data";
import { notifyMailboxBroken } from "@/lib/intake/notify";
import { friendlyMailError } from "./email";
import { getConnection, saveConnection, type ConnectionProvider } from "./connections-store";

/**
 * Erst nach so vielen Fehlschlägen hintereinander (Abruf alle 2 Minuten ≈ 10 Minuten) gilt ein Postfach als gestört.
 * Vorher waren schon EIN kurzer Aussetzer (Zeitüberschreitung, Wartung beim Anbieter) genug, dass FallFlow das Postfach
 * nie wieder abrief – still, ohne dass der Betrieb es merkte.
 */
export const FAILURES_BEFORE_BROKEN = 5;

/**
 * Ein Abruf ist fehlgeschlagen: mitzählen. Ab FAILURES_BEFORE_BROKEN (bzw. sofort bei `immediate`, z. B. unlesbare
 * Zugangsdaten) als gestört markieren und den Betrieb EINMAL per E-Mail informieren. Gestörte Postfächer werden weiter
 * stündlich versucht (siehe syncMailbox) – klappt es wieder, setzt recordMailboxSuccess alles zurück.
 */
export async function recordMailboxFailure(companyId: string, provider: ConnectionProvider, rawMessage: string, opts: { immediate?: boolean } = {}): Promise<void> {
  const connection = await getConnection(companyId, provider);
  if (!connection) return;
  const metadata = connection.metadata ?? {};
  const failCount = (typeof metadata.failCount === "number" ? metadata.failCount : 0) + 1;
  const lastError = friendlyMailError(rawMessage);
  const broken = opts.immediate || failCount >= FAILURES_BEFORE_BROKEN;
  const alreadyNotified = metadata.brokenNotified === true;
  await saveConnection({
    companyId,
    provider,
    status: broken ? "error" : "connected",
    lastError,
    metadata: { ...metadata, failCount, ...(broken ? { brokenNotified: true, brokenSince: (metadata.brokenSince as string | undefined) ?? new Date().toISOString() } : {}) },
  });
  if (broken && !alreadyNotified) {
    const store = await getPublicStore(companyId);
    if (store) await notifyMailboxBroken(store, connection.accountEmail, lastError).catch((err) => console.error("[mailbox] Hinweis an den Betrieb fehlgeschlagen:", err instanceof Error ? err.message : "unbekannt"));
  }
}

/** Abruf hat geklappt: Fehlerzähler zurücksetzen (Metadaten für saveConnection). */
export function healthyMetadata(metadata: Record<string, unknown>): Record<string, unknown> {
  const rest = { ...metadata };
  delete rest.failCount;
  delete rest.brokenNotified;
  delete rest.brokenSince;
  return rest;
}
