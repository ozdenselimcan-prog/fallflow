import { friendlyConnectError } from "@/lib/integrations/mail-providers";
import { z } from "zod";
import { apiError, json, parseBody, withSession } from "@/lib/api";
import { encryptionAvailable } from "@/lib/crypto";
import { deleteConnection, getConnection, saveConnection, toStatus } from "@/lib/integrations/connections-store";
import { startTrialOnConnect } from "@/lib/setup/managed";
import { encodeCredentials, gmailProvider } from "@/lib/integrations/gmail";

/**
 * E-Mail-Verbindung per IMAP/SMTP (eigene Zugangsdaten des Büros, kein OAuth) – funktioniert mit Gmail
 * (per App-Passwort), Outlook, GMX, Web.de, IONOS, Strato usw. Die Route heißt weiterhin "gmail" (interner
 * Bezeichner aus der Zeit vor der Umstellung), das Feature selbst ist aber anbieterunabhängig.
 */
const connectSchema = z.object({
  email: z.string().trim().toLowerCase().email(),
  password: z.string().min(1).max(500),
  imapHost: z.string().trim().min(1).max(255),
  imapPort: z.coerce.number().int().min(1).max(65535),
  smtpHost: z.string().trim().min(1).max(255),
  smtpPort: z.coerce.number().int().min(1).max(65535),
  /** Weiterleitung: die Büro-Adresse, die die Kunden kennen (z. B. info@… bei Microsoft 365), leer = keine. */
  replyTo: z.union([z.literal(""), z.string().trim().toLowerCase().email()]).optional(),
});

export const GET = withSession(async (_req, { session }) => {
  const connection = await getConnection(session.companyId, "gmail");
  return json({ connected: connection?.status === "connected", connection: connection ? toStatus(connection) : null });
});

/** Testet die Zugangsdaten (IMAP-Login + SMTP-Verify) und speichert sie erst, wenn der Test erfolgreich war. */
export const POST = withSession(
  async (req, { store, session }) => {
    if (!encryptionAvailable()) return apiError("Kanal-Verbindungen sind serverseitig noch nicht eingerichtet (CONNECTIONS_SECRET fehlt).", 503);
    const body = await parseBody(req, connectSchema);
    if (!body.ok) return body.res;
    const { replyTo: rawReplyTo, ...login } = body.data;
    const replyTo = rawReplyTo && rawReplyTo !== login.email ? rawReplyTo : "";
    const company = await store.getCompany();
    const creds = encodeCredentials({ ...login, ...(replyTo ? { replyTo } : {}), ...(company.name ? { senderName: company.name } : {}) });
    try {
      await gmailProvider.testConnection({ accessToken: creds, refreshToken: null, expiresAt: null });
    } catch (err) {
      const reason = err instanceof Error ? err.message : "unbekannter Fehler";
      return apiError(friendlyConnectError(reason, login.imapHost), 400);
    }
    await saveConnection({
      companyId: session.companyId,
      provider: "gmail",
      status: "connected",
      accountName: body.data.email,
      accountEmail: body.data.email,
      accessToken: creds,
      refreshToken: null,
      expiresAt: null,
      metadata: replyTo ? { replyTo } : {},
      lastSyncedAt: null,
      lastError: "",
    });
    // Ein Büro hat genau EIN verbundenes Postfach: eine ältere Microsoft-Verbindung wird ersetzt.
    await deleteConnection(session.companyId, "microsoft");
    await store.setChannelStatus("gmail", "connected", body.data.email);
    // Einrichtung durch uns: Die Testtage beginnen jetzt (nicht schon bei der Freischaltung).
    await startTrialOnConnect(store, session.companyId).catch((err) => console.error("[trial] Start beim Verbinden fehlgeschlagen:", err instanceof Error ? err.message : "unbekannt"));
    return json({ ok: true }, 201);
  },
  { permission: "company:manage" },
);

export const DELETE = withSession(
  async (_req, { store, session }) => {
    await deleteConnection(session.companyId, "gmail");
    await store.setChannelStatus("gmail", "disconnected", "");
    return json({ ok: true });
  },
  { permission: "company:manage" },
);
