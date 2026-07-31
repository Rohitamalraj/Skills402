// Live client: an autonomous agent that discovers a skill via the HCS
// registry, gets 402'd, delegates signing, pays, and receives data — then
// deliberately runs past the session spend cap to show the firewall deny.
// Thin console-printing wrapper over src/demo/runDemo.ts, which the web UI's
// SSE route (GET /demo/stream) also drives off of.

import "dotenv/config";
import { runDemo, type DemoEvent } from "../src/demo/runDemo.js";

const required = (name: string): string => {
  const value = process.env[name];
  if (!value) throw new Error(`Missing required env var: ${name}`);
  return value;
};

const accountId = required("HEDERA_CLIENT_ID");
const privateKey = required("HEDERA_CLIENT_KEY");
const serverUrl = process.env.SERVER_URL ?? "http://localhost:4021";

const sectionForLabel: Record<string, string> = {
  "yield-scan": "\n=== 2. Pay for yield-scan (402 -> sign -> pay -> 200 + attestation) ===",
  "wallet-risk-score": "\n=== 3. Pay for wallet-risk-score ===",
  "yield-scan (over cap)": "\n=== 4. Trigger the session spend firewall (repeat calls past the cap) ===",
};
const announced = new Set<string>();

const onEvent = (event: DemoEvent): void => {
  switch (event.type) {
    case "registry":
      console.log("=== 1. Discover skills via the live HCS registry ===");
      console.log(JSON.stringify({ topicId: event.topicId, skills: event.skills }, null, 2));
      break;
    case "call-start": {
      const section = sectionForLabel[event.label];
      if (section && !announced.has(event.label)) {
        console.log(section);
        announced.add(event.label);
      }
      console.log(`\n-> GET ${serverUrl}${event.path}`);
      break;
    }
    case "call-result":
      console.log(`<- HTTP ${event.status}`);
      console.log("body:", JSON.stringify(event.body, null, 2));
      if (event.settlement) {
        console.log("settlement:", event.settlement);
        console.log(`  https://hashscan.io/testnet/transaction/${event.settlement.transaction}`);
      }
      break;
    case "firewall-deny":
      console.log(`<- HTTP 403`);
      console.log("body:", JSON.stringify(event.body, null, 2));
      console.log(`\nCap exceeded — firewall denied before any payment was attempted.`);
      break;
    case "done":
      console.log("\n=== done ===");
      break;
    case "error":
      console.error("demo error:", event.message);
      break;
  }
};

await runDemo({ accountId, privateKey, serverUrl, onEvent });
