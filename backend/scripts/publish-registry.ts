// Publishes both skill manifests to REGISTRY_TOPIC_ID as HCS-26-informed
// register messages. The checked-in manifest.json files carry placeholder
// account/topic ids ("0.0.xxxxx") — this script fills in the real, live
// values from config/operator at publish time so no real ids sit in git.

import "dotenv/config";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";
import { loadConfig, loadOperatorConfig } from "../src/core/config.js";
import { buildOperatorSigner } from "../src/hedera/client.js";
import { buildEnvelope, publishToRegistry, type SkillManifest } from "../src/hcs/registry.js";

const __dirname = dirname(fileURLToPath(import.meta.url));

const config = loadConfig();
const signer = buildOperatorSigner(loadOperatorConfig());

interface Skills402Manifest extends SkillManifest {
  commerce: { payTo: string; [key: string]: unknown };
  compliance: { publisher_account_id: string; audit_topic_id: string; [key: string]: unknown };
}

const loadManifest = (relativePath: string): Skills402Manifest => {
  const raw = readFileSync(join(__dirname, "..", "src", "skills", relativePath), "utf-8");
  const manifest = JSON.parse(raw) as Skills402Manifest;
  manifest.commerce.payTo = config.payToAccount;
  manifest.compliance.publisher_account_id = signer.operatorId;
  manifest.compliance.audit_topic_id = config.auditTopicId;
  return manifest;
};

const manifests = [
  loadManifest("yield-scan/manifest.json"),
  loadManifest("wallet-risk-score/manifest.json"),
];

for (const manifest of manifests) {
  const envelope = buildEnvelope("register", manifest, Date.now(), "builtin");
  const { transactionId } = await publishToRegistry(signer, config.registryTopicId, envelope);
  console.log(`Published ${manifest.name}@${manifest.version} -> tx ${transactionId}`);
  console.log(`  https://hashscan.io/testnet/transaction/${transactionId}`);
}

console.log(`\nRegistry topic: https://hashscan.io/testnet/topic/${config.registryTopicId}`);
