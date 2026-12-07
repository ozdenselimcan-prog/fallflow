import { describe, expect, it } from "vitest";
import type { CaseDocument, Question } from "@/lib/data/types";
import { buildChecklist, deriveStatus, documentRequirements, effectiveStatus, isRelevant, readinessOf, STALE_AFTER_MS } from "./checklist";

const q = (overrides: Partial<Question> & Pick<Question, "key" | "label">): Question => ({
  id: overrides.key,
  companyId: "c1",
  prompt: overrides.label,
  type: "text",
  options: [],
  required: true,
  active: true,
  position: 0,
  ...overrides,
});

describe("documentRequirements", () => {
  it("verlangt für normale Leistungen immer einen Grundriss", () => {
    const reqs = documentRequirements({ service: "Energieberatung" });
    expect(reqs.find((r) => r.kind === "floorplan")?.required).toBe(true);
  });

  it("verlangt Energieausweis nur bei den dafür vorgesehenen Leistungen", () => {
    expect(documentRequirements({ service: "iSFP" }).some((r) => r.kind === "energy_certificate")).toBe(true);
    expect(documentRequirements({ service: "Energieausweis" }).some((r) => r.kind === "energy_certificate")).toBe(false);
  });

  it("verlangt bei Fördermittelberatung standardmäßig weder Energieausweis noch Grundriss", () => {
    const reqs = documentRequirements({ service: "Fördermittelberatung" });
    expect(reqs.some((r) => r.kind === "energy_certificate")).toBe(false);
    expect(reqs.some((r) => r.kind === "floorplan")).toBe(false);
  });

  it("respektiert explizite Förder-Overrides", () => {
    const reqs = documentRequirements({ service: "Fördermittelberatung" }, { energyCertificate: true, floorplan: true });
    expect(reqs.find((r) => r.kind === "energy_certificate")?.required).toBe(true);
    expect(reqs.find((r) => r.kind === "floorplan")?.required).toBe(true);
  });

  it("Fotos sind nie Pflicht", () => {
    expect(documentRequirements({ service: "Energieberatung" }).find((r) => r.kind === "photos")?.required).toBe(false);
  });

  it("die je Leistung einstellbaren Angaben (Vorlagen & Nachrichten) haben Vorrang vor der Standard-Logik", () => {
    // iSFP verlangt standardmäßig Grundriss + Energieausweis – das Büro kann beides einzeln abschalten.
    const off = documentRequirements({ service: "iSFP" }, undefined, [{ id: "s1", companyId: "c1", service: "iSFP", body: "", appointmentNote: "", requiresFloorplan: false, requiresEnergyCertificate: false, subject: "" }]);
    expect(off.some((r) => r.kind === "floorplan")).toBe(false);
    expect(off.some((r) => r.kind === "energy_certificate")).toBe(false);

    // Fördermittelberatung verlangt standardmäßig keins von beidem – das Büro kann es trotzdem einschalten,
    // auch ohne den alten (nur für diese eine Leistung gedachten) Firmen-Override zu setzen.
    const on = documentRequirements({ service: "Fördermittelberatung" }, undefined, [
      { id: "s2", companyId: "c1", service: "Fördermittelberatung", body: "", appointmentNote: "", requiresFloorplan: true, requiresEnergyCertificate: null, subject: "" },
    ]);
    expect(on.some((r) => r.kind === "floorplan")).toBe(true);
    // requiresEnergyCertificate ist null -> fällt auf die normale Fördermittelberatung-Logik (Firmen-Override) zurück.
    expect(on.some((r) => r.kind === "energy_certificate")).toBe(false);
  });
});

describe("isRelevant", () => {
  it("fragt 'floors' nur bei Mehrfamilienhaus oder passender Leistung", () => {
    expect(isRelevant({ key: "floors" }, { buildingType: "Mehrfamilienhaus" })).toBe(true);
    expect(isRelevant({ key: "floors" }, { service: "Sanierung" })).toBe(true);
    expect(isRelevant({ key: "floors" }, { buildingType: "Einfamilienhaus", service: "Energieausweis" })).toBe(false);
  });

  it("alle anderen Fragen sind immer relevant", () => {
    expect(isRelevant({ key: "heating" }, {})).toBe(true);
  });
});

