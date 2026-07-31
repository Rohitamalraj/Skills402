"use client";

import { useEffect, useState } from "react";
import SectionHeader from "./SectionHeader";
import ActivityLog from "./ActivityLog";
import ResultPanel, { type InvokeResult } from "./ResultPanel";
import { API_BASE } from "@/lib/api";

interface Product {
  id: string;
  description: string;
  asset: string;
  priceAtomic: string;
  paramsSchema: Record<string, { required?: boolean }>;
}

const dataSource: Record<string, string> = {
  "yield-scan": "DefiLlama public yields endpoint",
  "wallet-risk-score": "Hedera testnet Mirror Node REST API directly",
};

const accent: Record<string, string> = {
  "yield-scan": "#FFD600",
  "wallet-risk-score": "#FF6B35",
};

function hbar(priceAtomic: string): string {
  return `${(Number(priceAtomic) / 1e8).toFixed(2)} HBAR`;
}

export default function Skills() {
  const [products, setProducts] = useState<Product[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [accountInputs, setAccountInputs] = useState<Record<string, string>>({});
  const [pending, setPending] = useState<Record<string, boolean>>({});
  const [results, setResults] = useState<Record<string, InvokeResult>>({});

  useEffect(() => {
    fetch(`${API_BASE}/catalog`)
      .then((res) => res.json())
      .then((data) => setProducts(data.products))
      .catch(() => setError("Could not reach the gateway. Is the server running?"));
  }, []);

  const callSkill = async (product: Product) => {
    setPending((p) => ({ ...p, [product.id]: true }));
    try {
      const custom = accountInputs[product.id]?.trim();
      const query = custom ? `?accountId=${encodeURIComponent(custom)}` : "";
      const res = await fetch(`${API_BASE}/invoke/${product.id}${query}`);
      const body = (await res.json()) as InvokeResult;
      setResults((r) => ({ ...r, [product.id]: body }));
    } catch {
      setResults((r) => ({
        ...r,
        [product.id]: { status: 0, body: { error: "Could not reach the gateway" } },
      }));
    } finally {
      setPending((p) => ({ ...p, [product.id]: false }));
    }
  };

  return (
    <section
      id="skills"
      className="flex flex-col w-full bg-[#0A0A0A] py-16 px-6 md:py-[100px] md:px-[120px] gap-12 md:gap-[64px]"
    >
      <SectionHeader
        label="[01] // SKILLS"
        title={"CALL A SKILL.\nGET PAID DATA BACK."}
        subtitle="EACH CARD BELOW IS A LIVE, METERED ENDPOINT. INVOKING ONE SIGNS A PAYMENT, SETTLES IT ON HEDERA, AND RETURNS A SIGNED ATTESTATION ALONGSIDE THE RESULT."
      />

      {error && (
        <div className="border border-[#FF6B35] bg-[#1A1A1A] p-6">
          <p className="font-ibm-mono text-[12px] text-[#FF6B35] tracking-[1px]">{error}</p>
        </div>
      )}

      {!products && !error && (
        <p className="font-ibm-mono text-[12px] text-[#555] tracking-[1px]">LOADING SKILLS...</p>
      )}

      <div className="flex flex-col md:flex-row w-full gap-[2px]">
        {products?.map((p) => {
          const needsAccount = !!p.paramsSchema?.accountId?.required;
          return (
            <div
              key={p.id}
              className="flex flex-col gap-5 p-8 md:p-[32px] border w-full md:flex-1 bg-[#111111]"
              style={{ borderColor: accent[p.id] ?? "#2D2D2D" }}
            >
              <div className="w-[40px] h-[40px] shrink-0" style={{ backgroundColor: accent[p.id] ?? "#888" }} />
              <h3 className="font-grotesk text-[18px] font-bold text-[#F5F5F0] tracking-[1px] leading-[1.2]">
                {p.id}
              </h3>
              <p className="font-ibm-mono text-[12px] text-[#666666] tracking-[1px] leading-[1.6]">
                {p.description.toUpperCase()}
              </p>
              <p className="font-ibm-mono text-[10px] text-[#444] tracking-[1px] leading-[1.6]">
                SOURCE: {(dataSource[p.id] ?? "").toUpperCase()}
              </p>
              <div
                className="flex items-center justify-center h-[28px] px-[12px] bg-[#1A1A1A] border w-fit"
                style={{ borderColor: accent[p.id] ?? "#888" }}
              >
                <span className="font-ibm-mono text-[11px] tracking-[2px]" style={{ color: accent[p.id] ?? "#888" }}>
                  {hbar(p.priceAtomic)} / CALL
                </span>
              </div>

              {needsAccount && (
                <input
                  type="text"
                  placeholder="HEDERA ACCOUNT ID (OPTIONAL)"
                  value={accountInputs[p.id] ?? ""}
                  onChange={(e) => setAccountInputs((a) => ({ ...a, [p.id]: e.target.value }))}
                  className="h-[40px] px-3 bg-[#0A0A0A] border border-[#2D2D2D] font-ibm-mono text-[11px] text-[#F5F5F0] tracking-[1px] placeholder:text-[#444] focus:outline-none focus:border-[#888]"
                />
              )}

              <button
                onClick={() => callSkill(p)}
                disabled={pending[p.id]}
                className="flex items-center justify-center h-[48px] bg-[#FFD600] hover:bg-[#e6c200] disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
              >
                <span className="font-grotesk text-[11px] font-bold text-[#0A0A0A] tracking-[2px]">
                  {pending[p.id] ? "CALLING..." : "CALL SKILL"}
                </span>
              </button>

              {results[p.id]?.steps && results[p.id].steps!.length > 0 && (
                <ActivityLog steps={results[p.id].steps!} />
              )}
              {results[p.id] && <ResultPanel result={results[p.id]} />}
            </div>
          );
        })}
      </div>
    </section>
  );
}
