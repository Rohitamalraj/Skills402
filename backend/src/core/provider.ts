export interface ParamsSchema {
  [param: string]: { type: "string"; required: boolean };
}

export interface SkillProduct {
  id: string;
  description: string;
  asset: string;
  priceAtomic: string;
  paramsSchema: ParamsSchema;
  freshnessWindowSec?: number;
}

export interface SkillResult {
  data: unknown;
  asOf: string;
  providerId: string;
  attestable?: boolean;
}

export interface SkillProvider {
  readonly id: string;
  catalog(): SkillProduct[];
  fetch(productId: string, params: Record<string, string>): Promise<SkillResult>;
}
