import { describe, it, expect } from "vitest";
import type { SkillProduct } from "../src/core/provider.js";
import { validateRequest, productIdFromPath, priceForProduct } from "../src/core/catalog.js";

const CATALOG: SkillProduct[] = [
  {
    id: "yield-scan",
    description: "d",
    asset: "HBAR",
    priceAtomic: "1000000",
    paramsSchema: {},
  },
  {
    id: "wallet-risk-score",
    description: "d",
    asset: "HBAR",
    priceAtomic: "2000000",
    paramsSchema: { accountId: { type: "string", required: true } },
  },
];

describe("catalog helpers", () => {
  it("returns 404 for unknown product", () => {
    expect(validateRequest(CATALOG, "nope", {})).toEqual({ status: 404, message: expect.any(String) });
  });

  it("returns 400 when a required param is missing", () => {
    expect(validateRequest(CATALOG, "wallet-risk-score", {})).toEqual({ status: 400, message: expect.any(String) });
  });

  it("returns null for a valid request", () => {
    expect(validateRequest(CATALOG, "wallet-risk-score", { accountId: "0.0.1234" })).toBeNull();
  });

  it("extracts product id from a resource path", () => {
    expect(productIdFromPath("/skills/yield-scan")).toBe("yield-scan");
  });

  it("maps a product to its HBAR price object", () => {
    expect(priceForProduct(CATALOG, "yield-scan")).toEqual({ amount: "1000000", asset: "HBAR" });
  });

  it("throws on unknown product id", () => {
    expect(() => priceForProduct(CATALOG, "does-not-exist")).toThrow();
  });
});
