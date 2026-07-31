import { describe, it, expect, vi } from "vitest";
import { PrivateKey } from "@hashgraph/sdk";
import { signClaim, withAttestation, type AttestationDeps } from "../src/attestation/attest.js";
import type { HederaSigner } from "../src/hedera/client.js";

const buildSigner = (): HederaSigner => {
  const privateKey = PrivateKey.generateED25519();
  return { client: {} as never, operatorId: "0.0.9999", privateKey };
};

describe("signClaim", () => {
  it("produces a claim whose signature verifies against the signer's public key", () => {
    const signer = buildSigner();
    const claim = signClaim(signer, "yield-scan", { rank: 1 }, 12345);

    expect(claim.skillId).toBe("yield-scan");
    expect(claim.policyChecksPassed).toBe(true);
    expect(claim.outputHash).toMatch(/^[a-f0-9]{64}$/);

    const payload = Buffer.from(
      JSON.stringify({
        skillId: claim.skillId,
        outputHash: claim.outputHash,
        policyChecksPassed: claim.policyChecksPassed,
        ts: claim.ts,
      }),
      "utf-8",
    );
    const verified = signer.privateKey.publicKey.verify(payload, Buffer.from(claim.signature, "hex"));
    expect(verified).toBe(true);
  });

  it("produces a different outputHash for different data", () => {
    const signer = buildSigner();
    const a = signClaim(signer, "yield-scan", { rank: 1 }, 1);
    const b = signClaim(signer, "yield-scan", { rank: 2 }, 1);
    expect(a.outputHash).not.toBe(b.outputHash);
  });
});

describe("withAttestation", () => {
  it("wraps the handler's body with a signed compliance claim and logs a hash-only audit entry", async () => {
    const signer = buildSigner();
    const logEntry = vi.fn().mockResolvedValue(undefined);
    const deps: AttestationDeps = { signer, logEntry, now: () => 42 };

    const handler = withAttestation(deps, async () => ({
      product: "yield-scan",
      data: { pools: [] },
      asOf: "2026-07-24T00:00:00.000Z",
      providerId: "yield-scan",
    }));

    const jsonSpy = vi.fn((body: unknown) => ({ body }));
    const c = {
      req: { path: "/skills/yield-scan", header: () => "0.0.111" },
      json: jsonSpy,
    } as never;

    await handler(c);

    expect(jsonSpy).toHaveBeenCalledTimes(1);
    const responseBody = jsonSpy.mock.calls[0]?.[0] as { compliance?: { skillId: string } };
    expect(responseBody.compliance?.skillId).toBe("yield-scan");

    expect(logEntry).toHaveBeenCalledWith(
      expect.objectContaining({ p: "skills402-audit", type: "attestation", skillId: "yield-scan", ts: 42 }),
    );
    const loggedEntry = logEntry.mock.calls[0]?.[0] as { claimHash?: string };
    expect(loggedEntry.claimHash).toMatch(/^[a-f0-9]{64}$/);
  });
});
