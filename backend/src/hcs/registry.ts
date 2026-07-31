import type { HederaSigner } from "../hedera/client.js";
import { submitTopicMessage } from "../hedera/client.js";
import { readTopicMessages, type FetchFn } from "./mirror.js";

// Real HCS-26 ("Decentralized Agent Skills Registry") models discovery as a
// directory topic -> version registry -> HCS-1 manifest graph, published via
// a hosted Registry Broker service. No TypeScript client exists yet for it
// (confirmed against Hashgraph Online's own docs) and the broker is extra
// infra we don't want mid-hackathon. This is a deliberately simplified,
// single-topic variant "informed by" that pattern: one topic, each message
// carries the full manifest inline. Not a claim of HCS-26 spec compliance —
// see README known v1 limitations.
export const REGISTRY_PROTOCOL_TAG = "skills402-hcs26" as const;

export type SkillManifest = Record<string, unknown> & { name: string; version: string };

export type RegistrySource = "builtin" | "community";

export interface RegistryEnvelope<T extends SkillManifest = SkillManifest> {
  p: typeof REGISTRY_PROTOCOL_TAG;
  op: "register" | "update";
  skill: T;
  ts: number;
  // Absent on envelopes published before the marketplace feature existed —
  // resolveCatalog treats those as "builtin" so old entries don't suddenly
  // render as unvetted community submissions.
  source?: RegistrySource;
}

export const buildEnvelope = <T extends SkillManifest>(
  op: "register" | "update",
  skill: T,
  ts: number,
  source: RegistrySource,
): RegistryEnvelope<T> => ({ p: REGISTRY_PROTOCOL_TAG, op, skill, ts, source });

export const publishToRegistry = (
  signer: HederaSigner,
  topicId: string,
  envelope: RegistryEnvelope,
): Promise<{ transactionId: string }> => submitTopicMessage(signer, topicId, envelope);

const isRegistryEnvelope = (value: unknown): value is RegistryEnvelope =>
  typeof value === "object" &&
  value !== null &&
  (value as { p?: unknown }).p === REGISTRY_PROTOCOL_TAG;

export const readRegistryEnvelopes = async (
  hederaNetwork: string,
  topicId: string,
  fetchImpl?: FetchFn,
): Promise<RegistryEnvelope[]> => {
  const messages = await readTopicMessages(hederaNetwork, topicId, fetchImpl);
  return messages.filter(isRegistryEnvelope);
};

// Latest register/update per (name, version) wins — Mirror Node returns
// messages in consensus order, so a later message for the same key overwrites
// an earlier one in the map.
export const resolveCatalog = (envelopes: RegistryEnvelope[]): SkillManifest[] => {
  const byKey = new Map<string, SkillManifest>();
  for (const e of envelopes) {
    byKey.set(`${e.skill.name}@${e.skill.version}`, { ...e.skill, _source: e.source ?? "builtin" });
  }
  return [...byKey.values()];
};

// Community submissions always carry commerce.call_url (see
// buildCommunityManifest below); the two hand-published builtin manifests
// don't, since they're called through the in-process provider, not an
// external URL — resolveCallUrl deliberately returns undefined for those
// rather than guessing at their placeholder api_base.
export const resolveCallUrl = (manifest: SkillManifest): string | undefined => {
  const commerce = manifest.commerce as { call_url?: string } | undefined;
  return typeof commerce?.call_url === "string" ? commerce.call_url : undefined;
};

export interface PublishSkillInput {
  name: string;
  description: string;
  endpointUrl: string;
  priceHbar: string;
  payTo: string;
  requiredParams: string[];
}

const SLUG_RE = /^[a-z0-9][a-z0-9-]{1,40}$/;
const HEDERA_ACCOUNT_RE = /^0\.0\.\d+$/;
const PARAM_NAME_RE = /^[a-zA-Z_][a-zA-Z0-9_]*$/;

// Names already served in-process by this gateway — a community submission
// reusing one of these could otherwise shadow the builtin entry in
// resolveCatalog's "last write wins" map.
export const validatePublishInput = (
  input: Partial<PublishSkillInput>,
  reservedNames: Set<string>,
): { ok: true; input: PublishSkillInput } | { ok: false; error: string } => {
  const name = input.name?.trim().toLowerCase() ?? "";
  if (!SLUG_RE.test(name)) {
    return { ok: false, error: "name must be lowercase letters/numbers/dashes, 2-41 chars" };
  }
  if (reservedNames.has(name)) {
    return { ok: false, error: `"${name}" is reserved for a built-in skill` };
  }

  const description = input.description?.trim() ?? "";
  if (!description || description.length > 500) {
    return { ok: false, error: "description is required (max 500 chars)" };
  }

  let endpointUrl: URL;
  try {
    endpointUrl = new URL(input.endpointUrl ?? "");
  } catch {
    return { ok: false, error: "endpointUrl must be a valid absolute URL" };
  }
  if (endpointUrl.protocol !== "http:" && endpointUrl.protocol !== "https:") {
    return { ok: false, error: "endpointUrl must be http:// or https://" };
  }

  const priceHbar = Number(input.priceHbar);
  if (!Number.isFinite(priceHbar) || priceHbar <= 0 || priceHbar > 1000) {
    return { ok: false, error: "priceHbar must be a positive number (up to 1000)" };
  }

  const payTo = input.payTo?.trim() ?? "";
  if (!HEDERA_ACCOUNT_RE.test(payTo)) {
    return { ok: false, error: "payTo must be a Hedera account id, e.g. 0.0.1234" };
  }

  const requiredParams = (input.requiredParams ?? []).map((p) => p.trim()).filter(Boolean);
  if (requiredParams.length > 10 || requiredParams.some((p) => !PARAM_NAME_RE.test(p))) {
    return { ok: false, error: "requiredParams must be up to 10 valid identifier names" };
  }

  return {
    ok: true,
    input: { name, description, endpointUrl: endpointUrl.toString(), priceHbar: input.priceHbar!, payTo, requiredParams },
  };
};

// Builds a manifest matching the shape of the hand-authored builtin
// manifests (src/skills/*/manifest.json) so Registry.tsx's rendering (price,
// network, attestation badges) works unchanged for community entries too.
export const buildCommunityManifest = (input: PublishSkillInput): SkillManifest => {
  const url = new URL(input.endpointUrl);
  return {
    name: input.name,
    version: "1.0.0",
    description: input.description,
    homepage: input.endpointUrl,
    author: "community",
    license: "UNSPECIFIED",
    skill: {
      name: input.name,
      category: "community",
      protocols: ["x402"],
      capabilities: [input.name],
    },
    api: {
      base_url: url.origin,
      authentication: { type: "x402", header: "PAYMENT-SIGNATURE" },
      endpoints: { [`GET ${url.pathname}`]: input.description },
    },
    commerce: {
      _note: "Community-submitted — reachability/schema-checked only, not vetted or endorsed by Skills402.",
      scheme: "exact",
      network: "hedera:testnet",
      price: { amount: String(Math.round(Number(input.priceHbar) * 1e8)), asset: "0.0.0" },
      payTo: input.payTo,
      call_url: input.endpointUrl,
      required_params: input.requiredParams,
    },
    compliance: {
      _note: "Skills402 extension",
      attestation_version: "unknown",
      publisher_account_id: input.payTo,
    },
  };
};
