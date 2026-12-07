import type { MailSyncProvider, ProviderTokens } from "./email";
import { getConnection, saveConnection, type Connection } from "./connections-store";
import { recordMailboxFailure } from "./mailbox-health";

const REFRESH_MARGIN_MS = 5 * 60_000;

/**
 * Liefert für ein Büro gültige, entschlüsselte Zugangsdaten eines E-Mail-Anbieters. Erneuert den
 * Access Token automatisch, wenn er abgelaufen oder bald abläuft (nur bei OAuth-Anbietern, die
 * `refreshTokens` implementieren), und schreibt das Ergebnis zurück. Gibt null zurück, wenn keine
 * (funktionierende) Verbindung besteht.
 */
export async function getValidTokens(provider: MailSyncProvider, companyId: string, opts: { allowErrored?: boolean } = {}): Promise<{ tokens: ProviderTokens; connection: Connection } | null> {
  const connection = await getConnection(companyId, provider.id);
  if (!connection || (connection.status !== "connected" && !(opts.allowErrored && connection.status === "error"))) return null;
  if (!connection.accessToken) {
    // "Verbunden", aber kein lesbarer Zugang (z. B. nach einem Wechsel von CONNECTIONS_SECRET lassen sich die gespeicherten
    // Zugangsdaten nicht mehr entschlüsseln): sichtbar als Fehler markieren, statt das Postfach stillschweigend zu überspringen.
    await recordMailboxFailure(companyId, provider.id, "Die gespeicherten Zugangsdaten sind nicht mehr lesbar – bitte das Postfach unter „Verbindungen“ neu verbinden.", { immediate: true }).catch(() => {});
    return null;
  }

  const expiresAt = connection.expiresAt ? Date.parse(connection.expiresAt) : 0;
  if (!provider.refreshTokens || !connection.refreshToken || Date.now() < expiresAt - REFRESH_MARGIN_MS) {
    return { tokens: { accessToken: connection.accessToken, refreshToken: connection.refreshToken, expiresAt: connection.expiresAt }, connection };
  }

  try {
    const refreshed = await provider.refreshTokens(connection.refreshToken);
    const expiresAtIso = new Date(Date.now() + refreshed.expiresIn * 1000).toISOString();
    await saveConnection({
      companyId,
      provider: provider.id,
      status: "connected",
      accessToken: refreshed.accessToken,
      refreshToken: refreshed.refreshToken ?? connection.refreshToken,
      expiresAt: expiresAtIso,
      lastError: "",
    });
    return { tokens: { accessToken: refreshed.accessToken, refreshToken: refreshed.refreshToken ?? connection.refreshToken, expiresAt: expiresAtIso }, connection };
  } catch (err) {
    const message = err instanceof Error ? err.message : "Token-Erneuerung fehlgeschlagen";
    console.error(`[${provider.id}] Token-Erneuerung fehlgeschlagen für Büro ${companyId}:`, message);
    await recordMailboxFailure(companyId, provider.id, message).catch(() => {});
    return null;
  }
}
