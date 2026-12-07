import { describe, expect, it } from "vitest";
import { dueTrialNotice } from "./trial-notices";

const DAY = 86_400_000;
const end = "2026-12-10T12:00:00.000Z";
const at = (offsetDays: number) => Date.parse(end) + offsetDays * DAY;

describe("dueTrialNotice", () => {
  it("ohne Testphase (zahlt schon bzw. altes Konto): nichts", () => {
    expect(dueTrialNotice(null, [], at(-1))).toBeNull();
  });
  it("mehr als 2 Tage vorher: noch nichts", () => {
    expect(dueTrialNotice(end, [], at(-3))).toBeNull();
  });
  it("2 Tage vorher: Hinweis 'endet bald' – nur einmal", () => {
    expect(dueTrialNotice(end, [], at(-1.5))).toBe("soon");
    expect(dueTrialNotice(end, ["soon"], at(-1))).toBeNull();
  });
  it("abgelaufen: Hinweis 'pausiert' – nur einmal", () => {
    expect(dueTrialNotice(end, ["soon"], at(0.1))).toBe("ended");
    expect(dueTrialNotice(end, ["soon", "ended"], at(1))).toBeNull();
  });
  it("schon lange abgelaufen (altes, verlassenes Testkonto): keine Mail mehr", () => {
    expect(dueTrialNotice(end, [], at(10))).toBe("skip");
  });
});