describe("buildChecklist", () => {
  const questions: Question[] = [
    q({ key: "service", label: "Leistung", position: 0 }),
    q({ key: "name", label: "Name", position: 1 }),
    q({ key: "notes", label: "Notizen", required: false, position: 2 }),
  ];

  it("zählt fehlende Pflichtfelder und -dokumente als 'missing'", () => {
    const checklist = buildChecklist({ questions, fields: { service: "Energieberatung" }, documents: [] });
    expect(checklist.missingFields.map((i) => i.key)).toEqual(["name"]);
    expect(checklist.missing.some((i) => i.key === "doc:floorplan")).toBe(true);
    expect(checklist.dataComplete).toBe(false);
  });

  it("dataComplete ignoriert fehlende Dokumente, nur Felder zählen", () => {
    const checklist = buildChecklist({ questions, fields: { service: "Energieberatung", name: "Max" }, documents: [] });
    expect(checklist.dataComplete).toBe(true);
    expect(checklist.missing.some((i) => i.key === "doc:floorplan")).toBe(true);
  });

  it("erkennt erhaltene vs. nur angeforderte Dokumente", () => {
    const documents: CaseDocument[] = [
      { id: "d1", caseId: "c1", companyId: "c1", kind: "floorplan", status: "requested", fileName: "", mimeType: "", size: 0, storagePath: "", requestedAt: "", receivedAt: null },
    ];
    const checklist = buildChecklist({ questions, fields: { service: "Energieausweis", name: "Max" }, documents });
    const floorplan = checklist.items.find((i) => i.key === "doc:floorplan")!;
    expect(floorplan.done).toBe(false);
    expect(floorplan.requested).toBe(true);
    expect(checklist.unrequestedDocuments.some((i) => i.key === "doc:floorplan")).toBe(false);
  });

  it("übersprungene (SKIPPED) Felder gelten nicht als beantwortet", () => {
    const checklist = buildChecklist({ questions, fields: { service: "Energieberatung", name: "—" }, documents: [] });
    expect(checklist.dataComplete).toBe(false);
  });

  it("inaktive Fragen fließen nicht in die Checkliste ein", () => {
    const withInactive = [...questions, q({ key: "phone", label: "Telefon", active: false, position: 3 })];
    const checklist = buildChecklist({ questions: withInactive, fields: { service: "Energieberatung", name: "Max" }, documents: [] });
    expect(checklist.items.some((i) => i.key === "phone")).toBe(false);
  });

  it("gibt Förder-Overrides an documentRequirements weiter", () => {
    const withOverride = buildChecklist({
      questions,
      fields: { service: "Fördermittelberatung", name: "Max" },
      documents: [],
      foerderOverrides: { energyCertificate: true, floorplan: false },
    });
    expect(withOverride.items.some((i) => i.key === "doc:energy_certificate")).toBe(true);
    expect(withOverride.items.some((i) => i.key === "doc:floorplan")).toBe(false);
  });

  it("gesendete Vorlagen zählen als fehlendes Pflichtdokument, bis sie zurück sind", () => {
    const sent = buildChecklist({
      questions,
      fields: { service: "Energieberatung", name: "Max" },
      documents: [],
      templateSends: [{ id: "t1", title: "Vollmacht", status: "sent", filled: null }],
    });
    expect(sent.items.some((i) => i.key === "template:t1" && !i.done)).toBe(true);
    expect(sent.missing.some((i) => i.key === "template:t1")).toBe(true);
    // Vorlagen gelten sofort als "angefordert" (das Buero hat sie ja schon geschickt) – tauchen nicht als unrequested auf.
    expect(sent.unrequestedDocuments.some((i) => i.key === "template:t1")).toBe(false);

    const received = buildChecklist({
      questions,
      fields: { service: "Energieberatung", name: "Max" },
      documents: [],
      templateSends: [{ id: "t1", title: "Vollmacht", status: "received", filled: true }],
    });
    expect(received.missing.some((i) => i.key === "template:t1")).toBe(false);
  });

  it("includeFields: false blendet Frage-Flow-Felder komplett aus (E-Mail-Fälle – der Frage-Flow ist reine Website-Chat-Funktion)", () => {
    const checklist = buildChecklist({ questions, fields: {}, documents: [], includeFields: false });
    expect(checklist.items.some((i) => i.kind === "field")).toBe(false);
    expect(checklist.missingFields).toHaveLength(0);
    expect(checklist.dataComplete).toBe(true);
    // Dokumente/Vorlagen zählen weiterhin ganz normal.
    const withTemplate = buildChecklist({
      questions,
      fields: {},
      documents: [],
      includeFields: false,
      templateSends: [{ id: "t1", title: "Vollmacht", status: "sent", filled: null }],
    });
    expect(withTemplate.missing.some((i) => i.key === "template:t1")).toBe(true);
  });

  it("eine zurückgeschickte, aber erkennbar nicht ausgefüllte Vorlage zählt NICHT als erledigt", () => {
    const checklist = buildChecklist({
      questions,
      fields: { service: "Energieberatung", name: "Max" },
      documents: [],
      templateSends: [{ id: "t1", title: "Vollmacht", status: "received", filled: false }],
    });
    expect(checklist.items.some((i) => i.key === "template:t1" && !i.done)).toBe(true);
    expect(checklist.missing.some((i) => i.key === "template:t1")).toBe(true);
  });
});

