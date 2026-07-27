import { describe, it, expect, afterEach, vi } from "vitest";
import { loadConfig, loadOperatorConfig } from "../src/core/config.js";

afterEach(() => vi.unstubAllEnvs());

const stubAll = () => {
  vi.stubEnv("HEDERA_NETWORK", "hedera:testnet");
  vi.stubEnv("FACILITATOR_URL", "https://api.testnet.blocky402.com");
  vi.stubEnv("PAY_TO_ACCOUNT", "0.0.1234");
  vi.stubEnv("REGISTRY_TOPIC_ID", "0.0.1111");
  vi.stubEnv("AUDIT_TOPIC_ID", "0.0.2222");
  vi.stubEnv("PORT", "4021");
};

describe("loadConfig", () => {
  it("throws when a required env var is missing", () => {
    vi.stubEnv("HEDERA_NETWORK", "");
    vi.stubEnv("FACILITATOR_URL", "");
    vi.stubEnv("PAY_TO_ACCOUNT", "");
    vi.stubEnv("REGISTRY_TOPIC_ID", "");
    vi.stubEnv("AUDIT_TOPIC_ID", "");
    expect(() => loadConfig()).toThrow(/FACILITATOR_URL|HEDERA_NETWORK|PAY_TO_ACCOUNT|REGISTRY_TOPIC_ID|AUDIT_TOPIC_ID/);
  });

  it("returns a typed config when all vars are present, defaulting the spend cap", () => {
    stubAll();
    expect(loadConfig()).toEqual({
      hederaNetwork: "hedera:testnet",
      facilitatorUrl: "https://api.testnet.blocky402.com",
      payToAccount: "0.0.1234",
      port: 4021,
      registryTopicId: "0.0.1111",
      auditTopicId: "0.0.2222",
      sessionSpendCapHbar: "1",
    });
  });

  it("honors an explicit spend cap override", () => {
    stubAll();
    vi.stubEnv("SESSION_SPEND_CAP_HBAR", "5");
    expect(loadConfig().sessionSpendCapHbar).toBe("5");
  });
});

describe("loadOperatorConfig", () => {
  it("throws when the operator key is missing", () => {
    vi.stubEnv("HEDERA_OPERATOR_ID", "0.0.9999");
    vi.stubEnv("HEDERA_OPERATOR_KEY", "");
    expect(() => loadOperatorConfig()).toThrow(/HEDERA_OPERATOR_KEY/);
  });

  it("returns operator id/key when both are present", () => {
    vi.stubEnv("HEDERA_OPERATOR_ID", "0.0.9999");
    vi.stubEnv("HEDERA_OPERATOR_KEY", "302e...");
    expect(loadOperatorConfig()).toEqual({ operatorId: "0.0.9999", operatorKey: "302e..." });
  });
});
