import { Client, PrivateKey, TopicMessageSubmitTransaction } from "@hashgraph/sdk";
import type { OperatorConfig } from "../core/config.js";

export interface HederaSigner {
  client: Client;
  operatorId: string;
  privateKey: PrivateKey;
}

const parsePrivateKey = (raw: string): PrivateKey => {
  try {
    return PrivateKey.fromStringECDSA(raw);
  } catch {
    return PrivateKey.fromStringED25519(raw);
  }
};

// One operator key does double duty for the hackathon: submitting HCS
// registry/audit messages and signing attestation claims. This is a
// documented v1 simplification (see README) — never the agent's payer key.
export const buildOperatorSigner = (config: OperatorConfig): HederaSigner => {
  const privateKey = parsePrivateKey(config.operatorKey);
  const client = Client.forTestnet().setOperator(config.operatorId, privateKey);
  return { client, operatorId: config.operatorId, privateKey };
};

export const submitTopicMessage = async (
  signer: HederaSigner,
  topicId: string,
  payload: unknown,
): Promise<{ transactionId: string }> => {
  const tx = await new TopicMessageSubmitTransaction({
    topicId,
    message: JSON.stringify(payload),
  }).execute(signer.client);
  const receipt = await tx.getReceipt(signer.client);
  if (receipt.status.toString() !== "SUCCESS") {
    throw new Error(`HCS submit to ${topicId} failed: ${receipt.status.toString()}`);
  }
  return { transactionId: tx.transactionId?.toString() ?? "" };
};
