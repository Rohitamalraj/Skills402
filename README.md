# Skills402 — A Finance-Native Skill Marketplace for Autonomous Agents

> **Pay-per-call financial skills, discoverable on-chain via Hedera Consensus Service, paid for in real HBAR via x402, firewalled by a spend cap, and signed with a compliance attestation — callable by a script, a real LLM, or a third party's own skill server.**

---

## The Problem in One Sentence

Agents that can reason have nowhere trustworthy to *transact* — most "agent tool" ecosystems are either a closed list of first-party functions, or an open HTTP call with no metering, no spend limit, no audit trail, and no way for a stranger to list their own paid capability.

---

## Three Layers of the Problem

### 1. Tools, not commerce
Function-calling frameworks give an LLM a fixed toolbox wired in by the app developer. There's no notion of *paying* per call, no price discovery, and no way for someone outside that codebase to publish a new capability the agent could use.

### 2. No spend boundary
Give an autonomous agent a wallet and a goal, and the only thing standing between it and unbounded spend is whatever ad-hoc code the developer remembered to write that day — usually nothing, checked nowhere, logged nowhere.

### 3. No compliance trail
When an agent pays for data and acts on it, nothing ties the payment to *what was actually returned* or *who approved the policy check*. If a regulator, auditor, or just a suspicious user asks "prove this agent didn't overspend and got what it paid for," there's usually no answer.

---

## The Solution — Skills402

