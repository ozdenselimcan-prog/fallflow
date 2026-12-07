import { z } from "zod";
import { apiError, json, parseBody, withSession } from "@/lib/api";
import { createUserClient } from "@/lib/supabase/clients";
import { passwordSchema } from "@/lib/validation";

const schema = z.object({ password: passwordSchema });

/** Eigenes Passwort ändern (eingeloggt – kein Umweg über „Passwort vergessen“). Im Support-Modus nicht möglich. */
export const PUT = withSession(async (req, { session }) => {
  const body = await parseBody(req, schema);
  if (!body.ok) return body.res;
  if (session.support) return apiError("Im Support-Modus nicht möglich – das Passwort ändert nur der Betrieb selbst.", 403);
  if (session.demo) return json({ ok: true });
  const db = await createUserClient();
  const { error } = await db.auth.updateUser({ password: body.data.password });
  if (error) return apiError(/same|different/i.test(error.message) ? "Das neue Passwort muss sich vom bisherigen unterscheiden." : "Das Passwort konnte nicht geändert werden. Bitte noch einmal versuchen.", 400);
  return json({ ok: true });
});
