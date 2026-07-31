import type { HederaSigner } from "../hedera/client.js";
import { submitTopicMessage } from "../hedera/client.js";
import { readTopicMessages, type FetchFn } from "./mirror.js";

export const AUDIT_PROTOCOL_TAG = "skills402-audit" as const;

export interface FirewallLogEntry {
  p: typeof AUDIT_PROTOCOL_TAG;
  type: "firewall";
  payer: string;
  decision: "allow" | "deny";
  reason?: string;
  skillId?: string;
  amountTinybar?: string;
  ts: number;
}

export interface AttestationLogEntry {
  p: typeof AUDIT_PROTOCOL_TAG;
  type: "attestation";
  skillId: string;
  payer?: string;
  claimHash: string;
  ts: number;
}

export type AuditLogEntry = FirewallLogEntry | AttestationLogEntry;

export const writeAuditEntry = (
  signer: HederaSigner,
  topicId: string,
  entry: AuditLogEntry,
): Promise<{ transactionId: string }> => submitTopicMessage(signer, topicId, entry);

const isAuditLogEntry = (value: unknown): value is AuditLogEntry =>
  typeof value === "object" &&
  value !== null &&
  (value as { p?: unknown }).p === AUDIT_PROTOCOL_TAG;

export const readAuditEntries = async (
  hederaNetwork: string,
  topicId: string,
  fetchImpl?: FetchFn,
): Promise<AuditLogEntry[]> => {
  const messages = await readTopicMessages(hederaNetwork, topicId, fetchImpl);
  return messages.filter(isAuditLogEntry);
};

// Reconstructs each payer's spend within the current rolling window from
// already-logged "allow" entries, so a server restart doesn't silently reset
// caps for free. `windowMs` must match the firewall's rolling-window size.
export const replaySpendFromAudit = (
  entries: AuditLogEntry[],
  windowMs: number,
  now: number,
): Map<string, number> => {
  const spend = new Map<string, number>();
  const cutoff = now - windowMs;
  for (const e of entries) {
    if (e.type !== "firewall" || e.decision !== "allow") continue;
    if (e.ts < cutoff) continue;
    const amount = Number(e.amountTinybar ?? "0");
    spend.set(e.payer, (spend.get(e.payer) ?? 0) + amount);
  }
  return spend;
};