Skills402 wires all four pieces together around the [x402](https://github.com/coinbase/x402) payment protocol on Hedera testnet, and treats each as real middleware, not a diagram:

```
Consuming agent (script, LLM, or third party)
  │  1. discover
  ▼
GET /registry ───────────────► HCS Registry Topic (Mirror Node read)
  │  2. GET /skills/:id
  ▼
Session Policy Firewall   (spend cap check, logs allow/deny to HCS Audit Topic)
  │
  ▼
x402 paymentMiddleware    (402 → sign → pay → settle, Hedera testnet)
  │
  ▼
Skill handler (yield-scan | wallet-risk-score | any registered marketplace skill)
  │
  ▼
Compliance Attestation v1  (signed claim, hash logged to HCS Audit Topic)
  │  3. 200 + data + claim
  ▼
Consuming agent
```

Every one of these four layers is enforced in code the request actually passes through — not just documented behavior:

- **HCS Registry** (`backend/src/hcs/registry.ts`) — skill manifests published to and read from an HCS topic, schema-*informed* by HCS-26 ("Decentralized Agent Skills Registry"), simplified to a single topic with inline manifests. `GET /registry` reads live from the Mirror Node, not a local cache.
- **Session Policy Firewall** (`backend/src/firewall/`) — middleware that runs *before* `paymentMiddleware`: checks a per-agent rolling spend cap, denies with 403 before any payment is attempted if exceeded, and logs every allow/deny decision to the audit topic.
- **x402 Payment** — 402 challenge → agent signs → retry → settle, real Hedera testnet consensus, real transaction id.
- **Compliance Attestation v1** (`backend/src/attestation/attest.ts`) — every skill response includes a signed JSON claim (skill id, output hash, policy checks passed, timestamp), signed with the operator's Hedera key; a hash of the claim is logged to the audit topic.

On top of that base, three ways to actually *use* it:

1. **Fixed calls** — a "CALL SKILL" button that runs exactly one skill with exactly the params you give it.
2. **A real autonomous agent** — a Gemini-backed LLM that reads a free-text goal, decides for itself which skill(s) to call (if any), pays for them for real, and reasons over the returned data to answer.
3. **A marketplace** — anyone can list their own skill server (their own price, their own payout account) by publishing a manifest to the registry topic; any of the above callers can then discover and pay it directly.

---

## What Makes Skills402 Different

| | Fixed first-party tools | Raw x402 demo | Skills402 |
|---|---|---|---|
| Pay-per-call metering | ❌ | ✅ | ✅ |
| On-chain discovery (not hardcoded) | ❌ | ❌ | ✅ HCS registry, Mirror Node read |
| Per-agent spend firewall | ❌ | ❌ | ✅ enforced before payment is attempted |
| Signed compliance attestation | ❌ | ❌ | ✅ per call, hash logged to HCS |
| Real LLM decides what to call | ❌ (developer wires tools in) | n/a | ✅ Gemini tool-calling over the live catalog |
| Third parties can list their own skill | ❌ | ❌ | ✅ `/registry/publish`, no code runs on our infra |

---

## Technical Architecture

### System Overview

```
┌──────────────────────────── Browser (Next.js) ─────────────────────────────┐
│  Skills section    — fixed "CALL SKILL" buttons -> GET /invoke/:id          │
│  Autonomous Agent  — chat box -> POST /agent/chat (Gemini decides & pays)   │
│  Registry section  — live catalog + "PUBLISH YOUR SKILL" form               │
│                       -> POST /registry/publish, POST /invoke-external      │
└───────────────────────────────────┬─────────────────────────────────────────┘
                                     │
                                     ▼
┌──────────────────────────── Hono gateway (:4021) ───────────────────────────┐
│  GET  /catalog            in-process catalog (no payment)                   │
│  GET  /registry           live HCS registry read via Mirror Node            │
│  POST /registry/publish   validate + reachability-probe + write to HCS      │
│  GET  /skills/:id         firewall -> x402 paymentMiddleware -> attestation │
│  GET  /invoke/:id         drives one real call against our own catalog      │
│  POST /invoke-external    drives one real call against a REGISTERED         │
│                           marketplace URL only (never an arbitrary target)  │
│  POST /agent/chat         Gemini + tool-calling over the live catalog       │
└───────────────────────────────────┬─────────────────────────────────────────┘
                                     │
                    x402 sign / pay / settle (@x402/hedera, exact scheme)
                                     │
                                     ▼
┌──────────────────────────── Hedera testnet ─────────────────────────────────┐
│  Registry Topic   — skill manifests (builtin + community), HCS-26-informed  │
│  Audit Topic      — firewall allow/deny + attestation-claim-hash log        │
│  Consensus        — real settlement transactions, viewable on HashScan      │
└───────────────────────────────────────────────────────────────────────────────┘
```

### Real agent activity log, not narration

`wrapFetchWithPayment` (`@x402/fetch`) performs sign → retry → settle as one opaque call with no exposed step hooks. To show genuine step-by-step activity instead of fabricated narration, `runInvoke()` (`backend/src/demo/runDemo.ts`) first sends one **free, unauthenticated probe** request to observe the real firewall/402 outcome, then makes the real paid call — every step logged is built from an actual response:

```ts
// backend/src/demo/runDemo.ts (abridged)
const probeRes = await fetch(url, { headers: { "x-agent-account": accountId } });

if (probeRes.status === 403) {
  log("firewall-deny", "Firewall denied the request before any payment was attempted", probeBody);
  return { status: 403, body: probeBody, steps };
}
if (probeRes.status === 402) {
  const challenge = decodePaymentRequiredHeader(probeRes.headers.get("payment-required"));
  log("payment-required", "Received 402 payment challenge from the resource server", challenge);
}

const res = await fetchWithPayment(url, { headers: { "x-agent-account": accountId } });
// ... settle / attestation / result steps logged from the real response
```

### The autonomous agent decides for itself

`backend/src/agent/llmAgent.ts` hands the *live* catalog to Gemini as tools — not a hardcoded prompt — so newly published marketplace skills become callable by the LLM automatically:

```ts
// backend/src/agent/llmAgent.ts (abridged)
const model = genAI.getGenerativeModel({
  model: "gemini-2.5-flash",
  systemInstruction:
    "You are an autonomous financial agent with access to paid, metered skills as tools. " +
    "Each tool call is a real payment settled on Hedera testnet via x402 — only call a tool " +
    "when its data is actually needed to answer the user.",
  tools: [{ functionDeclarations: toolsFromCatalog(catalog) }],
});

while (calls.length < MAX_SKILL_CALLS) {
  const functionCalls = result.response.functionCalls();
  if (!functionCalls?.length) break;
  for (const call of functionCalls) {
    const invokeResult = await invokeSkill({ accountId, privateKey, serverUrl, skillId: call.name, params: call.args });
    calls.push({ skillId: call.name, params: call.args, result: invokeResult });
    // ...fed back to the model as a functionResponse
  }
}
```

`MAX_SKILL_CALLS` hard-caps real paid calls per chat turn — a model loop can't drain the session spend cap.

### Marketplace: list a skill without running anyone's code

`POST /registry/publish` never executes third-party code. It validates the submission, does a live reachability probe, rejects any attempt to reuse a builtin skill's name, and writes a `source: "community"` envelope to the registry topic:

```ts
// backend/src/hcs/registry.ts (abridged)
export const validatePublishInput = (input, reservedNames) => {
  if (reservedNames.has(name)) return { ok: false, error: `"${name}" is reserved for a built-in skill` };
  if (!HEDERA_ACCOUNT_RE.test(payTo)) return { ok: false, error: "payTo must be a Hedera account id, e.g. 0.0.1234" };
  // ... slug, description length, URL, price bounds, param-name checks
};
```

`POST /invoke-external` then only ever calls a URL that's actually present in a **fresh, server-side read** of the live registry — it can't be used as an open fetch proxy for arbitrary caller-supplied targets:

```ts
// backend/src/server/app.ts (abridged)
const registeredUrls = new Set(resolveCatalog(envelopes).map(resolveCallUrl).filter(Boolean));
if (!registeredUrls.has(url)) return c.json({ error: "This URL is not a registered marketplace skill" }, 403);
```

---

## Full Flow — Sequence Diagrams

### Fixed skill call

```mermaid
sequenceDiagram
    actor User
    participant UI as Skills.tsx
    participant GW as Gateway (:4021)
    participant FW as Policy Firewall
    participant X402 as x402 paymentMiddleware
    participant Attest as withAttestation
    participant HCS as HCS Audit Topic

    User->>UI: Click "CALL SKILL"
    UI->>GW: GET /invoke/:id
    GW->>GW: free probe request (no payment)
    GW->>FW: check spend cap
    alt over cap
        FW-->>HCS: log firewall deny
        FW-->>GW: 403
        GW-->>UI: BLOCKED (activity log shows firewall-deny)
    else within cap
        GW->>X402: real fetchWithPayment() call
        X402->>X402: 402 -> sign -> retry -> settle (Hedera testnet)
        X402->>Attest: handler result
        Attest->>HCS: log claimHash
        Attest-->>GW: 200 + data + signed compliance claim
        GW-->>UI: SETTLED + activity log + tx link
    end
```

### Autonomous LLM agent

```mermaid
sequenceDiagram
    actor User
    participant UI as AgentChat.tsx
    participant GW as POST /agent/chat
    participant Gemini as Gemini 2.5 Flash
    participant Invoke as invokeSkill()

    User->>UI: "find me the best stablecoin yield"
    UI->>GW: {message}
    GW->>Gemini: sendMessage(message, tools=live catalog)
    Gemini-->>GW: functionCall(yield-scan)
    GW->>Invoke: real paid call (firewall -> 402 -> pay -> settle -> attest)
    Invoke-->>GW: result + activity log
    GW->>Gemini: functionResponse(result)
    Gemini-->>GW: final natural-language answer, citing real numbers
    GW-->>UI: reply + per-call activity log
```

### Marketplace publish + call

```mermaid
sequenceDiagram
    actor Publisher
    actor Caller
    participant GW as Gateway
    participant HCS as HCS Registry Topic
    participant PubSrv as Publisher's Server

    Publisher->>GW: POST /registry/publish {name, endpointUrl, priceHbar, payTo, ...}
    GW->>GW: validate input + reject reserved names
    GW->>PubSrv: GET (reachability probe)
    GW->>HCS: write source:"community" envelope
    GW-->>Publisher: {ok, transactionId, manifest}

    Caller->>GW: GET /registry
    GW->>HCS: read live (Mirror Node)
    GW-->>Caller: catalog incl. new community skill

    Caller->>GW: POST /invoke-external {url, params}
    GW->>HCS: re-read registry, confirm url is registered
    GW->>PubSrv: real x402 call, paid from Caller's own agent identity
    PubSrv-->>GW: 200 + data (+ its own compliance claim, if any)
    GW-->>Caller: result + activity log
```

---

## Live on Testnet

Real Hedera testnet consensus + settlement:

- **Registry topic** (`0.0.9770763`): [hashscan.io/testnet/topic/0.0.9770763](https://hashscan.io/testnet/topic/0.0.9770763)
- **Audit topic** (`0.0.9770764`): [hashscan.io/testnet/topic/0.0.9770764](https://hashscan.io/testnet/topic/0.0.9770764)
- **`yield-scan` settlement**: [hashscan.io/testnet/transaction/0.0.7162784-1785130799-677459506](https://hashscan.io/testnet/transaction/0.0.7162784-1785130799-677459506)
- **`wallet-risk-score` settlement**: [hashscan.io/testnet/transaction/0.0.7162784-1785130818-944742109](https://hashscan.io/testnet/transaction/0.0.7162784-1785130818-944742109)
- **Marketplace: community skill published** (`community-wallet-score`, `source: "community"`): [hashscan.io/testnet/transaction/0.0.9727413-1785520974-803760635](https://hashscan.io/testnet/transaction/0.0.9727413-1785520974-803760635)
- **Marketplace: community skill called via `/invoke-external`** — real settlement paid to the listed `payTo`, no code of theirs ran on our server: [hashscan.io/testnet/transaction/0.0.7162784-1785521070-072748711](https://hashscan.io/testnet/transaction/0.0.7162784-1785521070-072748711)
- **Firewall deny** — a call past the session cap was denied with HTTP 403 (`"Session spend cap exceeded"`) before any payment was attempted, logged as a `deny` entry on the audit topic above.

---

## Repository Structure

```
Skills402/
├── backend/                    # Hono gateway — the paid, firewalled, attested x402 server
│   ├── src/
│   │   ├── core/
│   │   │   ├── provider.ts        # SkillProduct/SkillResult/SkillProvider contract
│   │   │   ├── config.ts          # env loader (ServerConfig + OperatorConfig)
│   │   │   ├── facilitator.ts     # x402 facilitator client builder
│   │   │   └── catalog.ts         # findProduct / validateRequest / pricing
│   │   ├── hedera/
│   │   │   └── client.ts          # operator signer + HCS topic-message submit
│   │   ├── hcs/
│   │   │   ├── registry.ts        # publish/read/resolve skill manifests + marketplace validation
│   │   │   ├── audit.ts           # firewall + attestation audit log, spend replay on boot
│   │   │   └── mirror.ts          # Mirror Node REST reader (chunked message reassembly)
│   │   ├── firewall/
│   │   │   ├── policy.ts          # createPolicyFirewall — spend cap middleware
│   │   │   └── spend-tracker.ts   # in-memory rolling spend map
│   │   ├── attestation/
│   │   │   └── attest.ts          # withAttestation — signs + logs the compliance claim
│   │   ├── agent/
│   │   │   └── llmAgent.ts        # Gemini tool-calling autonomous agent (POST /agent/chat)
│   │   ├── demo/
│   │   │   └── runDemo.ts         # invokeSkill / invokeExternalSkill / runInvoke (shared step log)
│   │   ├── skills/
│   │   │   ├── yield-scan/            # DefiLlama-backed provider + manifest
│   │   │   ├── wallet-risk-score/     # Mirror-Node-backed provider + manifest
│   │   │   └── index.ts               # CompositeSkillProvider — dispatches by product id
│   │   └── server/
│   │       ├── app.ts              # all routes + middleware wiring
│   │       └── index.ts             # boot: config, signer, spend-tracker seed, serve
│   ├── scripts/
│   │   ├── create-topics.ts        # one-off: create registry + audit HCS topics
│   │   ├── publish-registry.ts     # publish both builtin manifests (source: "builtin")
│   │   ├── agent-demo.ts           # CLI multi-call demo (discover -> pay -> firewall-deny)
│   │   └── x402-sign.ts            # delegated signer used by the demo scripts
│   ├── test/                       # vitest — offline unit + contract tests, no live network
│   ├── package.json, tsconfig.json, vitest.config.ts
│   └── .env / .env.example
├── frontend/                    # Next.js dashboard
│   ├── app/
│   │   ├── page.tsx             # landing page
│   │   └── skills/page.tsx      # Skills + Autonomous Agent + Registry sections
│   ├── components/
│   │   ├── Skills.tsx           # fixed "CALL SKILL" cards
│   │   ├── AgentChat.tsx        # LLM autonomous agent chat box
│   │   ├── Registry.tsx         # live registry list + publish form + marketplace calls
│   │   ├── ActivityLog.tsx      # shared step-by-step activity log renderer
│   │   ├── ResultPanel.tsx      # shared settled/blocked/failed result renderer
│   │   └── Architecture.tsx, Hero.tsx, Navbar.tsx, Footer.tsx, ...
│   └── lib/api.ts               # API_BASE + HashScan URL helpers
└── docs/
    └── Skills_PRD.md             # original product requirements doc
```

---

## Tech Stack

| Layer | Technology |
|---|---|
| Payment protocol | [x402](https://github.com/coinbase/x402) (`@x402/core`, `@x402/fetch`, `@x402/hono`, `@x402/hedera`), `exact` scheme |
| Settlement chain | Hedera testnet (`@hashgraph/sdk`) |
| Discovery | Hedera Consensus Service topic, read via Mirror Node REST |
| Server | Hono, `@hono/node-server`, TypeScript, `tsx` |
| Autonomous agent | `@google/generative-ai` (Gemini 2.5 Flash, tool/function calling) |
| Frontend | Next.js (Turbopack), React, Tailwind |
| Tests | Vitest — offline, no network credentials required |

---

## Local Setup

Requires Node.js ≥20.

1. `cd backend && npm install`, then `cd ../frontend && npm install`
2. In `backend/`, copy `.env.example` to `.env`
3. Fund a Hedera testnet operator account ([portal.hedera.com/faucet](https://portal.hedera.com/faucet)) and set `HEDERA_OPERATOR_ID` / `HEDERA_OPERATOR_KEY` — this signs HCS writes + attestation claims, **not** a payment key
4. Set `PAY_TO_ACCOUNT` to the account that should receive skill payments
5. Create the registry + audit topics: `npm run create-topics` (from `backend/`), copy the printed ids into `.env`
6. Publish the two builtin skill manifests: `npm run publish-registry`
7. Fund a *separate* testnet account for the calling agent, set `HEDERA_CLIENT_ID` / `HEDERA_CLIENT_KEY`
8. (Optional) Set `GEMINI_API_KEY` to enable the autonomous agent chat — every other route works without it
9. Start the gateway: `cd backend && npm run dev` (`:4021`)
10. Start the dashboard: `cd frontend && npm run dev` (`:3000`, expects the gateway on `:4021`)

### Env reference (`backend/.env.example`, abridged)

```env
HEDERA_NETWORK=hedera:testnet
FACILITATOR_URL=https://api.testnet.blocky402.com
PAY_TO_ACCOUNT=0.0.xxxx
PORT=4021
REGISTRY_TOPIC_ID=0.0.xxxx
AUDIT_TOPIC_ID=0.0.xxxx
SESSION_SPEND_CAP_HBAR=1

HEDERA_OPERATOR_ID=0.0.yyyy      # HCS writes + attestation signing — never a payment key
HEDERA_OPERATOR_KEY=

HEDERA_CLIENT_ID=0.0.zzzz        # the calling agent's own funded testnet account
HEDERA_CLIENT_KEY=
SERVER_URL=http://localhost:4021

GEMINI_API_KEY=                  # optional — enables POST /agent/chat only
```

---

## End-to-End Test Flow

1. **Call a fixed skill** — open `/skills`, click "CALL SKILL" on `yield-scan` or `wallet-risk-score`. Watch the real activity log (discover → firewall → 402 → sign → settle → attestation → result) and the HashScan link to the real settlement.
2. **Talk to the autonomous agent** — in the chat box, type a goal like *"find me the best stablecoin yield right now"*. Gemini decides whether to call a skill, pays for it for real if it does, and answers using the actual returned data.
3. **Publish a marketplace skill** — click "+ PUBLISH YOUR SKILL", point it at any live x402-speaking endpoint (even one of this repo's own `/skills/:id` routes, for testing), submit. Wait ~10–15s for Mirror Node ingestion, then it appears in the registry list with a `COMMUNITY` badge.
4. **Call the marketplace skill** — fill in any required params, click "CALL SKILL" on the new card. This pays the listed `payTo` directly — a genuinely different resource server than the two builtin ones.
5. **Trigger the firewall** — keep calling until `SESSION_SPEND_CAP_HBAR` is exceeded; the next call is denied with HTTP 403 before any payment is attempted, and logged to the audit topic.

---

## Known v1 Limitations

- **Single-topic registry, not full HCS-26.** No TypeScript client exists yet for HCS-26 (confirmed against Hashgraph Online's own docs — only Go/Python); real HCS-26 publishing goes through a hosted Registry Broker service. This repo implements a single-topic registry with an envelope *informed by* the real directory → version → manifest pattern, not a claim of spec compliance.
- **Marketplace is unvetted.** `/registry/publish` only checks basic schema + live reachability — it does not verify the publisher owns the account they list as `payTo`, does not verify the advertised price matches what the endpoint actually charges, and has no reputation/escrow system. Treat it as a public bulletin board, not a curated store.
- **Compliance attestation is a signed claim, not a ZK proof.** Real signature + consensus timestamp; no ZK circuits.
- **Spend firewall is a deterministic cap check**, not ML-based anomaly detection, and doesn't decay within its rolling window once seeded at boot.
- **Settle runs after the 200 response** (inherited from the reference x402 architecture): a verify-pass / settle-fail race means data could theoretically be delivered without payment landing. Accepted for testnet.
- **One operator key** signs both HCS writes and attestation claims — a documented testnet simplification, never the agent's payer key.
- **The autonomous agent is capped at `MAX_SKILL_CALLS` (4) real paid calls per chat turn**, and uses a single LLM provider (Gemini) — no fallback if that provider's quota is exhausted.
- **No production key custody** (HSM/MPC) — testnet hot keys only. **No mainnet deployment.**

---

## Roadmap

- Real ZK compliance predicates, replacing the v1 signed claim.
- Full HCS-26/HCS-25 compliance via the actual Hashgraph Online Registry Broker.
- Reputation / bonded staking for marketplace publishers (stake collateral tied to attestation accuracy).
- Multi-provider LLM support for the autonomous agent (fallback across providers).
- Verify a marketplace publisher actually controls the `payTo` account before listing.

---

## License

MIT
