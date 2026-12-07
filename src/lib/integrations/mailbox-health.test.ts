import { beforeEach, describe, expect, it, vi } from "vitest";
import type { Connection } from "./connections-store";

let stored: Connection;
const saved: Partial<Connection>[] = [];
vi.mock("./connections-store", () => ({
  getConnection: vi.fn(async () => stored),
  saveConnection: vi.fn(async (input: Partial<Connection>) => {
    saved.push(input);
    stored = { ...stored, ...input, metadata: input.metadata ?? stored.metadata } as Connection;
  }),
}));
const notify = vi.fn(async () => {});
vi.mock("@/lib/intake/notify", () => ({ notifyMailboxBroken: (...args: unknown[]) => notify(...(args as [])) }));
vi.mock("@/lib/data", () => ({ getPublicStore: vi.fn(async () => ({})) }));

import { FAILURES_BEFORE_BROKEN, healthyMetadata, recordMailboxFailure } from "./mailbox-health";

describe("Postfach-Störungen", () => {
  beforeEach(() => {
    stored = { companyId: "c1", provider: "gmail", status: "connected", accountEmail: "buero@beispiel.de", metadata: { seenMailIds: ["1"] } } as unknown as Connection;
    saved.length = 0;
    notify.mockClear();
  });

  it("ein kurzer Aussetzer legt das Postfach nicht still", async () => {
    await recordMailboxFailure("c1", "gmail", "Timeout");
    expect(stored.status).toBe("connected");
    expect(stored.metadata.failCount).toBe(1);
    expect(notify).not.toHaveBeenCalled();
  });

  it(`nach ${FAILURES_BEFORE_BROKEN} Fehlschlägen: gestört und genau EINE Mail an den Betrieb`, async () => {
    for (let i = 0; i < FAILURES_BEFORE_BROKEN + 3; i++) await recordMailboxFailure("c1", "gmail", "Authentication failed");
    expect(stored.status).toBe("error");
    expect(notify).toHaveBeenCalledTimes(1);
  });

  it("unlesbare Zugangsdaten: sofort gestört", async () => {
    await recordMailboxFailure("c1", "gmail", "nicht lesbar", { immediate: true });
    expect(stored.status).toBe("error");
    expect(notify).toHaveBeenCalledTimes(1);
  });

  it("nach erfolgreichem Abruf ist der Zähler weg (nächste Störung meldet wieder)", () => {
    expect(healthyMetadata({ seenMailIds: ["1"], failCount: 7, brokenNotified: true, brokenSince: "x" })).toEqual({ seenMailIds: ["1"] });
  });
});
