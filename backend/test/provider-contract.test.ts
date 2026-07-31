import { describe, it, expect, vi } from "vitest";
import type { SkillProvider } from "../src/core/provider.js";
import { YieldScanProvider } from "../src/skills/yield-scan/provider.js";
import { WalletRiskScoreProvider } from "../src/skills/wallet-risk-score/provider.js";

const jsonResponse = (body: unknown) => ({ ok: true, status: 200, json: async () => body });

const fakeYieldFetch = vi.fn().mockResolvedValue(
  jsonResponse({
    status: "success",
    data: [
      { chain: "Ethereum", project: "aave-v3", symbol: "USDC", tvlUsd: 5_000_000, apy: 4.2, apyBase: 4.2, apyReward: null, stablecoin: true, pool: "p1" },
      { chain: "Ethereum", project: "lido", symbol: "STETH", tvlUsd: 17_000_000, apy: 2.1, apyBase: 2.1, apyReward: null, stablecoin: false, pool: "p2" },
    ],
  }),
);

const fakeWalletRiskFetch = vi
  .fn()
  .mockResolvedValueOnce(
    jsonResponse({
      created_timestamp: "1706812520.644859498",
      deleted: false,
      balance: { balance: 100, tokens: [{ token_id: "0.0.1" }] },
    }),
  )
  .mockResolvedValueOnce(jsonResponse({ transactions: [{}, {}, {}] }));

const runProviderContract = (
  name: string,
  makeProvider: () => SkillProvider,
  paramsFor: (id: string) => Record<string, string>,
) => {
  describe(`SkillProvider contract: ${name}`, () => {
    it("exposes a stable id", () => {
      expect(makeProvider().id).toBeTruthy();
    });

    it("returns a valid catalog", () => {
      const catalog = makeProvider().catalog();
      expect(catalog.length).toBeGreaterThan(0);
      for (const p of catalog) {
        expect(p.id).toBeTruthy();
        expect(p.description).toBeTruthy();
        expect(p.asset).toBe("0.0.0");
        expect(p.priceAtomic).toMatch(/^\d+$/);
        expect(typeof p.paramsSchema).toBe("object");
      }
    });

    it("fetches a SkillResult for every catalog product with valid params", async () => {
      const provider = makeProvider();
      for (const product of provider.catalog()) {
        const result = await provider.fetch(product.id, paramsFor(product.id));
        expect(result.data).toBeDefined();
        expect(Number.isNaN(Date.parse(result.asOf))).toBe(false);
        expect(result.providerId).toBe(provider.id);
      }
    });

    it("rejects an unknown product", async () => {
      await expect(makeProvider().fetch("does-not-exist", {})).rejects.toThrow();
    });
  });
};

runProviderContract(
  "YieldScanProvider",
  () => new YieldScanProvider(fakeYieldFetch as unknown as typeof fetch),
  () => ({}),
);

runProviderContract(
  "WalletRiskScoreProvider",
  () => new WalletRiskScoreProvider("hedera:testnet", fakeWalletRiskFetch as unknown as typeof fetch),
  () => ({ accountId: "0.0.1234" }),
);
