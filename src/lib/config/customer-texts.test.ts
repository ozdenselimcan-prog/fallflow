import { beforeEach, describe, expect, it } from "vitest";
import { createMemoryStore } from "@/lib/data/memory";
import { frameEmail } from "@/lib/intake/case-ops";
import { CUSTOMER_TEXTS, cleanTexts, customerText, fillText, hasGreeting, hasSignoff } from "./customer-texts";

beforeEach(() => {
  delete (globalThis as unknown as { __fallflowDb?: unknown }).__fallflowDb;
});

describe("Kundentexte", () => {
  it("haben eindeutige Schlüssel und nur erklärte Platzhalter", () => {
    expect(new Set(CUSTOMER_TEXTS.map((t) => t.key)).size).toBe(CUSTOMER_TEXTS.length);
    for (const t of CUSTOMER_TEXTS) {
      const used = [...t.default.matchAll(/\{(\w+)\}/g)].map((m) => m[1]);
      for (const v of used) expect(t.vars).toContain(v);
    }
  });

  it("ersetzt Platzhalter und räumt fehlende Werte auf", () => {
    expect(fillText("Guten Tag {name},", { name: "Frau Lehmann" })).toBe("Guten Tag Frau Lehmann,");
    expect(fillText("Guten Tag {name},", {})).toBe("Guten Tag,");
  });

  it("eigene Fassung vor Standard, „-“ schaltet ab", () => {
    expect(customerText(undefined, "email.greeting", { name: "Max" })).toBe("Guten Tag Max,");
    expect(customerText({ "email.greeting": "Hallo {name}!" }, "email.greeting", { name: "Max" })).toBe("Hallo Max!");
    expect(customerText({ "email.signoff": "-" }, "email.signoff", { firma: "X" })).toBe("");
  });

  it("speichert nur bekannte Schlüssel und echte Änderungen", () => {
    const def = CUSTOMER_TEXTS.find((t) => t.key === "email.complete")!.default;
    expect(cleanTexts({ "email.complete": def, "email.signoff": "Beste Grüße\n{firma}", "gibtsnicht": "x", "chat.intro": "  " })).toEqual({ "email.signoff": "Beste Grüße\n{firma}" });
  });

  it("erkennt vorhandene Anrede und Gruß", () => {
    expect(hasGreeting("Hallo Herr Müller, danke")).toBe(true);
    expect(hasGreeting("Vielen Dank für Ihre Anfrage")).toBe(false);
    expect(hasSignoff("…\n\nViele Grüße\nIhr Team")).toBe(true);
    expect(hasSignoff("Vielen Dank für Ihre Anfrage")).toBe(false);
    // „Gruß“ am Zeilenende (ß ist für \b kein Buchstabe) und Kurzformen
    expect(hasSignoff("Passt Donnerstag.\n\nGruß\nThomas")).toBe(true);
    expect(hasSignoff("Bis dann\nLG Thomas")).toBe(true);
    expect(hasSignoff("Mfg\nZiegler")).toBe(true);
    expect(hasSignoff("Die Grußkarte liegt bei.")).toBe(false);
    expect(hasSignoff("Das Bild zeigt das LG-Gerät.")).toBe(false);
  });

  it("rahmt E-Mails mit Anrede und Gruß – eigene Fassungen und vorhandener Gruß werden beachtet", async () => {
    const store = createMemoryStore();
    const company = await store.getCompany();
    const framed = await frameEmail(store, "Vielen Dank für Ihre Anfrage.", "Frau Lehmann");
    // Telefonnummer des Betriebs steht unter dem Gruß (falls hinterlegt).
    const tel = (company.phone ?? "").replace(/\D/g, "").length >= 6 ? `\nTel. ${company.phone}` : "";
    expect(framed).toBe(`Guten Tag Frau Lehmann,\n\nvielen Dank für Ihre Anfrage.\n\nViele Grüße\n${company.name}${tel}`);
    expect(await frameEmail(store, "Hallo! Danke.\n\nBeste Grüße\nTeam", "X")).toBe("Hallo! Danke.\n\nBeste Grüße\nTeam");
    // Steht die Nummer schon im Text, nicht noch einmal unter den Gruß.
    if (tel) expect(await frameEmail(store, `Rufen Sie uns an: ${company.phone}`, "X")).not.toContain("\nTel. ");
    await store.updateCompany({ businessProfile: { ...company.businessProfile, texts: { "email.greeting": "-", "email.signoff": "Ihr Team von {firma}" } } });
    expect(await frameEmail(store, "vielen Dank.", "X")).toBe(`Vielen Dank.\n\nIhr Team von ${company.name}${tel}`);
  });
});
