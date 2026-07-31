"use client";

import { useState } from "react";

export interface InvokeStep {
  ts: number;
  step: string;
  label: string;
  detail?: unknown;
}

const stepColor: Record<string, string> = {
  "firewall-deny": "#FF6B35",
  "firewall-allow": "#4ADE80",
  settle: "#4ADE80",
  attestation: "#60A5FA",
};

export default function ActivityLog({ steps }: { steps: InvokeStep[] }) {
  const [open, setOpen] = useState(true);
  if (!steps.length) return null;

  return (
    <div className="flex flex-col border border-[#2D2D2D] bg-[#0A0A0A]">
      <button
        onClick={() => setOpen((o) => !o)}
        className="flex items-center justify-between px-4 py-2 hover:bg-[#141414] transition-colors"
      >
        <span className="font-ibm-mono text-[10px] font-bold text-[#888] tracking-[1.5px]">
          AGENT ACTIVITY LOG ({steps.length})
        </span>
        <span className="font-ibm-mono text-[10px] text-[#555]">{open ? "▾" : "▸"}</span>
      </button>
      {open && (
        <div className="flex flex-col gap-3 px-4 pb-4 max-h-[280px] overflow-y-auto">
          {steps.map((s, i) => (
            <div key={i} className="flex flex-col gap-1 border-l-2 pl-3" style={{ borderColor: stepColor[s.step] ?? "#333" }}>
              <div className="flex items-center gap-2 flex-wrap">
                <span className="font-ibm-mono text-[9px] text-[#555] tracking-[1px]">
                  {new Date(s.ts).toLocaleTimeString()}
                </span>
                <span
                  className="font-ibm-mono text-[9px] font-bold tracking-[1.5px] uppercase"
                  style={{ color: stepColor[s.step] ?? "#AAA" }}
                >
                  {s.step}
                </span>
              </div>
              <span className="font-ibm-mono text-[10px] text-[#BBB] tracking-[0.5px] leading-[1.5]">{s.label}</span>
              {s.detail !== undefined && (
                <pre className="font-ibm-mono text-[9px] text-[#666] leading-[1.5] whitespace-pre-wrap break-words max-h-[100px] overflow-y-auto">
                  {JSON.stringify(s.detail, null, 2)}
                </pre>
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
