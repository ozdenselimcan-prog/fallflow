import { json, parseBody, withSession } from "@/lib/api";
import { syncServiceQuestionOptions } from "@/lib/intake/case-ops";
import { companySchema } from "@/lib/validation";
import { CUSTOMER_TEXTS } from "@/lib/config/customer-texts";

const DEFAULT_SIGNOFF = CUSTOMER_TEXTS.find((t) => t.key === "email.signoff")?.default ?? "";

export const GET = withSession(async (_req, { store }) => json({ company: await store.getCompany() }));

export const PUT = withSession(
  async (req, { store }) => {
    const body = await parseBody(req, companySchema);
    if (!body.ok) return body.res;
    const { signoff, ...fields } = body.data;
    let company = await store.updateCompany(fields);
    if (signoff !== undefined) {
      // Unterschrift = Text „email.signoff“ (wie unter KI-Assistent → Alle weiteren Texte); Standard = kein eigener Text.
      const texts = { ...(company.businessProfile.texts ?? {}) };
      const clean = signoff.replace(/\r\n/g, "\n").trim();
      if (!clean || clean === DEFAULT_SIGNOFF) delete texts["email.signoff"];
      else texts["email.signoff"] = clean;
      company = await store.updateCompany({ businessProfile: { ...company.businessProfile, texts } });
    }
    if (body.data.services) await syncServiceQuestionOptions(store, body.data.services);
    return json({ company });
  },
  { permission: "company:manage" },
);
