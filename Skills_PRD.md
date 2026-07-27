# SkillVault — Product Requirements Document
**A finance-native agent skill exchange, built on Hedera x402**

> **Target:** Hedera x402 bounty · five × $1,000 prizes · testnet-only · public GitHub repo · <5 min demo video
> **Deadline:** July 31, 2026, 11:59 PM ET
> **Drafted:** July 23, 2026 — 8 build days remaining

**Scope note:** this PRD reframes the original pitch into what's actually shippable in 8 days. Two things changed from the raw pitch, both explained in §2: the "ZK-Policy Proof standard" language is swapped for real, named Hedera standards I could independently verify, and the architecture is built as a fork of the bounty's own reference repo rather than from scratch — that repo gets you further than it looks.

---

## 0. TL;DR

SkillVault is a catalog of narrow, pay-per-query **financial** skills for AI agents, discoverable over Hedera Consensus Service (HCS) and paid for per-call via x402. What makes it more than "another x402 marketplace" is that every call also produces a signed compliance claim and passes through a session-level spend firewall — both logged to HCS, both things the bounty's own reference architecture explicitly ships *without*. That gap is real (see §2) and it's your wedge.

---

## 1. Why this exists

### 1.1 Market context (as supplied)

| Metric | Value | Source |
|---|---|---|
| Agentic commerce market, 2025 → 2033 | $5.7B → $65.5B, 35.7% CAGR | Grand View Research |
| Agentic commerce transaction value by 2030 | $3–5T | McKinsey via Paz.ai |
| AI agent software spend, 2026 | $206.5B, +139% YoY | Gartner |
| DeFi losses to hacks, trailing 12mo | $1.1B+, driven by AI-assisted exploit discovery | Gate.com |
| AI-related exploit surge vs. 2023 | +1,025%, mostly insecure APIs | Cryptollia |
| Q1 2026 DeFi exploits | $137M across 15 incidents | CleanSky |
| DeFi losses YTD (mid-2026) | $840M incl. Aave's $8.45B bank run | ThirdWeb |
| Agent deployment rollback rate | ~74%, mostly governance failures | Gartner/GSPANN via LinkedIn |
| Existing x402 tool listings | Base's agent402.tools alone lists 516 | agent402.tools |

I haven't independently re-verified each figure — it's your sourced material and it's fine as pitch context. Treat it as motivation, not something to defend line-by-line if a judge pushes on one stat.

### 1.2 The gap

1. **Marketplace commoditization, zero finance specialization.** x402 marketplaces (agent402.tools, Corbits, Agent Bazaar, CDP skills) skew toward generic utility — search, email, social. No dedicated financial-execution layer.
2. **Unverifiable semantic layer.** Agents generate intent, not proof. They can't mathematically demonstrate risk-limit or sanctions compliance without exposing strategy — the trust chasm blocking institutional DeFi agent adoption.
3. **Agent-level attack surface contract audits can't see.** A flawlessly audited contract still loses funds if the calling agent is manipulated via prompt injection, a malicious tool server, or spoofed price data.
4. **Governance, not model quality, kills deployments.** 74% of rollbacks trace to nobody being able to answer who authorized an action, what it could touch, or who's accountable when it failed.

---

## 2. Reality check: what's real infrastructure vs. what needs reframing

This is the section that determines whether your demo survives a technical judge's follow-up question. I pulled the actual reference repos and the current x402/Hedera ecosystem rather than working from the pitch alone.

### 2.1 Real, verified, and stronger than the original framing

- **x402 on Hedera is production-grade, not a stretch integration.** Hedera's `exact` payment scheme has been accepted upstream into the x402 foundation spec. There's an official `@x402/hedera` package (client/server/facilitator entry points) alongside `@x402/core`, `@x402/hono`, `@x402/fetch`, etc. This isn't a future roadmap item — it's what the bounty's own reference repo runs on today.
- **HCS is the right registry substrate, and Hedera already has named standards for almost exactly your Skill Catalog idea.** The Hashgraph Online / Hiero consortium publishes a numbered family of HCS standards, several of which map directly onto what you pitched:
  - **HCS-26 — Decentralized Agent Skills Registry**: "standard for registering versioned agent skills on HCS using HCS-2 registries and HCS-1 manifests." This is your Skill Catalog, already named and specified.
  - **HCS-25 — AI Trust Score Methodology**: your reputation scores.
  - **HCS-19 — AI Agent Privacy Compliance**: adjacent to your compliance-proof layer.
  - **HCS-10 — OpenConvAI**: agent discovery/communication over HCS, with built-in fee-gating via HIP-991.
  - Reference implementations ship in `@hashgraphonline/standards-sdk` (npm), with a live "Registry Broker" API and even a `skill-publish` GitHub Action for CI-based publishing.
  - **Building "HCS-26-informed" instead of an ad-hoc topic schema is a stronger, more defensible claim than anything in the original pitch** — it's real, citable, and shows you did ecosystem homework instead of inventing terminology.
