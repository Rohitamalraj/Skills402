"use client";

import { useEffect, useState } from "react";
import SectionHeader from "./SectionHeader";
import ActivityLog from "./ActivityLog";
import ResultPanel, { type InvokeResult } from "./ResultPanel";
import { API_BASE, hashscanTopic } from "@/lib/api";

interface SkillManifest {
  name: string;
  version: string;
  description: string;
  commerce?: {
    price?: { amount: string; asset: string };
    network?: string;
    payTo?: string;
    call_url?: string;
    required_params?: string[];
  };
  compliance?: { attestation_version?: string; audit_topic_id?: string };
  _source?: "builtin" | "community";
}

interface PublishForm {
  name: string;
  description: string;
  endpointUrl: string;
  priceHbar: string;
  payTo: string;
  requiredParams: string;
}

const emptyForm: PublishForm = { name: "", description: "", endpointUrl: "", priceHbar: "", payTo: "", requiredParams: "" };

export default function Registry() {
  const [topicId, setTopicId] = useState<string | null>(null);
  const [skills, setSkills] = useState<SkillManifest[] | null>(null);
  const [error, setError] = useState<string | null>(null);

  const [showForm, setShowForm] = useState(false);
  const [form, setForm] = useState<PublishForm>(emptyForm);
  const [publishing, setPublishing] = useState(false);
  const [publishMsg, setPublishMsg] = useState<{ ok: boolean; text: string } | null>(null);

  const [paramInputs, setParamInputs] = useState<Record<string, Record<string, string>>>({});
  const [calling, setCalling] = useState<Record<string, boolean>>({});
  const [results, setResults] = useState<Record<string, InvokeResult>>({});

  const loadRegistry = () =>
    fetch(`${API_BASE}/registry`)
      .then((res) => res.json())
      .then((data) => {
        setTopicId(data.topicId);
        setSkills(data.skills);
      })
      .catch(() => setError("Could not reach the gateway. Is `npm run dev` running?"));

  useEffect(() => {
    loadRegistry();
  }, []);

  const publish = async () => {
    setPublishing(true);
    setPublishMsg(null);
    try {
      const requiredParams = form.requiredParams
        .split(",")
        .map((p) => p.trim())
        .filter(Boolean);
      const res = await fetch(`${API_BASE}/registry/publish`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ...form, requiredParams }),
      });
      const body = await res.json();
      if (!res.ok) {
        setPublishMsg({ ok: false, text: body.error ?? "Publish failed" });
        return;
      }
      setPublishMsg({ ok: true, text: "Published. Mirror Node ingestion takes a few seconds — refreshing below..." });
      setForm(emptyForm);
      for (const delay of [3000, 6000, 10000]) {
        await new Promise((r) => setTimeout(r, delay));
        await loadRegistry();
      }
    } catch {
      setPublishMsg({ ok: false, text: "Could not reach the gateway" });
    } finally {
      setPublishing(false);
    }
  };

  const callExternal = async (s: SkillManifest) => {
    const url = s.commerce?.call_url;
    if (!url) return;
    setCalling((c) => ({ ...c, [s.name]: true }));
    try {
      const params = paramInputs[s.name] ?? {};
      const res = await fetch(`${API_BASE}/invoke-external`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ url, params }),
      });
      const body = (await res.json()) as InvokeResult;
      setResults((r) => ({ ...r, [s.name]: body }));
    } catch {
      setResults((r) => ({ ...r, [s.name]: { status: 0, body: { error: "Could not reach the gateway" } } }));
    } finally {
      setCalling((c) => ({ ...c, [s.name]: false }));
    }
  };

  return (
    <section
      id="registry"
      className="flex flex-col w-full bg-[#0D0D0D] py-16 px-6 md:py-[100px] md:px-[120px] gap-12 md:gap-[64px]"
    >
      <SectionHeader
        label="[03] // ON-CHAIN REGISTRY"
        title={"DISCOVERY,\nON-CHAIN."}
        subtitle="GET /registry READS LIVE FROM THE HEDERA MIRROR NODE — THE SAME PATH AN OUTSIDE AGENT WOULD USE. ANYONE CAN LIST THEIR OWN SKILL HERE — THIS IS AN UNVETTED TESTNET DIRECTORY, NOT A CURATED STORE."
      />

      {error && (
        <div className="border border-[#FF6B35] bg-[#1A1A1A] p-6">
          <p className="font-ibm-mono text-[12px] text-[#FF6B35] tracking-[1px]">{error}</p>
        </div>
      )}

      <div className="flex items-center gap-3 flex-wrap">
        {topicId && (
          <a
            href={hashscanTopic(topicId)}
            target="_blank"
            rel="noopener noreferrer"
            className="flex items-center justify-between border border-[#FFD600] bg-[#1A1A1A] px-6 py-4 hover:bg-[#1F1F1F] transition-colors w-fit"
          >
            <span className="font-ibm-mono text-[11px] text-[#FFD600] tracking-[1.5px]">
              REGISTRY TOPIC {topicId} — VIEW ON HASHSCAN &gt;
            </span>
          </a>
        )}
        <button
          onClick={() => setShowForm((v) => !v)}
          className="flex items-center justify-center h-[52px] px-6 border border-[#4ADE80] hover:bg-[#0F1A0F] transition-colors"
        >
          <span className="font-ibm-mono text-[11px] font-bold text-[#4ADE80] tracking-[2px]">
            {showForm ? "− CLOSE" : "+ PUBLISH YOUR SKILL"}
          </span>
        </button>
      </div>

      {showForm && (
        <div className="flex flex-col gap-4 p-6 md:p-8 border border-[#2D2D2D] bg-[#111111] w-full max-w-[560px]">
          <p className="font-ibm-mono text-[10px] text-[#666] tracking-[1px] leading-[1.6]">
            YOUR SERVER MUST ALREADY SPEAK X402 (GET REQUEST WITHOUT PAYMENT RETURNS 402) AND BE PUBLICLY REACHABLE —
            WE PROBE IT ONCE BEFORE LISTING. NAME/PRICE/PAYTO CANNOT BE CHANGED LATER IN THIS V1.
          </p>
          {(
            [
              ["name", "SKILL ID (E.G. my-skill)"],
              ["description", "DESCRIPTION"],
              ["endpointUrl", "ENDPOINT URL (E.G. https://yourserver.com/skills/my-skill)"],
              ["priceHbar", "PRICE IN HBAR (E.G. 0.05)"],
              ["payTo", "PAYOUT HEDERA ACCOUNT (E.G. 0.0.1234)"],
              ["requiredParams", "REQUIRED PARAMS, COMMA-SEPARATED (OPTIONAL)"],
            ] as const
          ).map(([key, placeholder]) => (
            <input
              key={key}
              type="text"
              placeholder={placeholder}
              value={form[key]}
              onChange={(e) => setForm((f) => ({ ...f, [key]: e.target.value }))}
              className="h-[40px] px-3 bg-[#0A0A0A] border border-[#2D2D2D] font-ibm-mono text-[11px] text-[#F5F5F0] tracking-[1px] placeholder:text-[#444] focus:outline-none focus:border-[#888]"
            />
          ))}
          <button
            onClick={publish}
            disabled={publishing}
            className="flex items-center justify-center h-[44px] bg-[#4ADE80] hover:bg-[#3fc472] disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
          >
            <span className="font-grotesk text-[11px] font-bold text-[#0A0A0A] tracking-[2px]">
              {publishing ? "PUBLISHING..." : "PUBLISH TO REGISTRY"}
            </span>
          </button>
          {publishMsg && (
            <p
              className="font-ibm-mono text-[10px] tracking-[1px]"
              style={{ color: publishMsg.ok ? "#4ADE80" : "#FF6B35" }}
            >
              {publishMsg.text.toUpperCase()}
            </p>
          )}
        </div>
      )}

      {!skills && !error && (
        <p className="font-ibm-mono text-[12px] text-[#555] tracking-[1px]">READING REGISTRY TOPIC...</p>
      )}

      <div className="flex flex-col md:flex-row w-full gap-[2px] flex-wrap">
        {skills?.map((s) => {
          const callable = !!s.commerce?.call_url;
          const requiredParams = s.commerce?.required_params ?? [];
          return (
            <div
              key={`${s.name}@${s.version}`}
              className="flex flex-col gap-4 p-8 md:p-[32px] border border-[#2D2D2D] w-full md:flex-1 md:min-w-[280px] bg-[#111111]"
            >
              <div className="flex items-center justify-between flex-wrap gap-2">
                <h3 className="font-grotesk text-[16px] font-bold text-[#F5F5F0] tracking-[1px]">{s.name}</h3>
                <div className="flex items-center gap-2">
                  {s._source === "community" && (
                    <span className="font-ibm-mono text-[9px] font-bold text-[#60A5FA] tracking-[1px] border border-[#60A5FA] px-2 py-1">
                      COMMUNITY
                    </span>
                  )}
                  <span className="font-ibm-mono text-[10px] text-[#555] tracking-[1px]">v{s.version}</span>
                </div>
              </div>
              <p className="font-ibm-mono text-[11px] text-[#666] tracking-[1px] leading-[1.6]">
                {s.description.toUpperCase()}
              </p>
              {s.commerce?.price && (
                <p className="font-ibm-mono text-[11px] text-[#60A5FA] tracking-[1px]">
                  {s.commerce.price.amount} {s.commerce.price.asset} / CALL — {s.commerce.network}
                </p>
              )}
              {s.compliance?.attestation_version && (
                <p className="font-ibm-mono text-[10px] text-[#4ADE80] tracking-[1px]">
                  ATTESTATION: {s.compliance.attestation_version}
                </p>
              )}
              {s.compliance?.audit_topic_id && (
                <a
                  href={hashscanTopic(s.compliance.audit_topic_id)}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="font-ibm-mono text-[10px] text-[#888] tracking-[1px] hover:text-[#CCCCCC] transition-colors underline underline-offset-2"
                >
                  AUDIT LOG: {s.compliance.audit_topic_id} &gt;
                </a>
              )}

              {callable && (
                <>
                  {requiredParams.map((param) => (
                    <input
                      key={param}
                      type="text"
                      placeholder={param.toUpperCase()}
                      value={paramInputs[s.name]?.[param] ?? ""}
                      onChange={(e) =>
                        setParamInputs((p) => ({
                          ...p,
                          [s.name]: { ...p[s.name], [param]: e.target.value },
                        }))
                      }
                      className="h-[36px] px-3 bg-[#0A0A0A] border border-[#2D2D2D] font-ibm-mono text-[10px] text-[#F5F5F0] tracking-[1px] placeholder:text-[#444] focus:outline-none focus:border-[#888]"
                    />
                  ))}
                  <button
                    onClick={() => callExternal(s)}
                    disabled={calling[s.name]}
                    className="flex items-center justify-center h-[40px] bg-[#60A5FA] hover:bg-[#4c8fe0] disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
                  >
                    <span className="font-grotesk text-[10px] font-bold text-[#0A0A0A] tracking-[2px]">
                      {calling[s.name] ? "CALLING..." : "CALL SKILL"}
                    </span>
                  </button>
                  {results[s.name]?.steps && results[s.name].steps!.length > 0 && (
                    <ActivityLog steps={results[s.name].steps!} />
                  )}
                  {results[s.name] && <ResultPanel result={results[s.name]} />}
                </>
              )}
            </div>
          );
        })}
      </div>
    </section>
  );
}
