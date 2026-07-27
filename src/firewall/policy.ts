import type { Context, MiddlewareHandler, Next } from "hono";
import type { SkillProduct } from "../core/provider.js";
import { productIdFromPath, priceForProduct } from "../core/catalog.js";
import type { FirewallLogEntry } from "../hcs/audit.js";
import type { SpendTracker } from "./spend-tracker.js";

export interface PolicyFirewallDeps {
  catalog: SkillProduct[];
  capTinybar: number;
  tracker: SpendTracker;
  logEntry: (entry: FirewallLogEntry) => Promise<void>;
  now?: () => number;
}

// Runs before paymentMiddleware: denies over-cap requests before an agent
// ever pays for them, and only records/logs spend once the downstream
// handler actually returns 200 — the initial 402 challenge round of the x402
// flow must not be double-counted as spend.
export const createPolicyFirewall = (deps: PolicyFirewallDeps): MiddlewareHandler => {
  const now = deps.now ?? (() => Date.now());

  return async (c: Context, next: Next) => {
    const payer = c.req.header("x-agent-account");
    if (!payer) return c.json({ error: "Missing x-agent-account header" }, 400);

    const productId = productIdFromPath(c.req.path);
    const price = priceForProduct(deps.catalog, productId);
    const amountTinybar = Math.round(Number(price.amount)); // priceAtomic is HBAR tinybar in this project

    const currentSpend = deps.tracker.get(payer);
    if (currentSpend + amountTinybar > deps.capTinybar) {
      await deps.logEntry({
        p: "skills402-audit",
        type: "firewall",
        payer,
        decision: "deny",
        reason: "cap_exceeded",
        skillId: productId,
        ts: now(),
      });
      return c.json(
        { error: "Session spend cap exceeded", payer, capTinybar: deps.capTinybar },
        403,
      );
    }

    await next();

    if (c.res.status === 200) {
      deps.tracker.record(payer, amountTinybar);
      await deps.logEntry({
        p: "skills402-audit",
        type: "firewall",
        payer,
        decision: "allow",
        skillId: productId,
        amountTinybar: String(amountTinybar),
        ts: now(),
      });
    }
  };
};
