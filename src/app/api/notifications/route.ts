import { z } from "zod";
import { json, parseBody, withSession } from "@/lib/api";

const schema = z.object({
  notifyAttention: z.boolean(),
  notifyReady: z.boolean(),
  notifyEmail: z.union([z.literal(""), z.string().trim().toLowerCase().email("Bitte eine gültige E-Mail-Adresse eingeben").max(200)]),
});

/** E-Mail-Benachrichtigungen an das Büro (Einstellungen → Profil). Notfälle gehen immer raus. */
export const PUT = withSession(
  async (req, { store }) => {
    const body = await parseBody(req, schema);
    if (!body.ok) return body.res;
    const current = await store.getAssistant();
    await store.saveAssistant({ ...current, ...body.data });
    return json({ ok: true });
  },
  { permission: "assistant:manage" },
);
