// One-off: creates the REGISTRY_TOPIC_ID and AUDIT_TOPIC_ID HCS topics on
// Hedera testnet using the operator account, then prints them for .env.
// Run once per environment — re-running creates new (duplicate) topics.

import "dotenv/config";
import { TopicCreateTransaction } from "@hashgraph/sdk";
import { buildOperatorSigner } from "../src/hedera/client.js";
import { loadOperatorConfig } from "../src/core/config.js";

const signer = buildOperatorSigner(loadOperatorConfig());

const createTopic = async (memo: string): Promise<string> => {
  const tx = await new TopicCreateTransaction().setTopicMemo(memo).execute(signer.client);
  const receipt = await tx.getReceipt(signer.client);
  if (!receipt.topicId) throw new Error(`Topic creation for "${memo}" did not return a topic id`);
  return receipt.topicId.toString();
};

console.log("Creating Skills402 registry + audit HCS topics on testnet...");
const registryTopicId = await createTopic("Skills402 skill registry (HCS-26-informed)");
const auditTopicId = await createTopic("Skills402 audit log (firewall decisions + attestation hashes)");

console.log("\nAdd these to your .env:\n");
console.log(`REGISTRY_TOPIC_ID=${registryTopicId}`);
console.log(`AUDIT_TOPIC_ID=${auditTopicId}`);
console.log("\nHashScan:");
console.log(`  https://hashscan.io/testnet/topic/${registryTopicId}`);
console.log(`  https://hashscan.io/testnet/topic/${auditTopicId}`);