describe("deriveStatus", () => {
  const baseChecklist = (dataComplete: boolean, docsReceived: boolean) =>
    buildChecklist({
      questions: [q({ key: "name", label: "Name" })],
      fields: dataComplete ? { name: "Max", service: "Energieausweis" } : { service: "Energieausweis" },
      documents: docsReceived
        ? [{ id: "d1", caseId: "c1", companyId: "c1", kind: "floorplan", status: "received", fileName: "", mimeType: "", size: 0, storagePath: "", requestedAt: "", receivedAt: "" }]
        : [],
    });

  it("CONVERTED bleibt immer CONVERTED", () => {
    expect(deriveStatus("CONVERTED", baseChecklist(false, false))).toBe("CONVERTED");
  });

  it("vollständige Angaben + erhaltene Dokumente → READY_FOR_REVIEW", () => {
    expect(deriveStatus("WAITING_FOR_CUSTOMER", baseChecklist(true, true))).toBe("READY_FOR_REVIEW");
  });

  it("vollständige Angaben, aber Dokumente nur angefordert/fehlend → weder COMPLETE noch READY_FOR_REVIEW (kein Status vollständig)", () => {
    expect(deriveStatus("WAITING_FOR_CUSTOMER", baseChecklist(true, false))).toBe("WAITING_FOR_CUSTOMER");
    expect(deriveStatus("QUALIFYING", baseChecklist(true, false), "chat")).toBe("QUALIFYING");
  });

  it("eine gesendete, aber noch nicht zurückerhaltene Vorlage blockiert READY_FOR_REVIEW genauso wie ein fehlendes Dokument", () => {
    const withPendingTemplate = buildChecklist({
      questions: [q({ key: "name", label: "Name" })],
      fields: { name: "Max", service: "Energieausweis" },
      documents: [{ id: "d1", caseId: "c1", companyId: "c1", kind: "floorplan", status: "received", fileName: "", mimeType: "", size: 0, storagePath: "", requestedAt: "", receivedAt: "" }],
      templateSends: [{ id: "t1", title: "Vollmacht", status: "sent", filled: null }],
    });
    expect(deriveStatus("WAITING_FOR_CUSTOMER", withPendingTemplate)).toBe("WAITING_FOR_CUSTOMER");

    const withReceivedTemplate = buildChecklist({
      questions: [q({ key: "name", label: "Name" })],
      fields: { name: "Max", service: "Energieausweis" },
      documents: [{ id: "d1", caseId: "c1", companyId: "c1", kind: "floorplan", status: "received", fileName: "", mimeType: "", size: 0, storagePath: "", requestedAt: "", receivedAt: "" }],
      templateSends: [{ id: "t1", title: "Vollmacht", status: "received", filled: true }],
    });
    expect(deriveStatus("WAITING_FOR_CUSTOMER", withReceivedTemplate)).toBe("READY_FOR_REVIEW");
  });

  it("E-Mail-Fälle (keine Frage-Flow-Felder, includeFields: false) werden NICHT als 'COMPLETE' markiert, nur weil Dokumente noch fehlen (Regressionstest)", () => {
    // Ohne Frage-Flow-Felder ist dataComplete vacuous-true – das darf allein nicht zu "Angaben vollständig"
    // führen, solange noch Dokumente (hier: Grundriss) offen sind. Sonst genau der gemeldete Bug: Status
    // sagt "Angaben vollständig", aber Vollständigkeit zeigt 0 % und "fehlt noch" listet Dokumente auf.
    const emailChecklist = buildChecklist({
      questions: [q({ key: "name", label: "Name" })],
      fields: { service: "Energieausweis" },
      documents: [],
      includeFields: false,
    });
    expect(emailChecklist.dataComplete).toBe(true); // keine Felder zu erfüllen -> vacuous true
    expect(deriveStatus("QUALIFYING", emailChecklist, "chat")).toBe("QUALIFYING");
    expect(deriveStatus("QUALIFYING", emailChecklist, "chat")).not.toBe("COMPLETE");

    const emailChecklistDone = buildChecklist({
      questions: [q({ key: "name", label: "Name" })],
      fields: { service: "Energieausweis" },
      documents: [{ id: "d1", caseId: "c1", companyId: "c1", kind: "floorplan", status: "received", fileName: "", mimeType: "", size: 0, storagePath: "", requestedAt: "", receivedAt: "" }],
      includeFields: false,
    });
    expect(deriveStatus("QUALIFYING", emailChecklistDone, "chat")).toBe("READY_FOR_REVIEW");
  });

  it("E-Mail: vom Büro in der Leistungs-Nachricht verlangte Angaben (Telefonnummer, E-Mail) zählen als benötigt", () => {
    const questions = [q({ key: "phone", label: "Telefonnummer" }), q({ key: "email", label: "E-Mail" }), q({ key: "name", label: "Name" })];
    const serviceMessages = [{ id: "s1", companyId: "c1", service: "Energieausweis", body: "Danke! Wir benötigen noch Ihre Nummer und Mail-Adresse. Wir melden uns per Telefon.", appointmentNote: "", requiresFloorplan: false, requiresEnergyCertificate: false, subject: "" }];
    const open = buildChecklist({ questions, fields: { service: "Energieausweis" }, documents: [], serviceMessages, includeFields: false });
    expect(open.missingFields.map((i) => i.key).sort()).toEqual(["email", "phone"]); // "name" nicht verlangt, "per Telefon" ist keine Anforderung
    expect(deriveStatus("QUALIFYING", open, "chat")).toBe("QUALIFYING");

    const done = buildChecklist({ questions, fields: { service: "Energieausweis", phone: "0170 1", email: "a@b.de" }, documents: [], serviceMessages, includeFields: false });
    expect(done.dataComplete).toBe(true);
    expect(deriveStatus("QUALIFYING", done, "chat")).toBe("READY_FOR_REVIEW");
  });

  it("unvollständig + hint 'waiting' → WAITING_FOR_CUSTOMER", () => {
    expect(deriveStatus("QUALIFYING", baseChecklist(false, false), "waiting")).toBe("WAITING_FOR_CUSTOMER");
  });

  it("unvollständig + hint 'chat' → QUALIFYING", () => {
    expect(deriveStatus("NEW", baseChecklist(false, false), "chat")).toBe("QUALIFYING");
  });
});

