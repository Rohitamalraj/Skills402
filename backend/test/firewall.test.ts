import { describe, it, expect, vi } from "vitest";
import { createPolicyFirewall, type PolicyFirewallDeps } from "../src/firewall/policy.js";
import { SpendTracker } from "../src/firewall/spend-tracker.js";
import type { SkillProduct } from "../src/core/provider.js";

const CATALOG: SkillProduct[] = [
  { id: "yield-scan", description: "d", asset: "HBAR", priceAtomic: "1000000", paramsSchema: {} },
];

const fakeContext = (path: string, agentAccount: string | undefined, resStatus = 402) => ({
  req: {
    path,
    header: (name: string) => (name === "x-agent-account" ? agentAccount : undefined),
  },
  res: { status: resStatus },
  json: vi.fn((body: unknown, status?: number) => ({ body, status })),
});

describe("createPolicyFirewall", () => {
  const buildDeps = (overrides: Partial<PolicyFirewallDeps> = {}): PolicyFirewallDeps => ({
    catalog: CATALOG,
    capTinybar: 1_000_000, // exactly one yield-scan call
    tracker: new SpendTracker(),
    logEntry: vi.fn().mockResolvedValue(undefined),
    now: () => 1000,
    ...overrides,
  });

  it("400s when x-agent-account header is missing", async () => {
    const deps = buildDeps();
    const firewall = createPolicyFirewall(deps);
    const c = fakeContext("/skills/yield-scan", undefined);
    const next = vi.fn();

    const result = await firewall(c as never, next);
    expect(result).toEqual({ body: { error: expect.any(String) }, status: 400 });
    expect(next).not.toHaveBeenCalled();
  });

  it("denies with 403 and logs before calling next() when the cap would be exceeded", async () => {
    const tracker = new SpendTracker(new Map([["0.0.111", 1_000_000]]));
    const logEntry = vi.fn().mockResolvedValue(undefined);
    const deps = buildDeps({ tracker, logEntry });
    const firewall = createPolicyFirewall(deps);
    const c = fakeContext("/skills/yield-scan", "0.0.111");
    const next = vi.fn();

    const result = await firewall(c as never, next);

    expect(next).not.toHaveBeenCalled();
    expect((result as { status: number }).status).toBe(403);
    expect(logEntry).toHaveBeenCalledWith(
      expect.objectContaining({ decision: "deny", reason: "cap_exceeded", payer: "0.0.111" }),
    );
  });

  it("allows, calls next(), but does not record spend when the round only produced a 402 challenge", async () => {
    const tracker = new SpendTracker();
    const logEntry = vi.fn().mockResolvedValue(undefined);
    const deps = buildDeps({ tracker, logEntry });
    const firewall = createPolicyFirewall(deps);
    const c = fakeContext("/skills/yield-scan", "0.0.222", 402);
    const next = vi.fn().mockResolvedValue(undefined);

    await firewall(c as never, next);

    expect(next).toHaveBeenCalledTimes(1);
    expect(tracker.get("0.0.222")).toBe(0);
    expect(logEntry).not.toHaveBeenCalled();
  });

  it("records spend and logs allow once the downstream handler returns 200", async () => {
    const tracker = new SpendTracker();
    const logEntry = vi.fn().mockResolvedValue(undefined);
    const deps = buildDeps({ tracker, logEntry });
    const firewall = createPolicyFirewall(deps);
    const c = fakeContext("/skills/yield-scan", "0.0.333", 200);
    const next = vi.fn().mockResolvedValue(undefined);

    await firewall(c as never, next);

    expect(tracker.get("0.0.333")).toBe(1_000_000);
    expect(logEntry).toHaveBeenCalledWith(
      expect.objectContaining({ decision: "allow", payer: "0.0.333", amountTinybar: "1000000" }),
    );
  });
});
