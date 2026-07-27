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

export interface RegistryEnvelope<T extends SkillManifest = SkillManifest> {
  p: typeof REGISTRY_PROTOCOL_TAG;
  op: "register" | "update";
  skill: T;
  ts: number;
}

export const buildEnvelope = <T extends SkillManifest>(
  op: "register" | "update",
  skill: T,
  ts: number,
): RegistryEnvelope<T> => ({ p: REGISTRY_PROTOCOL_TAG, op, skill, ts });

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
    byKey.set(`${e.skill.name}@${e.skill.version}`, e.skill);
  }
  return [...byKey.values()];
};
