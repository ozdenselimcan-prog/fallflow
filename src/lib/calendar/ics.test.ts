import { describe, expect, it } from "vitest";
import { buildIcs, normalizeCalendarUrl, parseIcsBusy } from "./ics";

const cal = (...events: string[]) => ["BEGIN:VCALENDAR", "VERSION:2.0", ...events.flatMap((e) => ["BEGIN:VEVENT", e.trim(), "END:VEVENT"]), "END:VCALENDAR"].join("\r\n");
const from = new Date("2026-12-01T00:00:00Z");
const to = new Date("2027-01-31T00:00:00Z");

describe("parseIcsBusy", () => {
  it("einzelner Termin in deutscher Ortszeit (TZID) und in UTC", () => {
    const busy = parseIcsBusy(
      cal("DTSTART;TZID=Europe/Berlin:20261208T090000\r\nDTEND;TZID=Europe/Berlin:20261208T103000\r\nSUMMARY:Baustelle Meier", "DTSTART:20261209T130000Z\r\nDTEND:20261209T140000Z"),
      from,
      to,
    );
    expect(busy).toEqual([
      { startsAt: "2026-12-08T08:00:00.000Z", durationMin: 90 },
      { startsAt: "2026-12-09T13:00:00.000Z", durationMin: 60 },
    ]);
  });

  it("überspringt abgesagte und als „frei“ markierte Einträge (z. B. ganztägige Erinnerungen)", () => {
    const busy = parseIcsBusy(cal("DTSTART:20261208T090000Z\r\nDTEND:20261208T100000Z\r\nSTATUS:CANCELLED", "DTSTART;VALUE=DATE:20261210\r\nDTEND;VALUE=DATE:20261211\r\nTRANSP:TRANSPARENT"), from, to);
    expect(busy).toEqual([]);
  });

  it("ganztägig belegt (z. B. Urlaub) blockiert den ganzen Tag", () => {
    const busy = parseIcsBusy(cal("DTSTART;VALUE=DATE:20261224\r\nDTEND;VALUE=DATE:20261227\r\nSUMMARY:Urlaub"), from, to);
    expect(busy).toEqual([{ startsAt: "2026-12-23T23:00:00.000Z", durationMin: 3 * 24 * 60 }]);
  });

  it("wöchentliche Wiederholung mit mehreren Tagen, Ende und Ausnahme", () => {
    const busy = parseIcsBusy(
      cal("DTSTART;TZID=Europe/Berlin:20261201T070000\r\nDTEND;TZID=Europe/Berlin:20261201T080000\r\nRRULE:FREQ=WEEKLY;BYDAY=TU,TH;UNTIL=20261211T000000Z\r\nEXDATE;TZID=Europe/Berlin:20261203T070000"),
      from,
      to,
    );
    // Di 1.12., (Do 3.12. ausgenommen), Di 8.12., Do 10.12.
    expect(busy.map((b) => b.startsAt)).toEqual(["2026-12-01T06:00:00.000Z", "2026-12-08T06:00:00.000Z", "2026-12-10T06:00:00.000Z"]);
  });

  it("Wiederholung über die Sommerzeit bleibt auf derselben Uhrzeit", () => {
    const busy = parseIcsBusy(cal("DTSTART;TZID=Europe/Berlin:20270324T090000\r\nDTEND;TZID=Europe/Berlin:20270324T100000\r\nRRULE:FREQ=DAILY;COUNT=10"), new Date("2027-03-20T00:00:00Z"), new Date("2027-04-10T00:00:00Z"));
    expect(busy[0].startsAt).toBe("2027-03-24T08:00:00.000Z"); // Winterzeit: 9 Uhr = 8 UTC
    expect(busy[9].startsAt).toBe("2027-04-02T07:00:00.000Z"); // Sommerzeit: 9 Uhr = 7 UTC
    expect(busy).toHaveLength(10);
  });

  it("ignoriert Erinnerungen (VALARM) innerhalb eines Termins", () => {
    const busy = parseIcsBusy(cal("DTSTART:20261208T090000Z\r\nDTEND:20261208T100000Z\r\nBEGIN:VALARM\r\nTRIGGER:-PT15M\r\nEND:VALARM"), from, to);
    expect(busy).toHaveLength(1);
  });
});

describe("buildIcs", () => {
  it("baut ein Kalender-Abo mit Terminen", () => {
    const ics = buildIcs("FallFlow – Dachdeckerei Muster", [{ id: "a1", start: new Date("2026-12-15T09:00:00Z"), durationMin: 60, summary: "Sabine Krüger – Dachrinne", location: "Lindenstraße 4, 85221 Dachau", tentative: true }]);
    expect(ics).toContain("BEGIN:VCALENDAR");
    expect(ics).toContain("DTSTART:20261215T090000Z");
    expect(ics).toContain("DTEND:20261215T100000Z");
    expect(ics).toContain("LOCATION:Lindenstraße 4\\, 85221 Dachau");
    expect(ics).toContain("STATUS:TENTATIVE");
    // und lässt sich selbst wieder lesen
    expect(parseIcsBusy(ics, from, to)).toEqual([{ startsAt: "2026-12-15T09:00:00.000Z", durationMin: 60 }]);
  });
});

describe("normalizeCalendarUrl", () => {
  it("erlaubt https und webcal, aber keine internen Adressen", () => {
    expect(normalizeCalendarUrl("webcal://p01-caldav.icloud.com/published/2/abc")).toBe("https://p01-caldav.icloud.com/published/2/abc");
    expect(normalizeCalendarUrl("https://calendar.google.com/calendar/ical/x/private-y/basic.ics")).toContain("calendar.google.com");
    expect(normalizeCalendarUrl("http://calendar.google.com/x")).toBeNull();
    expect(normalizeCalendarUrl("https://127.0.0.1/x")).toBeNull();
    expect(normalizeCalendarUrl("https://localhost/x")).toBeNull();
    expect(normalizeCalendarUrl("kein link")).toBeNull();
  });
});
