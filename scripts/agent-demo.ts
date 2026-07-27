// Live client: an autonomous agent that discovers a skill via the HCS
// registry, gets 402'd, delegates signing, pays, and receives data — then
// deliberately runs past the session spend cap to show the firewall deny.
// Adapted from the reference repo's scripts/e2e-pay.ts.

import "dotenv/config";
import { wrapFetchWithPayment } from "@x402/fetch";
import { createClientHederaSigner, PrivateKey as HederaPrivateKey } from "@x402/hedera";
import { ExactHederaScheme } from "@x402/hedera/exact/client";
import { x402Client, x402HTTPClient } from "@x402/core/client";

const required = (name: string): string => {
  const value = process.env[name];
  if (!value) throw new Error(`Missing required env var: ${name}`);
  return value;
};

const accountId = required("HEDERA_CLIENT_ID");
const privateKey = required("HEDERA_CLIENT_KEY");
const serverUrl = process.env.SERVER_URL ?? "http://localhost:4021";

// Note: fromStringECDSA matches Hedera Portal default accounts.
// If your account key is ED25519, switch to HederaPrivateKey.fromStringED25519.
const signer = createClientHederaSigner(accountId, HederaPrivateKey.fromStringECDSA(privateKey), {
  network: "hedera:testnet",
});

const client = new x402Client().register("hedera:*", new ExactHederaScheme(signer));
const fetchWithPayment = wrapFetchWithPayment(fetch, client);
const httpClient = new x402HTTPClient(client);

const callSkill = async (path: string): Promise<{ status: number; body: unknown }> => {
  const url = `${serverUrl}${path}`;
  console.log(`\n-> GET ${url}`);
  const res = await fetchWithPayment(url, { headers: { "x-agent-account": accountId } });
  console.log(`<- HTTP ${res.status}`);

  const body = await res.json();
  console.log("body:", JSON.stringify(body, null, 2));

  if (res.status === 200) {
    const settlement = httpClient.getPaymentSettleResponse((name) => res.headers.get(name));
    if (settlement) {
      console.log("settlement:", {
        success: settlement.success,
        transaction: settlement.transaction,
        payer: settlement.payer,
      });
      console.log(`  https://hashscan.io/testnet/transaction/${settlement.transaction}`);
    }
  }

  return { status: res.status, body };
};

console.log("=== 1. Discover skills via the live HCS registry ===");
const registryRes = await fetch(`${serverUrl}/registry`);
console.log(JSON.stringify(await registryRes.json(), null, 2));

console.log("\n=== 2. Pay for yield-scan (402 -> sign -> pay -> 200 + attestation) ===");
await callSkill("/skills/yield-scan");

console.log("\n=== 3. Pay for wallet-risk-score ===");
await callSkill(`/skills/wallet-risk-score?accountId=${accountId}`);

console.log("\n=== 4. Trigger the session spend firewall (repeat calls past the cap) ===");
for (let i = 0; i < 10; i++) {
  const { status } = await callSkill("/skills/yield-scan");
  if (status === 403) {
    console.log(`\nCap exceeded after ${i + 1} further call(s) — firewall denied before any payment was attempted.`);
    break;
  }
}
