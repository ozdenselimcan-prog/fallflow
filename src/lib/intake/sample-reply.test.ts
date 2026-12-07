import { expect, it } from "vitest";
import { createMemoryStore } from "@/lib/data/memory";
import { sampleCustomerReply } from "./case-ops";

it("Beispiel-Antwort für die Freischaltungs-Mail: Anrede, Einleitung und Unterschrift des Betriebs", async () => {
  delete (globalThis as { __fallflowDb?: unknown }).__fallflowDb;
  const store = createMemoryStore();
  const company = await store.getCompany();
  const service = company.services.find((s) => s !== "Sonstiges")!;
  const text = await sampleCustomerReply(store, service);
  expect(text).toMatch(/^Guten Tag Frau Beispiel,\n\n/);
  expect(text).toContain(company.name);
});
