"use client";

import type { InvokeStep } from "./ActivityLog";
import { hashscanTx } from "@/lib/api";

export interface InvokeResult {
  status: number;
  body: unknown;
  settlement?: { success: boolean; transaction: string; payer?: string };
  steps?: InvokeStep[];
}

export default function ResultPanel({ result }: { result: InvokeResult }) {
  if (result.status === 403) {
    const reason = (result.body as { error?: string })?.error ?? "Session spend limit reached";
    return (
      <div className="flex flex-col gap-2 p-5 border border-[#FF6B35] bg-[#1A0F0F]">
        <span className="font-ibm-mono text-[10px] font-bold text-[#FF6B35] tracking-[1.5px]">
          BLOCKED — {reason.toUpperCase()}
        </span>
        <span className="font-ibm-mono text-[10px] text-[#888] tracking-[1px]">
          Denied before payment was attempted.
        </span>
      </div>
    );
  }

  if (result.status === 200) {
    const body = result.body as { data?: unknown; asOf?: string };
    return (
      <div className="flex flex-col gap-3 p-5 border border-[#4ADE80] bg-[#0F1A0F]">
        <div className="flex items-center justify-between flex-wrap gap-2">
          <span className="font-ibm-mono text-[10px] font-bold text-[#4ADE80] tracking-[1.5px]">
            SETTLED
          </span>
          {result.settlement && (
            <a
              href={hashscanTx(result.settlement.transaction)}
              target="_blank"
              rel="noopener noreferrer"
              className="font-ibm-mono text-[10px] text-[#60A5FA] tracking-[1px] underline underline-offset-2"
            >
              view transaction &gt;
            </a>
          )}
        </div>
        <pre className="font-ibm-mono text-[10px] text-[#CCCCCC] leading-[1.6] whitespace-pre-wrap break-words max-h-[220px] overflow-y-auto">
          {JSON.stringify(body.data ?? body, null, 2)}
        </pre>
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-2 p-5 border border-[#FF6B35] bg-[#1A0F0F]">
      <span className="font-ibm-mono text-[10px] font-bold text-[#FF6B35] tracking-[1.5px]">
        REQUEST FAILED ({result.status || "NETWORK"})
      </span>
    </div>
  );
}
