import type { SkillProvider, SkillProduct, SkillResult } from "../core/provider.js";
import { YieldScanProvider } from "./yield-scan/provider.js";
import { WalletRiskScoreProvider } from "./wallet-risk-score/provider.js";

// Dispatches by product id to whichever sub-provider owns it. Both must-ship
// skills (PRD §7) are always active — no DATA_PROVIDER-style switch needed.
export class CompositeSkillProvider implements SkillProvider {
  readonly id = "skills402";
  private readonly providers: SkillProvider[];
  private readonly byProductId = new Map<string, SkillProvider>();

  constructor(providers: SkillProvider[]) {
    this.providers = providers;
    for (const provider of providers) {
      for (const product of provider.catalog()) {
        this.byProductId.set(product.id, provider);
      }
    }
  }

  catalog(): SkillProduct[] {
    return this.providers.flatMap((p) => p.catalog());
  }

  fetch(productId: string, params: Record<string, string>): Promise<SkillResult> {
    const provider = this.byProductId.get(productId);
    if (!provider) throw new Error(`Unknown product: ${productId}`);
    return provider.fetch(productId, params);
  }
}

export const createSkillProvider = (hederaNetwork: string): SkillProvider =>
  new CompositeSkillProvider([new YieldScanProvider(), new WalletRiskScoreProvider(hederaNetwork)]);
