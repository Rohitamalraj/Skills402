// Reusable core of the live agent demo (discover -> 402 -> pay -> 200 +
// attestation -> firewall-deny), emitting structured events instead of
// printing directly, so both the CLI script (scripts/agent-demo.ts) and the
// SSE route (GET /demo/stream, for the web UI) can drive off the same logic.

import { wrapFetchWithPayment } from "@x402/fetch";
import { createClientHederaSigner, PrivateKey as HederaPrivateKey } from "@x402/hedera";
import { ExactHederaScheme } from "@x402/hedera/exact/client";
import { x402Client, x402HTTPClient } from "@x402/core/client";

export type DemoEvent =
  | { type: "registry"; topicId: string; skills: unknown }
  | { type: "call-start"; label: string; path: string }
  | {
      type: "call-result";
      label: string;
      path: string;
      status: number;
      body: unknown;
      settlement?: { success: boolean; transaction: string; payer?: string };
    }
  | { type: "firewall-deny"; label: string; attempt: number; body: unknown }
  | { type: "done" }
  | { type: "error"; message: string };

export interface RunDemoOptions {
  accountId: string;
  privateKey: string;
  serverUrl: string;
  onEvent: (event: DemoEvent) => void;
}

const buildAgentClient = (accountId: string, privateKey: string) => {
  const signer = createClientHederaSigner(accountId, HederaPrivateKey.fromStringECDSA(privateKey), {
    network: "hedera:testnet",
  });
  const client = new x402Client().register("hedera:*", new ExactHederaScheme(signer));
  const fetchWithPayment = wrapFetchWithPayment(fetch, client);
  const httpClient = new x402HTTPClient(client);
  return { fetchWithPayment, httpClient };
};

export interface InvokeSkillOptions {
  accountId: string;
  privateKey: string;
  serverUrl: string;
  skillId: string;
  params?: Record<string, string>;
}

// One real, observed step in the agent's discover -> firewall -> pay ->
// settle -> attest sequence for a single call. Built from actual response
// data at each stage — never a fabricated/narrated step — so this can be
// shown to a user as a genuine activity log, not a simulated one.
export interface InvokeStep {
  ts: number;
  step: string;
  label: string;
  detail?: unknown;
}

export interface InvokeSkillResult {
  status: number;
  body: unknown;
  settlement?: { success: boolean; transaction: string; payer?: string };
  steps: InvokeStep[];
}

const decodePaymentRequiredHeader = (value: string | null): unknown => {
  if (!value) return undefined;
  try {
    return JSON.parse(Buffer.from(value, "base64").toString("utf-8"));
  } catch {
    return undefined;
  }
};

interface RunInvokeOptions {
  accountId: string;
  privateKey: string;
  url: string;
  // "local" targets this gateway's own /skills/* — the policy firewall
  // guards it, so a 403 here really is our own cap deny. "external" targets
  // a third-party marketplace skill's own resource server — we don't run
  // its firewall, so a 403 there just means it declined the request.
  local: boolean;
}

// wrapFetchWithPayment does the sign -> retry -> settle round trip as a
// single opaque call with no exposed step hooks, so to produce a real
// step-by-step log we first send one unauthenticated probe request (this
// round trip is free — no payment is attempted or charged on it) to observe
// the actual firewall/402 outcome, then make the real paid call. Shared by
// invokeSkill (our own catalog) and invokeExternalSkill (marketplace).
const runInvoke = async ({ accountId, privateKey, url, local }: RunInvokeOptions): Promise<InvokeSkillResult> => {
  const steps: InvokeStep[] = [];
  const log = (step: string, label: string, detail?: unknown) => steps.push({ ts: Date.now(), step, label, detail });

  log("discover", `Discovering skill endpoint ${url}`, { url });

  const probeRes = await fetch(url, { headers: { "x-agent-account": accountId } });

  if (probeRes.status === 403) {
    const probeBody = await probeRes.json().catch(() => ({}));
    log(
      local ? "firewall-deny" : "denied",
      local
        ? "Firewall denied the request before any payment was attempted"
        : "Resource server returned 403 before any payment was attempted",
      probeBody,
    );
    return { status: 403, body: probeBody, steps };
  }

  if (local) log("firewall-allow", "Firewall check passed — spend cap has headroom for this call");

  if (probeRes.status === 402) {
    const challenge = decodePaymentRequiredHeader(probeRes.headers.get("payment-required"));
    log("payment-required", "Received 402 payment challenge from the resource server", challenge);
  }

  const { fetchWithPayment, httpClient } = buildAgentClient(accountId, privateKey);
  log("sign-payment", "Signing an exact-scheme x402 payment on hedera:testnet");

  const res = await fetchWithPayment(url, { headers: { "x-agent-account": accountId } });
  const body = await res.json();

  let settlement: InvokeSkillResult["settlement"];
  if (res.status === 200) {
    const s = httpClient.getPaymentSettleResponse((name) => res.headers.get(name));
    if (s) {
      settlement = { success: s.success, transaction: s.transaction, payer: s.payer };
      log("settle", "Payment settled on Hedera", settlement);
    }
    const compliance = (body as { compliance?: unknown } | undefined)?.compliance;
    if (compliance) log("attestation", "Received signed compliance attestation for the result", compliance);
    log("result", "Skill returned 200 with data", { status: res.status });
  } else {
    log("result", `Skill call finished with status ${res.status}`, { status: res.status, body });
  }

  return { status: res.status, body, settlement, steps };
};

