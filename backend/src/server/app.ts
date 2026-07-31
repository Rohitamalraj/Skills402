import { Hono } from "hono";
import { cors } from "hono/cors";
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
import { writeAuditEntry, readAuditEntries } from "../hcs/audit.js";
import {
  readRegistryEnvelopes,
  resolveCatalog,
  resolveCallUrl,
  validatePublishInput,
  buildCommunityManifest,
  buildEnvelope,
  publishToRegistry,
  type PublishSkillInput,
} from "../hcs/registry.js";
import { createPolicyFirewall } from "../firewall/policy.js";
import type { SpendTracker } from "../firewall/spend-tracker.js";
import { withAttestation, type AttestationDeps } from "../attestation/attest.js";
import { invokeSkill, invokeExternalSkill } from "../demo/runDemo.js";
import { runAgentChat } from "../agent/llmAgent.js";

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

  // Read-only demo dashboard (web/) runs on a different port — permissive CORS
  // is fine here since every route it touches is either public read data
  // (mirror-node backed) or the same paid/firewalled flow an outside agent
  // would hit anyway.
  app.use("*", cors());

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

  // Backs the skills page's "call this skill" buttons: runs the exact same
  // discover -> 402 -> pay -> 200/403 flow a real agent would, for exactly
  // one skill, using this server's own agent identity. Not nested under
  // /skills/* so it isn't caught by the firewall/payment middleware above —
  // it's the caller, not the paid resource.
  app.get("/invoke/:id", async (c) => {
    const accountId = process.env.HEDERA_CLIENT_ID;
    const privateKey = process.env.HEDERA_CLIENT_KEY;
    if (!accountId || !privateKey) {
      return c.json({ status: 500, body: { error: "Agent credentials not configured on the server" } });
    }

    const skillId = c.req.param("id");
    const params: Record<string, string> = { ...c.req.query() };
    if (skillId === "wallet-risk-score" && !params.accountId) {
      params.accountId = accountId;
    }

    const serverUrl = `http://localhost:${config.port}`;
    const result = await invokeSkill({ accountId, privateKey, serverUrl, skillId, params });
    return c.json(result);
  });

  // The real autonomous-agent entry point: an LLM (Gemini) reads the user's
  // free-text goal, decides for itself whether/which paid skill(s) to call,
  // and each decision it makes triggers a real x402 payment via invokeSkill
  // above — this is not a canned demo script picking a fixed skill.
  app.post("/agent/chat", async (c) => {
    const accountId = process.env.HEDERA_CLIENT_ID;
    const privateKey = process.env.HEDERA_CLIENT_KEY;
    if (!accountId || !privateKey) {
      return c.json({ error: "Agent credentials not configured on the server" }, 500);
    }

    const { message } = await c.req.json<{ message?: string }>().catch(() => ({ message: undefined }));
    if (!message || !message.trim()) return c.json({ error: "Missing message" }, 400);

    try {
      const serverUrl = `http://localhost:${config.port}`;
      const result = await runAgentChat({ message, catalog, accountId, privateKey, serverUrl });
      return c.json(result);
    } catch (err) {
      const msg = err instanceof Error ? err.message : "Agent chat failed";
      return c.json({ error: msg }, msg.includes("GEMINI_API_KEY") ? 500 : 502);
    }
  });

  // Marketplace: anyone can list their own skill server here — publishing
  // only ever writes a manifest to the registry topic, it never runs
  // third-party code on this gateway. Reachability + schema are checked;
  // nothing else is vetted (see commerce._note on the resulting manifest).
  app.post("/registry/publish", async (c) => {
    const raw = await c.req.json<Partial<PublishSkillInput>>().catch(() => ({}) as Partial<PublishSkillInput>);
    const reservedNames = new Set(catalog.map((p) => p.id));
    const validation = validatePublishInput(raw, reservedNames);
    if (!validation.ok) return c.json({ error: validation.error }, 400);

    try {
      await fetchImpl(validation.input.endpointUrl, { method: "GET", signal: AbortSignal.timeout(5000) });
    } catch {
      return c.json(
        { error: `Could not reach ${validation.input.endpointUrl} — make sure it's publicly running` },
        400,
      );
    }

    const manifest = buildCommunityManifest(validation.input);
    const { transactionId } = await publishToRegistry(
      signer,
      config.registryTopicId,
      buildEnvelope("register", manifest, Date.now(), "community"),
    );
    return c.json({ ok: true, transactionId, manifest });
  });

  // Calls a marketplace (third-party) skill directly, paying it from this
  // gateway's own agent identity. Only ever dispatches to a URL that's
  // actually a live registry entry — never an arbitrary caller-supplied
  // target — so this can't be used as an open fetch proxy.
  app.post("/invoke-external", async (c) => {
    const accountId = process.env.HEDERA_CLIENT_ID;
    const privateKey = process.env.HEDERA_CLIENT_KEY;
    if (!accountId || !privateKey) {
      return c.json({ error: "Agent credentials not configured on the server" }, 500);
    }

    const { url, params } = await c.req
      .json<{ url?: string; params?: Record<string, string> }>()
      .catch(() => ({ url: undefined, params: undefined }));
    if (!url) return c.json({ error: "Missing url" }, 400);

    const envelopes = await readRegistryEnvelopes(config.hederaNetwork, config.registryTopicId, fetchImpl);
    const registeredUrls = new Set(
      resolveCatalog(envelopes)
        .map(resolveCallUrl)
        .filter((u): u is string => !!u),
    );
    if (!registeredUrls.has(url)) {
      return c.json({ error: "This URL is not a registered marketplace skill" }, 403);
    }

    const result = await invokeExternalSkill({ accountId, privateKey, url, params });
    return c.json(result);
  });

  // Dashboard data: every number here is derived live from the audit topic
  // (real firewall allow/deny + attestation entries) — nothing is tracked in
  // a local database, so a restart or a second gateway instance can't drift
  // from what's actually on-chain.
  app.get("/stats", async (c) => {
    const entries = await readAuditEntries(config.hederaNetwork, config.auditTopicId, fetchImpl);

    let totalRevenueTinybar = 0;
    let totalCalls = 0;
    let totalDenied = 0;
    let totalAttestations = 0;
    const perSkill = new Map<string, { calls: number; revenueTinybar: number }>();

    for (const e of entries) {
      if (e.type === "firewall") {
        if (e.decision === "allow") {
          const amount = Number(e.amountTinybar ?? "0");
          totalRevenueTinybar += amount;
          totalCalls += 1;
          const skillId = e.skillId ?? "unknown";
          const cur = perSkill.get(skillId) ?? { calls: 0, revenueTinybar: 0 };
          cur.calls += 1;
          cur.revenueTinybar += amount;
          perSkill.set(skillId, cur);
        } else {
          totalDenied += 1;
        }
      } else if (e.type === "attestation") {
        totalAttestations += 1;
      }
    }

    const bySkill = [...perSkill.entries()]
      .map(([skillId, v]) => ({ skillId, calls: v.calls, revenueTinybar: String(v.revenueTinybar) }))
      .sort((a, b) => Number(b.revenueTinybar) - Number(a.revenueTinybar));

    const recent = entries
      .slice()
      .sort((a, b) => b.ts - a.ts)
      .slice(0, 25);

    return c.json({
      totalRevenueTinybar: String(totalRevenueTinybar),
      totalCalls,
      totalDenied,
      totalAttestations,
      bySkill,
      recent,
    });
  });

  return app;
};
