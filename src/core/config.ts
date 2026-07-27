export interface ServerConfig {
  hederaNetwork: string;
  facilitatorUrl: string;
  payToAccount: string;
  port: number;
  registryTopicId: string;
  auditTopicId: string;
  sessionSpendCapHbar: string;
}

export interface OperatorConfig {
  operatorId: string;
  operatorKey: string;
}

const required = (name: string): string => {
  const value = process.env[name];
  if (!value) throw new Error(`Missing required env var: ${name}`);
  return value;
};

export const loadConfig = (): ServerConfig => ({
  hederaNetwork: required("HEDERA_NETWORK"),
  facilitatorUrl: required("FACILITATOR_URL"),
  payToAccount: required("PAY_TO_ACCOUNT"),
  port: Number(process.env.PORT ?? "4021"),
  registryTopicId: required("REGISTRY_TOPIC_ID"),
  auditTopicId: required("AUDIT_TOPIC_ID"),
  sessionSpendCapHbar: process.env.SESSION_SPEND_CAP_HBAR ?? "1",
});

// Kept separate from ServerConfig: this key signs HCS writes + attestation
// claims and must never flow through app.ts / route handlers or agent-facing
// context, only the hedera client builder.
export const loadOperatorConfig = (): OperatorConfig => ({
  operatorId: required("HEDERA_OPERATOR_ID"),
  operatorKey: required("HEDERA_OPERATOR_KEY"),
});
