"use client";

import { useEffect, useState } from "react";
import SectionHeader from "./SectionHeader";
import { API_BASE, formatHbar } from "@/lib/api";

interface FirewallEntry {
  type: "firewall";
  ts: number;
  payer: string;
  decision: "allow" | "deny";
  reason?: string;
  skillId?: string;
  amountTinybar?: string;
}

interface AttestationEntry {
  type: "attestation";
  ts: number;
  payer?: string;
  skillId: string;
  claimHash: string;
}

type AuditEntry = FirewallEntry | AttestationEntry;

interface Stats {
  totalRevenueTinybar: string;
  totalCalls: number;
  totalDenied: number;
  totalAttestations: number;
  bySkill: { skillId: string; calls: number; revenueTinybar: string }[];
  recent: AuditEntry[];
}

function StatTile({ label, value, color }: { label: string; value: string; color: string }) {
  return (
    <div className="flex flex-col gap-2 p-6 md:p-[28px] border w-full md:flex-1 bg-[#111111]" style={{ borderColor: color }}>
      <span className="font-ibm-mono text-[10px] font-bold text-[#666] tracking-[1.5px]">{label}</span>
      <span className="font-grotesk text-[28px] md:text-[34px] font-bold tracking-[-1px]" style={{ color }}>
        {value}
      </span>
    </div>
  );
}

function RevenueBars({ bySkill }: { bySkill: Stats["bySkill"] }) {
  if (bySkill.length === 0) {
    return <p className="font-ibm-mono text-[11px] text-[#555] tracking-[1px]">No settled calls yet.</p>;
  }
  const max = Math.max(...bySkill.map((s) => Number(s.revenueTinybar)));

  return (
    <div className="flex flex-col gap-4 w-full">
      {bySkill.map((s) => {
        const pct = max > 0 ? (Number(s.revenueTinybar) / max) * 100 : 0;
        return (
          <div key={s.skillId} className="flex flex-col gap-1.5">
            <div className="flex items-center justify-between flex-wrap gap-x-4">
              <span className="font-ibm-mono text-[11px] text-[#F5F5F0] tracking-[1px]">{s.skillId}</span>
              <span className="font-ibm-mono text-[10px] text-[#888] tracking-[1px]">
                {formatHbar(s.revenueTinybar)} · {s.calls} call{s.calls === 1 ? "" : "s"}
              </span>
            </div>
            <div className="h-[10px] w-full bg-[#1A1A1A] border border-[#2D2D2D]">
              <div className="h-full bg-[#60A5FA]" style={{ width: `${pct}%` }} />
            </div>
          </div>
        );
      })}
    </div>
  );
}

function ActivityRow({ entry }: { entry: AuditEntry }) {
  const color = entry.type === "attestation" ? "#60A5FA" : entry.decision === "allow" ? "#4ADE80" : "#FF6B35";
  const label =
    entry.type === "attestation"
      ? `attestation signed — ${entry.skillId}`
      : entry.decision === "allow"
        ? `settled — ${entry.skillId} (${formatHbar(entry.amountTinybar ?? "0")})`
        : `blocked — ${entry.skillId ?? "unknown"} (${entry.reason ?? "cap exceeded"})`;

  return (
    <div className="flex items-start gap-3 border-l-2 pl-3 py-1" style={{ borderColor: color }}>
      <span className="font-ibm-mono text-[9px] text-[#555] tracking-[1px] shrink-0 pt-[1px]">
        {new Date(entry.ts).toLocaleTimeString()}
      </span>
      <span className="font-ibm-mono text-[10px] tracking-[0.5px]" style={{ color }}>
        {label}
      </span>
      {entry.payer && (
        <span className="font-ibm-mono text-[9px] text-[#555] tracking-[0.5px] ml-auto shrink-0">{entry.payer}</span>
      )}
    </div>
  );
}

export default function Dashboard() {
  const [stats, setStats] = useState<Stats | null>(null);
  const [error, setError] = useState<string | null>(null);

  const load = () =>
    fetch(`${API_BASE}/stats`)
      .then((res) => res.json())
      .then(setStats)
      .catch(() => setError("Could not reach the gateway. Is `npm run dev` running?"));

  useEffect(() => {
    load();
    const id = setInterval(load, 20000);
    return () => clearInterval(id);
  }, []);

  return (
    <section
      id="dashboard"
      className="flex flex-col w-full bg-[#0A0A0A] py-16 px-6 md:py-[100px] md:px-[120px] gap-12 md:gap-[64px]"
    >
      <SectionHeader
        label="[00] // DASHBOARD"
        title={"REAL USAGE.\nREAL REVENUE."}
        subtitle="EVERY NUMBER BELOW IS COMPUTED LIVE FROM THE HCS AUDIT TOPIC — NOT A LOCAL DATABASE. IT'S THE SAME CONSENSUS-LOGGED FIREWALL AND ATTESTATION ENTRIES EVERY SKILL CALL ON THIS PAGE WRITES."
      />

      {error && (
        <div className="border border-[#FF6B35] bg-[#1A1A1A] p-6">
          <p className="font-ibm-mono text-[12px] text-[#FF6B35] tracking-[1px]">{error}</p>
        </div>
      )}

      {!stats && !error && (
        <p className="font-ibm-mono text-[12px] text-[#555] tracking-[1px]">READING AUDIT TOPIC...</p>
      )}

      {stats && (
        <>
          <div className="flex flex-col md:flex-row w-full gap-[2px]">
            <StatTile label="TOTAL REVENUE" value={formatHbar(stats.totalRevenueTinybar)} color="#FFD600" />
            <StatTile label="SETTLED CALLS" value={String(stats.totalCalls)} color="#4ADE80" />
            <StatTile label="BLOCKED BY FIREWALL" value={String(stats.totalDenied)} color="#FF6B35" />
            <StatTile label="ATTESTATIONS SIGNED" value={String(stats.totalAttestations)} color="#60A5FA" />
          </div>

          <div className="flex flex-col lg:flex-row w-full gap-[2px]">
            <div className="flex flex-col gap-6 p-8 md:p-[32px] border border-[#2D2D2D] w-full lg:flex-1 bg-[#111111]">
              <h3 className="font-grotesk text-[14px] font-bold text-[#F5F5F0] tracking-[1px]">REVENUE BY SKILL</h3>
              <RevenueBars bySkill={stats.bySkill} />
            </div>

            <div className="flex flex-col gap-4 p-8 md:p-[32px] border border-[#2D2D2D] w-full lg:flex-1 bg-[#111111]">
              <h3 className="font-grotesk text-[14px] font-bold text-[#F5F5F0] tracking-[1px]">RECENT ACTIVITY</h3>
              <div className="flex flex-col gap-2 max-h-[360px] overflow-y-auto">
                {stats.recent.length === 0 ? (
                  <p className="font-ibm-mono text-[11px] text-[#555] tracking-[1px]">Nothing logged yet.</p>
                ) : (
                  stats.recent.map((e, i) => <ActivityRow key={i} entry={e} />)
                )}
              </div>
            </div>
          </div>
        </>
      )}
    </section>
  );
}
