import { beforeEach, describe, expect, it, vi } from "vitest";
import { createMemoryStore } from "@/lib/data/memory";
import type { Store } from "@/lib/data/store";
import { deliverToCustomer } from "@/lib/integrations/outbound";
import { sendResendMail } from "@/lib/integrations/resend";
import { processIntakeMessage } from "./engine";

vi.mock("@/lib/integrations/outbound", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@/lib/integrations/outbound")>();
  return { ...actual, deliverToCustomer: vi.fn(async () => ({ delivered: true, reason: "" })) };
});

vi.mock("@/lib/integrations/resend", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@/lib/integrations/resend")>();
  return { ...actual, sendResendMail: vi.fn(async () => {}) };
});

function freshStore(): Store {
  delete (globalThis as unknown as { __fallflowDb?: unknown }).__fallflowDb;
  return createMemoryStore();
}

const email = (store: Store, text: string) =>
  processIntakeMessage(store, { companyId: "demo", sessionId: null, text, source: "email", channel: "email", identity: { email: "kunde@example.com", name: "Max Kunde" } });

// Benachrichtigungen ans Büro gehen über FallFlow selbst (Resend), nicht über das eigene Postfach.
const officeMails = () => vi.mocked(sendResendMail).mock.calls.map(([m]) => ({ email: m.to, subject: m.subject, text: m.text })).filter((i) => i.subject?.startsWith("FallFlow:"));

describe("Benachrichtigung an das Büro", () => {
  let store: Store;
  beforeEach(() => {
    store = freshStore();
    vi.mocked(deliverToCustomer).mockClear();
    vi.mocked(sendResendMail).mockClear();
  });

  it("bei 'Aufmerksamkeit benötigt' geht eine Mail an das Büro (eigene Empfänger-Adresse)", async () => {
    await store.saveAssistant({ ...(await store.getAssistant()), notifyEmail: "buero@muster.de" });
    await email(store, "Hallo, ich möchte einen iSFP. Was kostet das bei Ihnen?");
    const mails = officeMails();
    expect(mails).toHaveLength(1);
    expect(mails[0].email).toBe("buero@muster.de");
    expect(mails[0].subject).toBe("FallFlow: Max Kunde wartet auf Ihre Antwort");
    expect(mails[0].text).toContain("/dashboard/cases/");
  });

  it("ausgeschaltet: keine Mail", async () => {
    await store.saveAssistant({ ...(await store.getAssistant()), notifyAttention: false, notifyEmail: "buero@muster.de" });
    await email(store, "Hallo, ich möchte einen iSFP. Was kostet das bei Ihnen?");
    expect(officeMails()).toHaveLength(0);
  });

  it("fertig vorbereiteter Fall: Mail 'bereit zur Prüfung'", async () => {
    await store.saveAssistant({ ...(await store.getAssistant()), notifyEmail: "buero@muster.de" });
    await store.saveServiceMessage({ service: "Fördermittelberatung", body: "Danke!", appointmentNote: "", requiresFloorplan: false, requiresEnergyCertificate: false });
    await email(store, "Hallo, ich möchte eine Fördermittelberatung für mein Haus.");
    const mails = officeMails();
    expect(mails.some((m) => m.subject === "FallFlow: Anfrage bereit – Max Kunde (Fördermittelberatung)")).toBe(true);
  });
});

