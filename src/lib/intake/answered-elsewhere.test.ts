import { describe, expect, it } from "vitest";
import { createMemoryStore } from "@/lib/data/memory";
import { answeredElsewhere, resolveAnsweredElsewhere } from "./answered-elsewhere";

const c = { fields: { email: "sabine@beispiel.de" } };
const at = (iso: string) => ({ createdAt: iso });

describe("answeredElsewhere", () => {
  const messages = [
    { role: "user" as const, ...at("2026-12-07T10:00:00Z") },
    // Eingangsbestätigung von FallFlow
    { role: "assistant" as const, ...at("2026-12-07T10:01:00Z") },
  ];

  it("erkennt eine selbst geschriebene Antwort an den Kunden", () => {
    expect(answeredElsewhere(c, messages, [{ to: ["sabine@beispiel.de"], sentAt: "2026-12-07T14:30:00Z" }])).not.toBeNull();
  });
  it("ignoriert die Mail von FallFlow selbst (gleiche Zeit wie die gespeicherte Antwort)", () => {
    expect(answeredElsewhere(c, messages, [{ to: ["sabine@beispiel.de"], sentAt: "2026-12-07T10:01:20Z" }])).toBeNull();
  });
  it("ignoriert Mails an andere und Mails von vor der letzten Kundennachricht", () => {
    expect(answeredElsewhere(c, messages, [{ to: ["jemand@anders.de"], sentAt: "2026-12-07T14:30:00Z" }])).toBeNull();
    expect(answeredElsewhere(c, messages, [{ to: ["sabine@beispiel.de"], sentAt: "2026-12-07T09:00:00Z" }])).toBeNull();
  });
});

describe("resolveAnsweredElsewhere", () => {
  it("hakt eine offene Anfrage ab, wenn der Betrieb aus Gmail/Outlook geantwortet hat", async () => {
    delete (globalThis as { __fallflowDb?: unknown }).__fallflowDb;
    const store = createMemoryStore();
    const created = await store.createCase({ fields: { name: "Sabine", email: "sabine@beispiel.de", needsAttention: "Frage des Kunden: Was kostet das" }, customerName: "Sabine", service: "", source: "email", status: "NEEDS_REPLY", assignedTo: null, summary: "" });
    await store.addMessage(created.id, "user", "Was kostet das?", { channel: "email", simulated: false, delivery: "delivered" });
    const later = new Date(Date.now() + 10 * 60_000).toISOString();
    let loaded = 0;
    const n = await resolveAnsweredElsewhere(store, async () => {
      loaded++;
      return [{ to: ["sabine@beispiel.de"], sentAt: later }];
    });
    expect(n).toBe(1);
    expect(loaded).toBe(1);
    const after = await store.getCase(created.id);
    expect(after?.fields.needsAttention ?? "").toBe("");
    expect(after?.status).not.toBe("NEEDS_REPLY");
  });

  it("liest „Gesendet“ gar nicht erst, wenn nichts offen ist", async () => {
    delete (globalThis as { __fallflowDb?: unknown }).__fallflowDb;
    const store = createMemoryStore();
    for (const x of await store.listCases()) if (x.status === "NEEDS_REPLY") await store.updateCase(x.id, { status: "CONVERTED" });
    let loaded = 0;
    await resolveAnsweredElsewhere(store, async () => {
      loaded++;
      return [];
    });
    expect(loaded).toBe(0);
  });
});
