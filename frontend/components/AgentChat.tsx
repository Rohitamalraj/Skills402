"use client";

import { useState } from "react";
import SectionHeader from "./SectionHeader";
import ActivityLog, { type InvokeStep } from "./ActivityLog";
import { API_BASE } from "@/lib/api";

interface AgentCall {
  skillId: string;
  params: Record<string, string>;
  result: { status: number; body: unknown; steps?: InvokeStep[] };
}

interface ChatTurn {
  message: string;
  reply?: string;
  calls?: AgentCall[];
  error?: string;
}

export default function AgentChat() {
  const [input, setInput] = useState("");
  const [turns, setTurns] = useState<ChatTurn[]>([]);
  const [pending, setPending] = useState(false);

  const send = async () => {
    const message = input.trim();
    if (!message || pending) return;
    setInput("");
    setPending(true);
    setTurns((t) => [...t, { message }]);

    try {
      const res = await fetch(`${API_BASE}/agent/chat`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ message }),
      });
      const body = await res.json();
      setTurns((t) => {
        const next = [...t];
        next[next.length - 1] = res.ok
          ? { message, reply: body.reply, calls: body.calls }
          : { message, error: body.error ?? "Agent chat failed" };
        return next;
      });
    } catch {
      setTurns((t) => {
        const next = [...t];
        next[next.length - 1] = { message, error: "Could not reach the gateway" };
        return next;
      });
    } finally {
      setPending(false);
    }
  };

  return (
    <section className="flex flex-col w-full bg-[#0A0A0A] py-16 px-6 md:py-[100px] md:px-[120px] gap-12 md:gap-[64px]">
      <SectionHeader
        label="[02] // AUTONOMOUS AGENT"
        title={"OR, LET AN LLM\nDECIDE FOR ITSELF."}
        subtitle="THIS BOX IS WIRED TO A REAL GEMINI MODEL WITH TOOL ACCESS TO BOTH SKILLS ABOVE. STATE A GOAL — IT DECIDES WHICH SKILL(S) TO CALL, PAYS FOR THEM FOR REAL ON HEDERA, AND ANSWERS USING THE DATA IT GOT BACK."
      />

      <div className="flex flex-col w-full border border-[#2D2D2D] bg-[#111111]">
        <div className="flex flex-col gap-6 p-6 md:p-8 max-h-[520px] overflow-y-auto">
          {turns.length === 0 && (
            <p className="font-ibm-mono text-[11px] text-[#555] tracking-[1px]">
              TRY: &quot;find me the best stablecoin yield right now&quot; OR &quot;how risky is my wallet?&quot;
            </p>
          )}
          {turns.map((t, i) => (
            <div key={i} className="flex flex-col gap-3">
              <div className="flex items-start gap-2">
                <span className="font-ibm-mono text-[10px] font-bold text-[#FFD600] tracking-[1.5px] shrink-0">YOU</span>
                <span className="font-ibm-mono text-[12px] text-[#F5F5F0] tracking-[0.5px] leading-[1.6]">{t.message}</span>
              </div>

              {t.calls?.map((c, j) => (
                <div key={j} className="flex flex-col gap-2 ml-6">
                  <span className="font-ibm-mono text-[10px] text-[#60A5FA] tracking-[1px]">
                    → agent chose to call <b>{c.skillId}</b>
                    {Object.keys(c.params).length > 0 ? ` (${JSON.stringify(c.params)})` : ""}
                  </span>
                  {c.result.steps && <ActivityLog steps={c.result.steps} />}
                </div>
              ))}

              {t.reply && (
                <div className="flex items-start gap-2 ml-6">
                  <span className="font-ibm-mono text-[10px] font-bold text-[#4ADE80] tracking-[1.5px] shrink-0">AGENT</span>
                  <span className="font-ibm-mono text-[12px] text-[#CCCCCC] tracking-[0.5px] leading-[1.6] whitespace-pre-wrap">
                    {t.reply}
                  </span>
                </div>
              )}

              {t.error && (
                <span className="font-ibm-mono text-[11px] text-[#FF6B35] tracking-[1px] ml-6">{t.error.toUpperCase()}</span>
              )}
            </div>
          ))}
          {pending && (
            <span className="font-ibm-mono text-[11px] text-[#555] tracking-[1px]">AGENT IS THINKING...</span>
          )}
        </div>

        <div className="flex items-center gap-3 p-4 border-t border-[#2D2D2D]">
          <input
            type="text"
            value={input}
            onChange={(e) => setInput(e.target.value)}
            onKeyDown={(e) => e.key === "Enter" && send()}
            placeholder="STATE A GOAL FOR THE AGENT..."
            className="flex-1 h-[44px] px-3 bg-[#0A0A0A] border border-[#2D2D2D] font-ibm-mono text-[12px] text-[#F5F5F0] tracking-[0.5px] placeholder:text-[#444] focus:outline-none focus:border-[#888]"
          />
          <button
            onClick={send}
            disabled={pending}
            className="flex items-center justify-center h-[44px] px-6 bg-[#FFD600] hover:bg-[#e6c200] disabled:opacity-50 disabled:cursor-not-allowed transition-colors shrink-0"
          >
            <span className="font-grotesk text-[11px] font-bold text-[#0A0A0A] tracking-[2px]">SEND</span>
          </button>
        </div>
      </div>
    </section>
  );
}