- **The bounty's own reference architecture explicitly ships without your two headline differentiators.** Reference repo #1's own README lists its "known v1 limitations": *"No HCS attestation, no spend guardrail, no web UI (deferred)."* That's not me inferring a gap — the bounty organizers wrote it down. Compliance attestation and a spend firewall are precisely what's missing from the baseline, which is the cleanest possible evidence that your wedge is real and not marketing invention.
- **Hedera Agent Kit ships an official "Policies" system (V4).** Worth building on rather than reinventing your Session Policy Firewall from zero — see §5.4.

### 2.2 Needs reframing before you say it to a judge

- **"ZK-Policy Proof standard"** — I could not find this as an established, citable standard anywhere (not in the x402 spec, not in Hedera's docs, not in the Hashgraph Online standards list, not in general ZK-compliance literature). There *is* real, active research on compliance-aware agentic payments and zero-knowledge compliance proofs generally — just not a named standard you can cite if asked "which standard, link me the spec." Recommended replacement framing: *"a cryptographic compliance-attestation layer, informed by emerging zero-knowledge compliance-proof research — with HCS-19/25 as the standards foundation we build toward."* Same ambition, nothing you can't back up.
- **FHE / Zama-style confidential execution** — Zama's FHEVM is real and well-documented, but it currently targets Ethereum/Arbitrum/Polygon-style EVM host chains; I found no confirmed Hedera integration. Keep this as an explicit roadmap item (§13), not a hackathon claim.

---

## 3. Goals & non-goals

### 3.1 Hackathon submission goals (by July 31)
- A working x402 resource server on Hedera testnet serving **two** real financial skills.
- A skill catalog published to and read from an HCS topic, schema-informed by HCS-26.
- A **session policy firewall**: per-agent spend caps enforced before payment, decisions logged to HCS.
- A **v1 compliance attestation**: each skill response includes a signed claim, hash-logged to HCS.
- An agent script that autonomously discovers → gets 402'd → pays → receives data, end-to-end on testnet, with HashScan links for every settlement.
- A public GitHub repo + <5 min demo video, submitted before the deadline.

### 3.2 Vision goals (inform design, not required for submission)
- Full HCS-26/HCS-25 standards-compliant registry with live reputation scoring.
- Real ZK compliance predicates (post-hackathon research track).
- Confidential execution (pending confirmation of an FHE path on Hedera).
- Bonded/slashable skill publishing (see §13 — this pattern already exists in your [[bonded-evaluator-agent]] work; porting it here is a natural extension, not a new invention).

### 3.3 Explicit non-goals for v1 (say these out loud in the demo so nobody assumes otherwise)
- No mainnet deployment — testnet only, per bounty rules.
- No real ZK circuits — v1 attestation is a signed claim, not a ZK proof.
- No FHE/confidential compute.
- No ML-based anomaly detection — firewall is a deterministic cap check.
- No production key custody (HSM/MPC) — testnet hot keys only, clearly marked as such in the README.

---

## 4. Actors

| Actor | Role |
|---|---|
| **Skill publisher** | Registers a financial skill (manifest + endpoint + price) to the HCS registry topic. |
| **Consuming agent** | Autonomous or semi-autonomous client that discovers skills, pays per call via x402, consumes results. |
| **SkillVault gateway** | Resource server: serves the catalog, enforces the firewall, fronts each skill, emits attestations. |
| **Facilitator** | Verifies + settles x402 payments on Hedera (hosted or self-run — see §6.5). |
| **Judge / verifier** | Anyone checking HashScan links and the audit topic to confirm the flow actually happened on-chain. |

---

## 5. Architecture

```mermaid
flowchart TB
    subgraph Agent["Consuming Agent"]
        A1["Portfolio / research agent<br/>(script or Hedera Agent Kit)"]
    end

    subgraph GW["SkillVault Gateway"]
        REG["Registry Reader<br/>HCS-26-informed catalog"]
        FW["Session Policy Firewall<br/>spend cap + audit log"]
        SK1["Skill: yield-scan"]
        SK2["Skill: wallet-risk-score"]
        ATT["Compliance Attestation v1<br/>signed claim"]
    end

    subgraph Hedera["Hedera Testnet"]
        HCSREG["HCS Topic: Registry"]
        HCSAUD["HCS Topic: Audit Log"]
        FAC["x402 Facilitator"]
        MIRROR["Mirror Node"]
    end

    A1 -->|"1. discover"| REG
    REG -->|"read"| HCSREG
    A1 -->|"2. GET /skills/x"| FW
    FW -->|"check + log"| HCSAUD
    FW --> SK1
    FW --> SK2
    SK1 -->|"3. x402 pay"| FAC
    SK2 -->|"3. x402 pay"| FAC
    FAC -->|"settle HBAR/USDC"| MIRROR
    SK1 --> ATT
    SK2 --> ATT
    ATT -->|"log claim"| HCSAUD
    ATT -->|"4. 200 + data + claim"| A1
```

### 5.1 Skill Catalog (HCS Registry)
An HCS topic where each message registers or updates a skill manifest (schema in §6.1). Reads happen via the Mirror Node's HCS message API — **not** `eth_getLogs`. This matters concretely: reference repo #2 documents that Hedera's JSON-RPC caps `eth_getLogs` to a 7-day window, which is exactly why it lists files via a contract view function instead of scanning events. HCS topic reads have no such cap, which is a real, technical (not just "tamper-evident, decentralized" marketing) reason to register skills via HCS rather than EVM logs.

### 5.2 Payment Layer (x402 + Hedera)
Fork reference repo #1 (`matevszm/x402-hedera-example`). It already implements the exact shape you need: a Hono server, `@x402/hono` `paymentMiddleware`, `ExactHederaScheme` registered against `hedera:testnet`, and a swappable provider interface (`DataProvider.catalog()` / `.fetch()`) — the README literally calls this interface "the deliverable." Its `DataResult` type even has an `attestable?: boolean` field already sitting there, unused — that's your attestation hook, not something you have to bolt on.

**Recommendation: fork it, don't rebuild it.** Replace `MockDataProvider` with two real providers (§7), and layer the registry, firewall, and attestation around the existing middleware chain.

### 5.3 Compliance Attestation (v1 — signed claim, not ZK)
Each skill response is accompanied by a small signed JSON claim (skill id, output hash, policy checks passed, timestamp), signed with the publisher's Hedera account key, hash-logged to the audit topic. This gives you a genuine cryptographic property — a signature plus a consensus timestamp — without requiring you to build ZK circuits in a week. Label it "v1" everywhere in the repo and demo so the roadmap story (§13) reads as intentional sequencing, not an unfinished feature.

### 5.4 Session Policy Firewall
Middleware that runs **before** `paymentMiddleware`: checks a per-agent rolling spend cap, denies with a clear reason if exceeded, and logs every allow/deny decision to the audit topic. This directly answers the "who authorized / what could it touch / who's accountable" triad that Gartner ties to the 74% rollback rate. Worth checking whether Hedera Agent Kit V4's new "Policies" system already covers part of this — if its primitives fit, use them instead of a bespoke implementation; that's less code for you and a stronger "used the official kit" signal.

### 5.5 Confidential Execution — not in scope for the hackathon (§13)

---

## 6. Technical specification

### 6.1 Skill manifest schema

The Hashgraph Online ecosystem already publishes a real skill-manifest JSON Schema (used by its `skill-publish` tooling). Extend it rather than invent your own — it's free credibility:

```json
{
  "name": "yield-scan",
  "version": "1.0.0",
  "description": "Ranks stablecoin lending yields across major DeFi protocols",
  "homepage": "https://skillvault.dev/skills/yield-scan",
  "author": "Rohit",
  "license": "MIT",
  "skill": {
    "name": "Yield Scan",
    "category": "market-data",
    "api_base": "https://api.skillvault.dev",
    "protocols": ["x402", "hcs-26"],
    "capabilities": ["defi-yield-ranking"],
    "files": {
      "skill": "https://api.skillvault.dev/skills/yield-scan/manifest",
      "metadata": "https://api.skillvault.dev/skills/yield-scan/meta.json",
      "docs": "https://api.skillvault.dev/skills/yield-scan/docs"
    }
  },
  "api": {
    "base_url": "https://api.skillvault.dev",
    "authentication": { "type": "x402", "header": "PAYMENT-SIGNATURE" },
    "endpoints": { "GET /skills/yield-scan": "Ranked stablecoin yields" }
  },

  "commerce": {
    "_note": "SkillVault extension — not part of the official schema",
    "scheme": "exact",
    "network": "hedera:testnet",
    "price": { "amount": "0.01", "asset": "HBAR" },
    "payTo": "0.0.xxxxx"
  },
  "compliance": {
    "_note": "SkillVault extension",
    "attestation_version": "v1-signed-claim",
    "publisher_account_id": "0.0.xxxxx",
    "audit_topic_id": "0.0.yyyyy"
  }
}
```

The base fields (everything above `commerce`) match the real schema — fill them in accurately since publishing tooling may validate against it. `commerce` and `compliance` are your additions; keep the `_note` comments in your working copy so nobody mistakes them for spec fields.

### 6.2 HCS registry message envelope (suggested — confirm against the live HCS-2/HCS-26 spec before implementing)

```json
{ "p": "hcs-26", "op": "register", "t_id": "0.0.<manifest-topic-or-hash>", "m": "SkillVault: yield-scan v1.0.0" }
```

This mirrors the general HCS-2 registry pattern (protocol tag, operation, topic/content reference, memo). Pull the actual field names from `hashgraph-online/hcs-improvement-proposals` (`docs/standards/hcs-26.md`) before you commit to it — I could confirm the standard's existence and purpose but not every field name from where I was reading.

### 6.3 x402 route wiring (Hono, adapted from reference repo #1's pattern)

```ts
import { Hono } from "hono";
import { paymentMiddleware } from "@x402/hono";
import { x402ResourceServer } from "@x402/core/server";
import { ExactHederaScheme } from "@x402/hedera/exact/server";
import { policyFirewall } from "./firewall";
import { withAttestation } from "./attestation";

const app = new Hono();
const x402Server = new x402ResourceServer(buildFacilitator(FACILITATOR_URL))
  .register("hedera:*", new ExactHederaScheme());

const routes = {
  "GET /skills/yield-scan": { scheme: "exact", network: "hedera:testnet", payTo: PAY_TO, price: "0.01", maxTimeoutSeconds: 180 },
  "GET /skills/wallet-risk-score": { scheme: "exact", network: "hedera:testnet", payTo: PAY_TO, price: "0.02", maxTimeoutSeconds: 180 },
};

app.use("/skills/*", policyFirewall);              // firewall runs first
app.use("*", paymentMiddleware(routes, x402Server)); // then x402
app.get("/skills/:id", withAttestation(handleSkill)); // handler wraps response with signed claim
```

### 6.4 Session firewall (pseudocode)

```ts
async function policyFirewall(c: Context, next: Next) {
  const payer = c.req.header("x-agent-account");
  const spend = await getSessionSpend(payer);        // local counter, seeded from audit topic on boot
  const cap = getCapFor(payer);                       // e.g. 1 HBAR / rolling 24h, configurable

  if (spend + estimatedPrice(c) > cap) {
    await logToAuditTopic({ payer, decision: "deny", reason: "cap_exceeded", ts: Date.now() });
    return c.json({ error: "Session spend cap exceeded" }, 403);
  }
  await next();
  await recordSpend(payer, actualPriceCharged(c));
  await logToAuditTopic({ payer, decision: "allow", skill: c.req.path, ts: Date.now() });
}
```

### 6.5 Recommended stack

| Layer | Choice | Why |
|---|---|---|
| Runtime | Node.js 20 LTS + TypeScript | matches both reference repos |
| Web framework | Hono | reference repo #1's proven pattern; lighter than Next.js for an API-only gateway |
| x402 packages | `@x402/core`, `@x402/hedera`, `@x402/hono`, `@x402/fetch` | official foundation SDK; Hedera exact-scheme support ships in `@x402/hedera` |
| Facilitator | Hosted: `https://api.testnet.blocky402.com` | zero infra — fastest path for 8 days. Self-host via reference repo #2's Docker setup only if you need to remove the third-party dependency |
| Registry reads | Hedera Mirror Node HCS message API | avoids the `eth_getLogs` 7-day cap noted in §5.1 |
| Standards SDK (optional) | `@hashgraphonline/standards-sdk` | official HCS-2/HCS-10/etc implementations — saves hand-rolling message encoding |
| Agent side | Hedera Agent Kit (`hashgraph/hedera-agent-kit-js`) or a plain `@x402/fetch` script | Agent Kit's HITL/autonomous modes map directly to the "agent pays autonomously" story, and using official Hedera tooling is a good signal to judges |
| Compliance signing | Hedera SDK key classes (ED25519 or ECDSA) | no extra dependency |
| Explorer | HashScan testnet (`hashscan.io/testnet`) | required for the submission |
| Funding | Hedera Portal faucet (`portal.hedera.com/faucet`) | free testnet HBAR |

**Pin every `@x402/*` version you install.** Reference repo #2 explicitly warns the APIs "may change between releases" — lock versions in `package.json`, don't use ranges.

### 6.6 Environment variables (resource server holds no payment key)

```
HEDERA_NETWORK=hedera:testnet
FACILITATOR_URL=https://api.testnet.blocky402.com
PAY_TO_ACCOUNT=0.0.xxxxx
REGISTRY_TOPIC_ID=0.0.xxxxx
AUDIT_TOPIC_ID=0.0.xxxxx
PORT=4021

# signer-only (never reaches agent/LLM context)
HEDERA_CLIENT_ID=0.0.yyyyy
HEDERA_CLIENT_KEY=
```

---

## 7. MVP skill catalog

Two firm, one stretch — better to finish two well than half-finish three.

| Skill | What it does | Data source | Price (suggested) |
|---|---|---|---|
| **yield-scan** *(must-ship)* | Ranks stablecoin/DeFi lending yields across protocols | Public aggregator API (e.g. DefiLlama's public yields endpoint) — verify current terms before demo day | 0.01 HBAR |
| **wallet-risk-score** *(must-ship)* | Scores a Hedera account (age, tx history, token associations) with a transparent weighted rule set — not ML | Hedera testnet Mirror Node REST API directly — no third-party dependency at all | 0.02 HBAR |
| **stablecoin-rate-compare** *(stretch, time-permitting)* | Cross-chain stablecoin rate comparison | Public rate APIs | 0.03 HBAR |

`wallet-risk-score` is worth prioritizing for the demo specifically because it has zero external dependencies beyond Hedera's own Mirror Node — nothing to break, nothing rate-limited, nothing that goes down mid-recording.

---

## 8. Build plan (July 23 → July 31)

| Date | Focus | Deliverable |
|---|---|---|
| Thu Jul 23 | Fork reference repo #1; testnet accounts + faucet funding; create registry + audit HCS topics | Repo boots locally, `npm run e2e` passes against `MockDataProvider` |
| Fri Jul 24 | Skill manifest schema + registry publish/read | Catalog visible via `GET /catalog`, backed by real HCS topic reads |
| Sat Jul 25 | `yield-scan` real provider + x402 route wiring | First real paid call, verified on HashScan |
| Sun Jul 26 | `wallet-risk-score` real provider | Second real paid call, verified on HashScan |
| Mon Jul 27 | Compliance attestation v1 (signing + audit log) | Every response includes a signed, logged claim |
| Tue Jul 28 | Session policy firewall + agent demo script (Hedera Agent Kit or `@x402/fetch`) | End-to-end: discover → 402 → pay → 200, cap-exceeded case also demoed |
| Wed Jul 29 | Polish: README, `.env.example`, error handling, collect HashScan links | Repo is judge-readable cold |
| Thu Jul 30 | Record demo video (script in §9); buffer for a reshoot | Final video under 5 minutes |
| Fri Jul 31 | Submit early in the day; keep buffer before 11:59 PM ET | Form submitted, repo public |

---

## 9. Demo script (<5 minutes, "focused on the tech and the on-chain payments" per the bounty)

1. **0:00–0:30** — One-line framing: finance-native skill marketplace, x402 + Hedera, wedge = compliance attestation + spend firewall that the reference architecture itself ships without.
2. **0:30–1:30** — Show the catalog (`GET /catalog`), backed by the HCS registry topic — pull up the topic on HashScan live.
3. **1:30–3:00** — Run the agent script: discover `yield-scan` → 402 → sign → pay → 200. Pull up the settlement transaction on HashScan the moment it lands.
4. **3:00–4:00** — Trigger the firewall: run calls past the spend cap, show the 403 and the corresponding "deny" entry in the audit topic.
5. **4:00–4:45** — Show a compliance attestation claim next to its HCS log entry; explain v1 vs. the ZK roadmap (§13) in one sentence, no over-claiming.
6. **4:45–5:00** — Repo link, close.

---

## 10. Submission checklist

- [ ] Public, open-source GitHub repo with the x402 + Hedera build
- [ ] Real on-chain testnet transactions — HashScan links collected for: registry topic, at least one settlement per skill, audit log topic
- [ ] Demo video, under 5 minutes, tech + on-chain payments focused
- [ ] Submitted via the form before **11:59 PM ET, July 31**
- [ ] README covers setup, architecture, and the "known v1 limitations" (be upfront, matches the ecosystem norm set by reference repo #1)
- [ ] No secrets committed — `.env.example` only, real `.env` gitignored
- [ ] `@x402/*` versions pinned, not ranged

---

## 11. Risks & mitigations

| Risk | Mitigation |
|---|---|
| `@x402/hedera` API churn mid-build | Pin versions on day 1; don't upgrade mid-sprint |
| Verify-pass / settle-fail race (reference repo #1's own documented v1 limitation: settle runs after the 200 response) | Accept for testnet demo as the reference repo does; note it explicitly in your README as a known limitation, not something you're hiding |
| Public facilitator downtime during the demo recording | Have the self-hosted Docker facilitator (reference repo #2 pattern) as a fallback, tested once before recording day |
| Free data source (DefiLlama or similar) rate-limits or changes terms | `wallet-risk-score`'s Mirror-Node-only dependency has no such risk — treat it as your safety-net skill for the recording |
| Running out of build time before the ZK/attestation nuance is demo-ready | Cut order if you're behind: stretch skill first, then attestation depth, then firewall polish — never cut the core paid call, that's the bounty's minimum bar |

---

## 12. Competitive landscape (honest accounting)

Named in the original pitch: **agent402.tools** (Base, 516 listed tools, generic utility), **Corbits**, **Agent Bazaar**, **CDP skills** — none finance-specialized.

What I found independently while researching this: **Strale** (compliance-focused business-data APIs sold via x402 — closest conceptual overlap I found, not Hedera-specific), **CardZero** (on-chain spend-cap enforcement for agent wallets on Base, already in production with ERC-8004/8183), and at least a few other current x402-hackathon entrants independently building similar "add a trust/procurement layer to x402" concepts (spend caps, provider scoring, receipt ledgers). None of this invalidates the wedge — it validates that the market wants exactly this — but it does mean the differentiator has to be **execution depth on Hedera-native primitives** (real HCS-26/25/19 alignment, not just an app-level database table calling itself a "registry") rather than the bare concept of a trust layer.

---

## 13. Roadmap beyond the hackathon

- **Real ZK compliance predicates** — replace the v1 signed claim with an actual proof once specific policy predicates are finalized (this is the honest next step for the "ZK-Policy Proof" ambition from §2.2).
- **FHE / confidential execution** — investigate whether Zama (or an alternative FHE stack) has, or gets, a real Hedera integration before committing to this publicly.
- **Full HCS-26/HCS-25 compliance** — register with the actual Hashgraph Online registry broker, not just an HCS-26-informed schema.
- **Bonded skill publishing (stretch)** — require publishers to stake slashable HBAR collateral tied to attestation accuracy. This is the same bonded/slashable-collateral mechanic from your [[bonded-evaluator-agent]] build, ported to Hedera — a natural extension if you want continuity across your hackathon builds rather than a new mechanic to design from scratch.
- **Mainnet** — after the bounty rules' human-in-the-loop / anti-drain requirements are satisfied for any non-testnet agent flow.

---

## 14. Open questions / assumptions

- Assuming solo or small-team build, testnet-only, 8 available days — adjust the build plan in §8 if that's wrong.
- The bounty page's collapsed FAQ sections (valid-submission criteria, team rules, judging method) weren't visible in what you pasted, and I couldn't independently locate a distinct live page for this exact bounty — the "Hedera AI Agent Bounty" program I *could* find has already concluded (different dates, different prize structure), so it isn't the same one. **Re-check the actual bounty page/form directly for judging criteria and team rules before finalizing your submission** — don't rely on this document for those specifics.
- Prize currency (USD vs. HBAR-denominated payout) isn't specified in what you shared — confirm before assuming either way.
