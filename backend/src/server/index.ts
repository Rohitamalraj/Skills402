import "dotenv/config";
import { serve } from "@hono/node-server";
import { loadConfig, loadOperatorConfig } from "../core/config.js";
import { createSkillProvider } from "../skills/index.js";
import { buildOperatorSigner } from "../hedera/client.js";
import { readAuditEntries, replaySpendFromAudit } from "../hcs/audit.js";
import { SpendTracker } from "../firewall/spend-tracker.js";
import { createApp } from "./app.js";

const ROLLING_WINDOW_MS = 24 * 60 * 60 * 1000;

const config = loadConfig();
const signer = buildOperatorSigner(loadOperatorConfig());
const provider = createSkillProvider(config.hederaNetwork);

// Seed the firewall's spend tracker from the audit topic so a restart
// doesn't silently reset every agent's cap for free (PRD §6.4).
const auditEntries = await readAuditEntries(config.hederaNetwork, config.auditTopicId);
const seededSpend = replaySpendFromAudit(auditEntries, ROLLING_WINDOW_MS, Date.now());
const tracker = new SpendTracker(seededSpend);

const app = createApp({ provider, config, signer, tracker });

serve({ fetch: app.fetch, port: config.port }, (info) => {
  console.log(`Skills402 gateway (provider=${provider.id}) listening on :${info.port}`);
});