describe("Notfall-Mail an das Büro", () => {
  it("geht immer raus – auch wenn Benachrichtigungen ausgeschaltet sind – mit Telefon und Nachricht", async () => {
    const store = freshStore();
    vi.mocked(deliverToCustomer).mockClear();
    vi.mocked(sendResendMail).mockClear();
    await store.saveAssistant({ ...(await store.getAssistant()), notifyAttention: false, notifyEmail: "buero@muster.de" });
    const c = await store.createCase({
      fields: { name: "Erika Beispiel", email: "erika@beispiel.de", phone: "0151 1234567", street: "Lindenweg 7, 82166 Gräfelfing", needsAttention: "Frage des Kunden: Notfall: Wasser läuft ins Haus" },
      customerName: "Erika Beispiel",
      service: "",
      source: "email",
      status: "NEEDS_REPLY",
      assignedTo: null,
      summary: "",
    });
    await store.addMessage(c.id, "user", "Hilfe, seit dem Sturm läuft Wasser durch die Decke!", { channel: "email", simulated: false, delivery: "delivered" });
    const { notifyOffice } = await import("./notify");
    await notifyOffice(store, c, "attention");
    // Kommt von FallFlow (nicht über das eigene Postfach – Mails an sich selbst melden sich am Handy oft nicht).
    expect(vi.mocked(deliverToCustomer).mock.calls.filter(([i]) => i.subject?.startsWith("NOTFALL"))).toHaveLength(0);
    const mails = vi.mocked(sendResendMail).mock.calls.map(([m]) => ({ email: m.to, subject: m.subject, text: m.text })).filter((i) => i.subject?.startsWith("NOTFALL"));
    expect(mails).toHaveLength(1);
    expect(mails[0].email).toBe("buero@muster.de");
    expect(mails[0].subject).toBe("NOTFALL: Erika Beispiel – bitte sofort melden");
    expect(mails[0].text).toContain("Telefon: 0151 1234567");
    expect(mails[0].text).toContain("Adresse: Lindenweg 7, 82166 Gräfelfing");
    expect(mails[0].text).toContain("läuft Wasser durch die Decke");
  });

  it("im Simulator: keine Notfall-Mail", async () => {
    const store = freshStore();
    vi.mocked(deliverToCustomer).mockClear();
    vi.mocked(sendResendMail).mockClear();
    const c = await store.createCase({ fields: { name: "Test", needsAttention: "Frage des Kunden: Notfall: Gasgeruch" }, customerName: "Test", service: "", source: "email", status: "NEEDS_REPLY", assignedTo: null, summary: "" });
    await store.addMessage(c.id, "user", "Es riecht nach Gas", { channel: "email", simulated: true, delivery: "delivered" });
    const { notifyOffice } = await import("./notify");
    await notifyOffice(store, c, "attention");
    expect(vi.mocked(sendResendMail).mock.calls.filter(([m]) => m.subject?.startsWith("NOTFALL"))).toHaveLength(0);
  });
});

describe("Inhalt der Büro-Mails", () => {
  it("'Ihre Antwort nötig' enthält die Nachricht des Kunden und den Kontakt", async () => {
    const store = freshStore();
    vi.mocked(sendResendMail).mockClear();
    await store.saveAssistant({ ...(await store.getAssistant()), notifyAttention: true, notifyEmail: "buero@muster.de" });
    const c = await store.createCase({
      fields: { name: "Sabine Krüger", email: "sabine@beispiel.de", phone: "0171 2345678", needsAttention: "Frage des Kunden: Was kostet eine Dachrinnenreinigung" },
      customerName: "Sabine Krüger",
      service: "",
      source: "email",
      status: "NEEDS_REPLY",
      assignedTo: null,
      summary: "",
    });
    await store.addMessage(c.id, "user", "Hallo, was kostet bei Ihnen eine Dachrinnenreinigung?", { channel: "email", simulated: false, delivery: "delivered" });
    const { notifyOffice } = await import("./notify");
    await notifyOffice(store, c, "attention");
    const mail = vi.mocked(sendResendMail).mock.calls.map(([m]) => m).find((m) => m.subject === "FallFlow: Sabine Krüger wartet auf Ihre Antwort");
    expect(mail?.text).toContain("„Hallo, was kostet bei Ihnen eine Dachrinnenreinigung?“");
    expect(mail?.text).toContain("Telefon: 0171 2345678");
    expect(mail?.replyTo).toEqual(["sabine@beispiel.de"]);
  });

  it("Notfall ohne Telefonnummer im Konto: kein Hinweis auf eine Nummer", async () => {
    const store = freshStore();
    vi.mocked(sendResendMail).mockClear();
    await store.updateCompany({ phone: "" });
    await store.saveAssistant({ ...(await store.getAssistant()), notifyEmail: "buero@muster.de" });
    const c = await store.createCase({ fields: { name: "Erika", needsAttention: "Notfall: es tropft ins Dachfenster" }, customerName: "Erika", service: "", source: "email", status: "NEEDS_REPLY", assignedTo: null, summary: "" });
    await store.addMessage(c.id, "user", "Es tropft ins Dachfenster!", { channel: "email", simulated: false, delivery: "delivered" });
    const { notifyOffice } = await import("./notify");
    await notifyOffice(store, c, "attention");
    const mail = vi.mocked(sendResendMail).mock.calls.map(([m]) => m).find((m) => m.subject?.startsWith("NOTFALL"));
    expect(mail?.text).toContain("Erika meldet einen Notfall: es tropft ins Dachfenster");
    expect(mail?.text).not.toContain("Telefonnummer");
  });
});