// Single-skill invocation for the skills page: an agent calls exactly one
// of our own skills (discover -> 402 -> pay -> 200/403), no scripted
// sequence attached.
export const invokeSkill = async ({
  accountId,
  privateKey,
  serverUrl,
  skillId,
  params,
}: InvokeSkillOptions): Promise<InvokeSkillResult> => {
  const query = params && Object.keys(params).length > 0 ? `?${new URLSearchParams(params).toString()}` : "";
  const url = `${serverUrl}/skills/${skillId}${query}`;
  return runInvoke({ accountId, privateKey, url, local: true });
};

export interface InvokeExternalSkillOptions {
  accountId: string;
  privateKey: string;
  // Full absolute URL — the caller (the /invoke-external route) is
  // responsible for only ever passing a URL that's actually a registered
  // marketplace entry, not an arbitrary caller-supplied target.
  url: string;
  params?: Record<string, string>;
}

// Marketplace invocation: calls a third-party skill server directly, paying
// it from our own agent identity — no local firewall/attestation applies,
// since that server is someone else's, not ours.
export const invokeExternalSkill = async ({
  accountId,
  privateKey,
  url,
  params,
}: InvokeExternalSkillOptions): Promise<InvokeSkillResult> => {
  const hasQuery = url.includes("?");
  const query =
    params && Object.keys(params).length > 0 ? `${hasQuery ? "&" : "?"}${new URLSearchParams(params).toString()}` : "";
  return runInvoke({ accountId, privateKey, url: `${url}${query}`, local: false });
};

export const runDemo = async ({ accountId, privateKey, serverUrl, onEvent }: RunDemoOptions): Promise<void> => {
  const { fetchWithPayment, httpClient } = buildAgentClient(accountId, privateKey);

  const callSkill = async (label: string, path: string) => {
    onEvent({ type: "call-start", label, path });
    const url = `${serverUrl}${path}`;
    const res = await fetchWithPayment(url, { headers: { "x-agent-account": accountId } });
    const body = await res.json();

    if (res.status === 403) {
      onEvent({ type: "firewall-deny", label, attempt: 0, body });
      return { status: res.status, body };
    }

    let settlement: { success: boolean; transaction: string; payer?: string } | undefined;
    if (res.status === 200) {
      const s = httpClient.getPaymentSettleResponse((name) => res.headers.get(name));
      if (s) settlement = { success: s.success, transaction: s.transaction, payer: s.payer };
    }

    onEvent({ type: "call-result", label, path, status: res.status, body, settlement });
    return { status: res.status, body };
  };

  try {
    const registryRes = await fetch(`${serverUrl}/registry`);
    const registry = (await registryRes.json()) as { topicId: string; skills: unknown };
    onEvent({ type: "registry", topicId: registry.topicId, skills: registry.skills });

    await callSkill("yield-scan", "/skills/yield-scan");
    await callSkill("wallet-risk-score", `/skills/wallet-risk-score?accountId=${accountId}`);

    for (let i = 0; i < 10; i++) {
      const { status } = await callSkill("yield-scan (over cap)", "/skills/yield-scan");
      if (status === 403) break;
    }

    onEvent({ type: "done" });
  } catch (err) {
    onEvent({ type: "error", message: err instanceof Error ? err.message : String(err) });
  }
};
