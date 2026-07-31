import type { SkillProvider, SkillProduct, SkillResult } from "../../core/provider.js";
import { mirrorNodeBaseUrl } from "../../hcs/mirror.js";

const PRODUCT: SkillProduct = {
  id: "wallet-risk-score",
  description: "Scores a Hedera account (age, tx history, token associations) with a transparent weighted rule set",
  asset: "0.0.0", // native HBAR, per @x402/hedera's asset identifier convention
  priceAtomic: "2000000", // 0.02 HBAR
  paramsSchema: { accountId: { type: "string", required: true } },
};

// Transparent, deterministic weights — not ML (PRD non-goal). Each factor is
// normalized to 0..100 against a documented cap, then combined by weight.
const WEIGHTS = { age: 0.4, txHistory: 0.4, tokenAssociations: 0.2 } as const;
const AGE_CAP_DAYS = 365;
const TX_SAMPLE_LIMIT = 100; // most recent N transactions — not a full historical scan
const TOKEN_ASSOCIATION_CAP = 20;

interface MirrorAccountResponse {
  created_timestamp: string;
  deleted: boolean;
  balance: { balance: number; tokens: unknown[] };
}

interface MirrorTransactionsResponse {
  transactions: unknown[];
}

const clamp0to100 = (value: number): number => Math.max(0, Math.min(100, value));

const scoreAge = (createdTimestamp: string, nowMs: number): number => {
  const createdMs = Number(createdTimestamp.split(".")[0]) * 1000;
  const ageDays = (nowMs - createdMs) / (1000 * 60 * 60 * 24);
  return clamp0to100((ageDays / AGE_CAP_DAYS) * 100);
};

const scoreTxHistory = (sampledTxCount: number): number =>
  clamp0to100((sampledTxCount / TX_SAMPLE_LIMIT) * 100);

const scoreTokenAssociations = (tokenCount: number): number =>
  clamp0to100((tokenCount / TOKEN_ASSOCIATION_CAP) * 100);

// Hedera testnet Mirror Node REST API directly — no third-party dependency,
// nothing rate-limited, nothing that goes down mid-demo (PRD §7).
export class WalletRiskScoreProvider implements SkillProvider {
  readonly id = "wallet-risk-score";

  constructor(
    private readonly hederaNetwork: string,
    private readonly fetchImpl: typeof fetch = fetch,
  ) {}

  catalog(): SkillProduct[] {
    return [PRODUCT];
  }

  async fetch(productId: string, params: Record<string, string>): Promise<SkillResult> {
    if (productId !== PRODUCT.id) throw new Error(`Unknown product: ${productId}`);
    const accountId = params.accountId;
    if (!accountId) throw new Error("Missing required param: accountId");

    const base = mirrorNodeBaseUrl(this.hederaNetwork);

    const accountRes = await this.fetchImpl(`${base}/api/v1/accounts/${accountId}`);
    if (!accountRes.ok) throw new Error(`Mirror node error ${accountRes.status} for account ${accountId}`);
    const account = (await accountRes.json()) as MirrorAccountResponse;

    const txRes = await this.fetchImpl(
      `${base}/api/v1/transactions?account.id=${accountId}&limit=${TX_SAMPLE_LIMIT}&order=desc`,
    );
    if (!txRes.ok) throw new Error(`Mirror node error ${txRes.status} for transactions of ${accountId}`);
    const txBody = (await txRes.json()) as MirrorTransactionsResponse;

    const now = Date.now();
    const ageDays = Math.floor((now - Number(account.created_timestamp.split(".")[0]) * 1000) / 86_400_000);
    const tokenAssociations = account.balance.tokens.length;
    const sampledTxCount = txBody.transactions.length;

    const breakdown = {
      age: scoreAge(account.created_timestamp, now),
      txHistory: scoreTxHistory(sampledTxCount),
      tokenAssociations: scoreTokenAssociations(tokenAssociations),
    };

    const score = Math.round(
      breakdown.age * WEIGHTS.age +
        breakdown.txHistory * WEIGHTS.txHistory +
        breakdown.tokenAssociations * WEIGHTS.tokenAssociations,
    );

    return {
      data: {
        accountId,
        score,
        deleted: account.deleted,
        factors: {
          accountAgeDays: ageDays,
          sampledTransactionCount: sampledTxCount,
          sampledTransactionLimit: TX_SAMPLE_LIMIT,
          tokenAssociations,
        },
        breakdown,
        weights: WEIGHTS,
      },
      asOf: new Date().toISOString(),
      providerId: this.id,
      attestable: true,
    };
  }
}