describe("effectiveStatus", () => {
  it("markiert lange inaktive QUALIFYING-Fälle als WAITING_FOR_CUSTOMER", () => {
    const stale = new Date(Date.now() - STALE_AFTER_MS - 1000).toISOString();
    expect(effectiveStatus({ status: "QUALIFYING", updatedAt: stale })).toBe("WAITING_FOR_CUSTOMER");
  });

  it("lässt frische QUALIFYING-Fälle unverändert", () => {
    expect(effectiveStatus({ status: "QUALIFYING", updatedAt: new Date().toISOString() })).toBe("QUALIFYING");
  });

  it("betrifft nur QUALIFYING, andere Status bleiben unverändert", () => {
    const stale = new Date(Date.now() - STALE_AFTER_MS - 1000).toISOString();
    expect(effectiveStatus({ status: "NEW", updatedAt: stale })).toBe("NEW");
  });
});

describe("readinessOf", () => {
  it("READY_FOR_REVIEW/CONVERTED sind immer 'ready'", () => {
    const checklist = buildChecklist({ questions: [], fields: {}, documents: [] });
    expect(readinessOf("READY_FOR_REVIEW", checklist)).toBe("ready");
    expect(readinessOf("CONVERTED", checklist)).toBe("ready");
  });

  it("100% ohne fertigen Status → 'complete'", () => {
    // Fördermittelberatung ohne Overrides: kein Pflichtdokument, keine Pflichtfragen → nichts fehlt.
    const checklist = buildChecklist({ questions: [], fields: { service: "Fördermittelberatung" }, documents: [] });
    expect(checklist.percent).toBe(100);
    expect(readinessOf("QUALIFYING", checklist)).toBe("complete");
  });

  it("wenige fehlende Punkte → 'almost', mehr → 'incomplete'", () => {
    const questions = [q({ key: "a", label: "A" }), q({ key: "b", label: "B" }), q({ key: "c", label: "C" }), q({ key: "d", label: "D" })];
    const almost = buildChecklist({ questions, fields: { a: "x", b: "x", c: "x" }, documents: [] });
    const incomplete = buildChecklist({ questions, fields: {}, documents: [] });
    expect(readinessOf("QUALIFYING", almost)).toBe("almost");
    expect(readinessOf("QUALIFYING", incomplete)).toBe("incomplete");
  });
});

describe("deriveFields – Adresse in einem Feld", () => {
  it("übernimmt PLZ und Ort aus „Straße Nr., PLZ Ort“, wenn sie fehlen", async () => {
    const { deriveFields } = await import("./checklist");
    expect(deriveFields({ street: "Lindenweg 7, 82166 Gräfelfing" })).toMatchObject({ postalCode: "82166", city: "Gräfelfing" });
    expect(deriveFields({ street: "Lindenweg 7, 82166 Gräfelfing", city: "Lochham" }).city).toBeUndefined();
    expect(deriveFields({ street: "Lindenweg 7" }).city).toBeUndefined();
  });
});
