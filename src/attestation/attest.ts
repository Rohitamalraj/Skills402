import type { Context } from "hono";
import { createHash } from "node:crypto";
import type { HederaSigner } from "../hedera/client.js";
import type { AttestationLogEntry } from "../hcs/audit.js";
import { productIdFromPath } from "../core/catalog.js";

export interface ComplianceClaim {
  skillId: string;
  outputHash: string;
  policyChecksPassed: boolean;
  ts: number;
  signature: string;
  publicKey: string;
}

export interface AttestationDeps {
  signer: HederaSigner;
  logEntry: (entry: AttestationLogEntry) => Promise<void>;
  now?: () => number;
}

const sha256Hex = (value: unknown): string =>
  createHash("sha256").update(JSON.stringify(value)).digest("hex");

// v1 compliance attestation: a signed claim + consensus-timestamped audit log
// entry, not a ZK proof (see PRD §5.3/§13 for the roadmap). Real cryptographic
// properties (signature + consensus timestamp) without building ZK circuits
// in a week.
export const signClaim = (
  signer: HederaSigner,
  skillId: string,
  data: unknown,
  ts: number,
): ComplianceClaim => {
  const outputHash = sha256Hex(data);
  const payload = JSON.stringify({ skillId, outputHash, policyChecksPassed: true, ts });
  const signatureBytes = signer.privateKey.sign(Buffer.from(payload, "utf-8"));
  return {
    skillId,
    outputHash,
    policyChecksPassed: true,
    ts,
    signature: Buffer.from(signatureBytes).toString("hex"),
    publicKey: signer.privateKey.publicKey.toStringRaw(),
  };
};

type SkillHandlerResult = Record<string, unknown> & { data: unknown };

export const withAttestation = (
  deps: AttestationDeps,
  handler: (c: Context) => Promise<SkillHandlerResult>,
) => {
  const now = deps.now ?? (() => Date.now());

  return async (c: Context) => {
    const body = await handler(c);
    const skillId = productIdFromPath(c.req.path);
    const ts = now();
    const claim = signClaim(deps.signer, skillId, body.data, ts);

    // Only a hash of the claim is logged on-chain — the full payload already
    // travels in the HTTP response, no need to duplicate it on the topic.
    await deps.logEntry({
      p: "skills402-audit",
      type: "attestation",
      skillId,
      payer: c.req.header("x-agent-account"),
      claimHash: sha256Hex(claim),
      ts,
    });

    return c.json({ ...body, compliance: claim });
  };
};
