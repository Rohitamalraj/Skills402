import { Hono } from "hono";
import { paymentMiddleware } from "@x402/hono";
import { x402ResourceServer } from "@x402/core/server";
import type { RoutesConfig } from "@x402/core/server";
import type { Network } from "@x402/core/types";
import { ExactHederaScheme } from "@x402/hedera/exact/server";
import type { SkillProvider } from "../core/provider.js";
import type { ServerConfig } from "../core/config.js";
import { buildFacilitator } from "../core/facilitator.js";
import { validateRequest, productIdFromPath, priceForProduct } from "../core/catalog.js";
import type { HederaSigner } from "../hedera/client.js";
import { writeAuditEntry } from "../hcs/audit.js";
import { readRegistryEnvelopes, resolveCatalog } from "../hcs/registry.js";
import { createPolicyFirewall } from "../firewall/policy.js";
import type { SpendTracker } from "../firewall/spend-tracker.js";
import { withAttestation, type AttestationDeps } from "../attestation/attest.js";

export interface AppDeps {
  provider: SkillProvider;
  config: ServerConfig;
  signer: HederaSigner;
  tracker: SpendTracker;
  fetchImpl?: typeof fetch;
}

export const createApp = (deps: AppDeps): Hono => {
  const { provider, config, signer, tracker } = deps;
  const fetchImpl = deps.fetchImpl ?? fetch;
  const catalog = provider.catalog();
  const app = new Hono();

  const x402Server = new x402ResourceServer(buildFacilitator(config.facilitatorUrl)).register(
    "hedera:*",
    new ExactHederaScheme(),
  );

  const routes: RoutesConfig = {
    "GET /skills/:id": {
      description: "Pay-per-call financial skill — price and params vary by skill",
      accepts: {
        scheme: "exact",
        network: config.hederaNetwork as Network,
        payTo: config.payToAccount,
        price: (ctx) => priceForProduct(catalog, productIdFromPath(ctx.path)),
        maxTimeoutSeconds: 180,
      },
    },
  };

  const capTinybar = Math.round(Number(config.sessionSpendCapHbar) * 1e8);
  const logToAudit = (entry: Parameters<typeof writeAuditEntry>[2]) =>
    writeAuditEntry(signer, config.auditTopicId, entry).then(() => undefined);

  const firewall = createPolicyFirewall({ catalog, capTinybar, tracker, logEntry: logToAudit });
  const attestationDeps: AttestationDeps = { signer, logEntry: logToAudit };

  app.onError((err, c) => {
    console.error(err);
    return c.json({ error: "Internal server error" }, 500);
  });

  // In-process catalog — always available, no network round trip.
  app.get("/catalog", (c) => c.json({ providerId: provider.id, products: catalog }));

  // Live HCS registry read — the "Registry Reader" component of the
  // architecture, distinct from /catalog: this is what an outside agent
  // would actually discover through, backed by consensus, not this process.
  app.get("/registry", async (c) => {
    const envelopes = await readRegistryEnvelopes(config.hederaNetwork, config.registryTopicId, fetchImpl);
    return c.json({ topicId: config.registryTopicId, skills: resolveCatalog(envelopes) });
  });

  app.use("/skills/:id", async (c, next) => {
    const productId = c.req.param("id");
    const error = validateRequest(catalog, productId, c.req.query());
    if (error) return c.json({ error: error.message }, error.status);
    await next();
  });

  app.use("/skills/*", firewall); // spend cap check — before payment is attempted
  app.use("*", paymentMiddleware(routes, x402Server));

  app.get(
    "/skills/:id",
    withAttestation(attestationDeps, async (c) => {
      const productId = productIdFromPath(c.req.path);
      const params = c.req.query();
      const result = await provider.fetch(productId, params);
      return {
        product: productId,
        params,
        data: result.data,
        asOf: result.asOf,
        providerId: result.providerId,
      };
    }),
  );

  return app;
};
