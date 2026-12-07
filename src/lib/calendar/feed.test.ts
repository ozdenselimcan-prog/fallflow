import { beforeAll, describe, expect, it } from "vitest";
import { calendarFeedToken, verifyCalendarFeedToken } from "./feed";

describe("Abo-Link für den Handy-Kalender", () => {
  beforeAll(() => {
    process.env.CONNECTIONS_SECRET = "test-geheimnis";
  });
  it("gültiger Link wird erkannt (auch mit .ics am Ende)", () => {
    const token = calendarFeedToken("firma-1", 2);
    expect(verifyCalendarFeedToken(token)).toEqual({ companyId: "firma-1", version: 2 });
    expect(verifyCalendarFeedToken(`${token}.ics`)).toEqual({ companyId: "firma-1", version: 2 });
  });
  it("gefälschte oder fremde Links werden abgelehnt", () => {
    const token = calendarFeedToken("firma-1", 2);
    const [, v, sig] = token.split(".");
    expect(verifyCalendarFeedToken(`firma-2.${v}.${sig}`)).toBeNull();
    expect(verifyCalendarFeedToken(`firma-1.3.${sig}`)).toBeNull();
    expect(verifyCalendarFeedToken("firma-1.2.falsch")).toBeNull();
    expect(verifyCalendarFeedToken("quatsch")).toBeNull();
  });
});
