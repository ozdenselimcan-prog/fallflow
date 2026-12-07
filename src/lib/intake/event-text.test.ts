import { describe, expect, it } from "vitest";
import { friendlyEvent } from "./event-text";

describe("friendlyEvent", () => {
  it("übersetzt Protokoll-Einträge in Alltagssprache", () => {
    expect(friendlyEvent("Aufmerksamkeit benötigt (Frage des Kunden: Was kostet die Reparatur denn ungefähr?) – keine automatische Antwort, bitte selbst antworten.")).toBe(
      "Fragt: „Was kostet die Reparatur denn ungefähr?“ – wartet auf Ihre Antwort",
    );
    expect(friendlyEvent("Aufmerksamkeit benötigt (Notfall: es tropft ins Dachfenster) – keine automatische Antwort, bitte selbst antworten.")).toBe("Notfall gemeldet: es tropft ins Dachfenster – bitte sofort melden");
    expect(friendlyEvent("Dokument erhalten: Fotos")).toBe("Hat Fotos geschickt");
    expect(friendlyEvent("Nachricht automatisch an Kunden gesendet (Dachreparatur)")).toBe("FallFlow hat geantwortet");
    expect(friendlyEvent("Anfrage per E-Mail eingegangen")).toBe("Neue Anfrage per E-Mail");
  });
  it("lässt Unbekanntes unverändert", () => {
    expect(friendlyEvent("Etwas ganz anderes")).toBe("Etwas ganz anderes");
  });
});
