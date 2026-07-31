import type { SkillProvider, SkillProduct, SkillResult } from "../../core/provider.js";

const PRODUCT: SkillProduct = {
  id: "yield-scan",
  description: "Ranks stablecoin lending yields across major DeFi protocols",
  asset: "0.0.0", // native HBAR, per @x402/hedera's asset identifier convention
  priceAtomic: "1000000", // 0.01 HBAR
  paramsSchema: {},
};

const YIELDS_URL = "https://yields.llama.fi/pools";
const MIN_TVL_USD = 1_000_000;
const DEFAULT_LIMIT = 10;
const MAX_LIMIT = 25;

interface DefiLlamaPool {
  chain: string;
  project: string;
  symbol: string;
  tvlUsd: number;
  apy: number | null;
  apyBase: number | null;
  apyReward: number | null;
  stablecoin: boolean;
  pool: string;
}

interface DefiLlamaResponse {
  status: string;
  data: DefiLlamaPool[];
}

// Public aggregator, no auth. Fetch is injectable so contract tests stay
// offline (see test/provider-contract.test.ts).
export class YieldScanProvider implements SkillProvider {
  readonly id = "yield-scan";

  constructor(private readonly fetchImpl: typeof fetch = fetch) {}

  catalog(): SkillProduct[] {
    return [PRODUCT];
  }

  async fetch(productId: string, params: Record<string, string>): Promise<SkillResult> {
    if (productId !== PRODUCT.id) throw new Error(`Unknown product: ${productId}`);

    const res = await this.fetchImpl(YIELDS_URL);
    if (!res.ok) throw new Error(`DefiLlama yields request failed: ${res.status}`);
    const body = (await res.json()) as DefiLlamaResponse;

    const requestedLimit = Number(params.limit ?? DEFAULT_LIMIT);
    const limit = Math.min(
      MAX_LIMIT,
      Math.max(1, Number.isFinite(requestedLimit) ? requestedLimit : DEFAULT_LIMIT),
    );

    const pools = body.data
      .filter((p) => p.stablecoin && p.tvlUsd >= MIN_TVL_USD && typeof p.apy === "number")
      .sort((a, b) => (b.apy ?? 0) - (a.apy ?? 0))
      .slice(0, limit)
      .map((p) => ({
        chain: p.chain,
        project: p.project,
        symbol: p.symbol,
        apy: p.apy,
        apyBase: p.apyBase,
        apyReward: p.apyReward,
        tvlUsd: p.tvlUsd,
        pool: p.pool,
      }));

    return {
      data: { pools, minTvlUsd: MIN_TVL_USD, source: YIELDS_URL },
      asOf: new Date().toISOString(),
      providerId: this.id,
      attestable: true,
    };
  }
}
