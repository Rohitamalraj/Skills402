# Skills402

A finance-native agent skill exchange, built on Hedera x402.

Pay-per-call **financial** skills for AI agents, discoverable over Hedera Consensus
Service (HCS) and paid for per-call via x402. Every call also produces a signed
compliance claim and passes through a session-level spend firewall — both logged
to HCS. Testnet only.

Forked from the bounty's own reference architecture (`matevszm/x402-hedera-example`),
which already implements the x402 + Hedera + Hono wiring; this repo adds the
registry, firewall, and attestation layers around it.

## Architecture

```
Consuming agent
  │  1. discover
  ▼
GET /registry ──────────────► HCS Registry Topic (Mirror Node read)
  │  2. GET /skills/:id
  ▼
Session Policy Firewall  (spend cap check, logs allow/deny to HCS Audit Topic)
  │
  ▼
x402 paymentMiddleware  (402 → sign → pay → settle, Hedera testnet)
  │
  ▼
Skill handler (yield-scan | wallet-risk-score)
  │
  ▼
Compliance Attestation v1  (signed claim, hash logged to HCS Audit Topic)
  │  3. 200 + data + claim
  ▼
Consuming agent
```

- **Registry** (`src/hcs/registry.ts`) — skill manifests published to and read from
  an HCS topic. Schema-*informed* by HCS-26 ("Decentralized Agent Skills Registry"),
  simplified to a single topic with inline manifests rather than the full
  directory → version-registry → HCS-1-manifest graph — see [Known v1
  limitations](#known-v1-limitations).
- **Session Policy Firewall** (`src/firewall/`) — middleware that runs *before*
  `paymentMiddleware`: checks a per-agent rolling spend cap, denies with a 403
  before any payment is attempted if exceeded, and logs every allow/deny
  decision to the audit topic.
- **Compliance Attestation v1** (`src/attestation/attest.ts`) — every skill
  response includes a small signed JSON claim (skill id, output hash, policy
  checks passed, timestamp), signed with the operator's Hedera key, with a
  hash of the claim logged to the audit topic. A real cryptographic property
  (signature + consensus timestamp) — not a ZK proof. See roadmap below.
- **Skills** (`src/skills/`) — two real, must-ship skills (see [Catalog](#catalog)).

## Setup

Requires Node.js ≥20.

1. `npm install`
2. Copy `.env.example` to `.env`.
3. Fund a Hedera testnet operator account (portal.hedera.com/faucet) and set
   `HEDERA_OPERATOR_ID` / `HEDERA_OPERATOR_KEY` — this is the gateway's own
   signer for HCS writes + attestation signing, **not** a payment key.
4. Set `PAY_TO_ACCOUNT` to the account that should receive skill payments.
5. Create the registry + audit topics: `npm run create-topics`, then copy the
   printed `REGISTRY_TOPIC_ID` / `AUDIT_TOPIC_ID` into `.env`.
6. Publish the skill manifests: `npm run publish-registry`.
7. Start the server: `npm run dev` (listens on `:4021`).
8. Fund a *separate* testnet account for the demo agent and set
   `HEDERA_CLIENT_ID` / `HEDERA_CLIENT_KEY`, then run `npm run agent-demo` for
   the full discover → 402 → pay → 200 → firewall-deny flow.

## Catalog

| skill | what it does | data source | price |
|---|---|---|---|
| `yield-scan` | Ranks stablecoin/DeFi lending yields across protocols | DefiLlama public yields endpoint | 0.01 HBAR |
| `wallet-risk-score` | Scores a Hedera account (age, tx history, token associations) with a transparent weighted rule set — not ML | Hedera testnet Mirror Node REST API directly | 0.02 HBAR |

`GET /catalog` — in-process catalog, no payment required.
`GET /registry` — live read from the HCS registry topic via Mirror Node (the
actual discovery path an outside agent would use).
`GET /skills/:id` — the paid skill call (x402 `exact` scheme, `hedera:testnet`).

## Commands

- `npm run dev` / `npm start` — run the server (hot reload / single run)
- `npm test` — offline unit + contract tests (no network credentials required)
- `npm run typecheck` — `tsc --noEmit`
- `npm run create-topics` — one-off: create the registry + audit HCS topics
- `npm run publish-registry` — publish both skill manifests to the registry topic
- `npm run agent-demo` — live end-to-end agent flow against a running server

## Live on testnet

Real Hedera testnet consensus + settlement, from an actual `npm run agent-demo` run:

- **Registry topic** (`0.0.9770763`) — both skill manifests published:
  [hashscan.io/testnet/topic/0.0.9770763](https://hashscan.io/testnet/topic/0.0.9770763)
- **Audit topic** (`0.0.9770764`) — firewall allow/deny + attestation log entries:
  [hashscan.io/testnet/topic/0.0.9770764](https://hashscan.io/testnet/topic/0.0.9770764)
- **`yield-scan` settlement**:
  [hashscan.io/testnet/transaction/0.0.7162784-1785130799-677459506](https://hashscan.io/testnet/transaction/0.0.7162784-1785130799-677459506)
- **`wallet-risk-score` settlement**:
  [hashscan.io/testnet/transaction/0.0.7162784-1785130818-944742109](https://hashscan.io/testnet/transaction/0.0.7162784-1785130818-944742109)
- **Firewall deny** — the demo agent's next call after these two was denied with
  HTTP 403 (`"Session spend cap exceeded"`) before any payment was attempted,
  and logged as a `deny` entry on the audit topic above.

## Known v1 limitations

- **Single-topic registry, not full HCS-26.** No TypeScript client exists yet
  for HCS-26 (confirmed against Hashgraph Online's own docs — only Go/Python),
  and real HCS-26 publishing goes through a hosted Registry Broker service.
  This repo implements a single-topic registry with an envelope *informed by*
  the real directory → version → manifest pattern, not a claim of spec
  compliance. Full compliance is a roadmap item.
- **Compliance attestation is a signed claim, not a ZK proof.** Real signature
  + consensus timestamp; no ZK circuits. Labeled "v1" throughout.
- **Spend firewall is a deterministic cap check, not ML-based anomaly
  detection**, and doesn't decay within its rolling window once seeded at
  boot — good enough for a demo session, not a production spend policy.
- **Settle runs after the 200 response** (inherited from the reference
  architecture): a verify-pass / settle-fail race means data could be
  delivered without payment landing. Accepted for testnet.
- **One operator key** signs both HCS writes and attestation claims — a
  documented testnet simplification, never the agent's payer key.
- **No production key custody** (HSM/MPC) — testnet hot keys only.
- **No mainnet deployment** — testnet only, per bounty rules.

## Roadmap

- Real ZK compliance predicates, replacing the v1 signed claim.
- Full HCS-26/HCS-25 compliance via the actual Hashgraph Online Registry Broker.
- FHE / confidential execution, pending a confirmed Hedera integration.
- Bonded/slashable skill publishing (stake collateral tied to attestation accuracy).
