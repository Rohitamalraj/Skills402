import { describe, it, expect, vi } from "vitest";
import { readRegistryEnvelopes, resolveCatalog, buildEnvelope, type RegistryEnvelope } from "../src/hcs/registry.js";

const b64 = (obj: unknown) => Buffer.from(JSON.stringify(obj)).toString("base64");

describe("readRegistryEnvelopes", () => {
  it("filters out messages that aren't skills402-hcs26 envelopes", async () => {
    const fetchImpl = vi.fn().mockResolvedValue({
      ok: true,
      json: async () => ({
        messages: [
          { message: b64({ p: "some-other-protocol", foo: "bar" }) },
          { message: b64(buildEnvelope("register", { name: "yield-scan", version: "1.0.0" }, 1, "builtin")) },
        ],
        links: { next: null },
      }),
    });

    const envelopes = await readRegistryEnvelopes("hedera:testnet", "0.0.123", fetchImpl as unknown as typeof fetch);
    expect(envelopes).toHaveLength(1);
    expect(envelopes[0]?.skill.name).toBe("yield-scan");
  });
});

describe("resolveCatalog", () => {
  it("keeps only the latest manifest per name@version, in consensus order", () => {
    const envelopes: RegistryEnvelope[] = [
      buildEnvelope("register", { name: "yield-scan", version: "1.0.0", description: "v1" }, 1, "builtin"),
      buildEnvelope("update", { name: "yield-scan", version: "1.0.0", description: "v1-fixed" }, 2, "builtin"),
      buildEnvelope("register", { name: "wallet-risk-score", version: "1.0.0", description: "wrs" }, 3, "builtin"),
    ];

    const catalog = resolveCatalog(envelopes);
    expect(catalog).toHaveLength(2);
    const yieldScan = catalog.find((s) => s.name === "yield-scan");
    expect(yieldScan?.description).toBe("v1-fixed");
  });
});
