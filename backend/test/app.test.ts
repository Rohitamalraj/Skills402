import { describe, it, expect } from "vitest";
import { createApp } from "../src/server/app.js";
import { createSkillProvider } from "../src/skills/index.js";
import { SpendTracker } from "../src/firewall/spend-tracker.js";
import type { ServerConfig } from "../src/core/config.js";
import type { HederaSigner } from "../src/hedera/client.js";

const config: ServerConfig = {
  hederaNetwork: "hedera:testnet",
  facilitatorUrl: "https://api.testnet.blocky402.com",
  payToAccount: "0.0.1234",
  port: 4021,
  registryTopicId: "0.0.5555",
  auditTopicId: "0.0.6666",
  sessionSpendCapHbar: "1",
};

// Neither route under test reaches attestation/firewall's signer usage, so a
// structural stub is enough — no real Hedera client needed for these offline
// pre-validation / catalog / registry-read tests.
const fakeSigner = { client: {}, operatorId: "0.0.9999", privateKey: {} } as unknown as HederaSigner;

const b64 = (obj: unknown) => Buffer.from(JSON.stringify(obj)).toString("base64");

const buildApp = (fetchImpl?: typeof fetch) =>
  createApp({
    provider: createSkillProvider(config.hederaNetwork),
    config,
    signer: fakeSigner,
    tracker: new SpendTracker(),
    fetchImpl,
  });

describe("resource server pre-validation (offline)", () => {
  it("404 for an unknown skill", async () => {
    const app = buildApp();
    const res = await app.request("/skills/does-not-exist");
    expect(res.status).toBe(404);
  });

  it("400 when a required param is missing", async () => {
    const app = buildApp();
    const res = await app.request("/skills/wallet-risk-score");
    expect(res.status).toBe(400);
  });

  it("serves the in-process catalog without payment", async () => {
    const app = buildApp();
    const res = await app.request("/catalog");
    expect(res.status).toBe(200);
    const body = (await res.json()) as { products: unknown[] };
    expect(body.products.length).toBe(2);
  });

  it("serves the live HCS registry read, resolved to the latest manifest per skill", async () => {
    const fetchImpl = (async () => ({
      ok: true,
      status: 200,
      json: async () => ({
        messages: [
          {
            message: b64({
              p: "skills402-hcs26",
              op: "register",
              skill: { name: "yield-scan", version: "1.0.0" },
              ts: 1,
            }),
          },
        ],
        links: { next: null },
      }),
    })) as unknown as typeof fetch;

    const app = buildApp(fetchImpl);
    const res = await app.request("/registry");
    expect(res.status).toBe(200);
    const body = (await res.json()) as { topicId: string; skills: Array<{ name: string }> };
    expect(body.topicId).toBe("0.0.5555");
    expect(body.skills).toEqual([{ name: "yield-scan", version: "1.0.0", _source: "builtin" }]);
  });
});
