import { describe, it, expect, vi } from "vitest";
import { readAuditEntries, replaySpendFromAudit, type AuditLogEntry } from "../src/hcs/audit.js";

const b64 = (obj: unknown) => Buffer.from(JSON.stringify(obj)).toString("base64");

describe("readAuditEntries", () => {
  it("filters out messages that aren't skills402-audit entries", async () => {
    const fetchImpl = vi.fn().mockResolvedValue({
      ok: true,
      json: async () => ({
        messages: [
          { message: b64({ p: "unrelated" }) },
          {
            message: b64({
              p: "skills402-audit",
              type: "firewall",
              payer: "0.0.111",
              decision: "allow",
              amountTinybar: "1000000",
              ts: 1,
            }),
          },
        ],
        links: { next: null },
      }),
    });

    const entries = await readAuditEntries("hedera:testnet", "0.0.999", fetchImpl as unknown as typeof fetch);
    expect(entries).toHaveLength(1);
  });
});

describe("replaySpendFromAudit", () => {
  const allow = (payer: string, amountTinybar: string, ts: number): AuditLogEntry => ({
    p: "skills402-audit",
    type: "firewall",
    payer,
    decision: "allow",
    amountTinybar,
    ts,
  });

  const deny = (payer: string, ts: number): AuditLogEntry => ({
    p: "skills402-audit",
    type: "firewall",
    payer,
    decision: "deny",
    reason: "cap_exceeded",
    ts,
  });

  it("sums allow-decision spend per payer within the rolling window", () => {
    const now = 100_000;
    const windowMs = 24 * 60 * 60 * 1000;
    const entries = [allow("0.0.1", "1000000", now - 1000), allow("0.0.1", "2000000", now - 2000)];
    const spend = replaySpendFromAudit(entries, windowMs, now);
    expect(spend.get("0.0.1")).toBe(3_000_000);
  });

  it("ignores deny entries", () => {
    const now = 100_000;
    const windowMs = 24 * 60 * 60 * 1000;
    const spend = replaySpendFromAudit([deny("0.0.1", now - 1000)], windowMs, now);
    expect(spend.get("0.0.1")).toBeUndefined();
  });

  it("ignores entries outside the rolling window", () => {
    const now = 24 * 60 * 60 * 1000 * 3; // day 3
    const windowMs = 24 * 60 * 60 * 1000; // 1 day
    const entries = [allow("0.0.1", "1000000", 0)]; // day 0 — outside a 1-day window from day 3
    const spend = replaySpendFromAudit(entries, windowMs, now);
    expect(spend.get("0.0.1")).toBeUndefined();
  });
});
