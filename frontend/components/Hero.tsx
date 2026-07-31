"use client";

import GlitchText from "@/components/GlitchText";
import AgentCursors from "@/components/AgentCursors";

export default function Hero() {
  return (
    <section className="relative flex flex-col items-center w-full bg-[#0A0A0A] py-16 px-6 md:py-[100px] md:px-[120px] overflow-hidden">
      {/* Badge */}
      <div className="flex items-center justify-center gap-[8px] h-[32px] px-[12px] md:px-[16px] bg-[#1A1A1A] border-2 border-[#FFD600]">
        <div className="w-[8px] h-[8px] bg-[#FFD600] shrink-0" />
        <span className="font-ibm-mono text-[9px] md:text-[11px] font-bold text-[#FFD600] tracking-[1px] md:tracking-[2px] whitespace-nowrap">
          AUTONOMOUS SKILL SETTLEMENT ON HEDERA
        </span>
      </div>

      <div className="h-8 md:h-[32px]" />

      <h1 className="font-grotesk text-[clamp(32px,9vw,88px)] font-bold text-[#F5F5F0] tracking-[-1px] leading-none text-center w-full max-w-[1100px]">
        <GlitchText text="PAY-PER-CALL SKILLS" speed={45} delay={100} />
      </h1>
      <h1 className="font-grotesk text-[clamp(32px,9vw,88px)] font-bold text-[#FFD600] tracking-[-1px] leading-none text-center w-full max-w-[1100px]">
        <GlitchText text="FOR AI AGENTS." speed={45} delay={500} />
      </h1>

      <div className="h-8 md:h-[32px]" />

      <p className="font-ibm-mono text-[13px] md:text-[15px] text-[#888888] tracking-[1px] leading-[1.6] text-center w-full max-w-[800px]">
        DISCOVERABLE OVER HEDERA CONSENSUS SERVICE. PAID VIA X402. EVERY CALL
        FIREWALLED BY A SESSION SPEND CAP AND ATTESTED WITH A SIGNED
        COMPLIANCE CLAIM — BOTH LOGGED ON-CHAIN.
      </p>

      <div className="h-10 md:h-[48px]" />

      <div className="flex flex-col sm:flex-row items-center gap-4 md:gap-[16px] w-full sm:w-auto">
        <a
          href="/skills"
          className="flex items-center justify-center w-full sm:w-[240px] h-[56px] bg-[#FFD600] hover:bg-[#e6c200] transition-colors"
        >
          <span className="font-grotesk text-[12px] font-bold text-[#0A0A0A] tracking-[2px]">
            BROWSE SKILLS
          </span>
        </a>
        <a
          href="#architecture"
          className="flex items-center justify-center w-full sm:w-[220px] h-[56px] bg-[#0A0A0A] border-2 border-[#3D3D3D] hover:border-[#888888] transition-colors"
        >
          <span className="font-ibm-mono text-[12px] text-[#888888] tracking-[2px]">
            VIEW ARCHITECTURE &gt;
          </span>
        </a>
      </div>

      <div className="h-6 md:h-[24px]" />

      <p className="font-ibm-mono text-[11px] text-[#555555] tracking-[2px] text-center">
        SECURED BY @x402 + HEDERA CONSENSUS SERVICE
      </p>

      <div className="h-12 md:h-[64px]" />

      <div
        className="w-full max-w-[1100px] bg-[#0F0F0F] overflow-hidden"
        style={{ border: "2px solid #2D2D2D" }}
      >
        <PipelineSVG />
      </div>

      <AgentCursors />
    </section>
  );
}

const stages = [
  { label: "CONSUMING\nAGENT", color: "#F5F5F0", sub: "discovers via HCS" },
  { label: "SESSION\nFIREWALL", color: "#FF6B35", sub: "spend-cap check" },
  { label: "x402\nPAYMENT", color: "#60A5FA", sub: "402 -> sign -> pay" },
  { label: "SKILL\nHANDLER", color: "#FFD600", sub: "yield-scan / risk-score" },
  { label: "ATTESTATION\n+ HCS LOG", color: "#4ADE80", sub: "signed claim" },
];

function PipelineSVG() {
  const nodeW = 180;
  const gap = 40;
  const totalW = stages.length * nodeW + (stages.length - 1) * gap;
  const startX = (1100 - totalW) / 2;
  const nodeY = 90;
  const nodeH = 120;

  const centers = stages.map((_, i) => startX + i * (nodeW + gap) + nodeW / 2);

  return (
    <>
      <style>{`
        @keyframes pkt-move {
          0% { transform: translateX(0); opacity: 0; }
          4% { opacity: 1; }
          22% { transform: translateX(${centers[1] - centers[0]}px); opacity: 1; }
          26% { opacity: 1; }
          44% { transform: translateX(${centers[2] - centers[0]}px); opacity: 1; }
          48% { opacity: 1; }
          66% { transform: translateX(${centers[3] - centers[0]}px); opacity: 1; }
          70% { opacity: 1; }
          88% { transform: translateX(${centers[4] - centers[0]}px); opacity: 1; }
          96% { opacity: 1; }
          100% { transform: translateX(${centers[4] - centers[0]}px); opacity: 0; }
        }
        @keyframes pkt-pulse { 0%,100%{opacity:0.35} 50%{opacity:1} }
        @keyframes node-fade-in { from { opacity: 0; transform: translateY(8px); } to { opacity: 1; transform: translateY(0); } }
        .pkt { animation: pkt-move 6s linear infinite; }
        .node-pulse { animation: pkt-pulse 2.4s ease-in-out infinite; }
        .node-fade { opacity: 0; animation: node-fade-in 0.4s ease forwards; }
      `}</style>

      <svg
        viewBox="0 0 1100 340"
        xmlns="http://www.w3.org/2000/svg"
        style={{ display: "block", width: "100%", height: "auto" }}
      >
        <rect width="1100" height="340" fill="#0F0F0F" />

        {Array.from({ length: 22 }, (_, c) =>
          Array.from({ length: 7 }, (_, r) => (
            <circle key={`d${c}-${r}`} cx={c * 50 + 25} cy={r * 50 + 25} r="1" fill="#1A1A1A" />
          )),
        )}

        {/* connecting line */}
        <line
          x1={startX + nodeW / 2}
          y1={nodeY + nodeH / 2}
          x2={startX + totalW - nodeW / 2}
          y2={nodeY + nodeH / 2}
          stroke="#2D2D2D"
          strokeWidth="2"
          strokeDasharray="6 4"
        />

        {/* moving packet */}
        <circle className="pkt" cx={centers[0]} cy={nodeY + nodeH / 2} r="6" fill="#FFD600" />

        {stages.map((s, i) => {
          const x = startX + i * (nodeW + gap);
          return (
            <g key={i} className="node-fade" style={{ animationDelay: `${i * 0.1}s` }}>
              <rect x={x} y={nodeY} width={nodeW} height={nodeH} fill="#111111" stroke={s.color} strokeWidth="1.5" />
              <circle className="node-pulse" cx={x + 16} cy={nodeY + 16} r="4" fill={s.color} />
              <text x={x + 16} y={nodeY + 45} fontFamily="monospace" fontSize="8" fill="#555" letterSpacing={1}>
                [0{i + 1}]
              </text>
              {s.label.split("\n").map((line, li) => (
                <text
                  key={li}
                  x={x + 16}
                  y={nodeY + 70 + li * 18}
                  fontFamily="monospace"
                  fontSize="12"
                  fontWeight="700"
                  fill="#F5F5F0"
                  letterSpacing={0.5}
                >
                  {line}
                </text>
              ))}
              <text x={x + 16} y={nodeY + nodeH - 14} fontFamily="monospace" fontSize="8" fill="#666" letterSpacing={0.5}>
                {s.sub}
              </text>
            </g>
          );
        })}

        {/* status bar */}
        <line x1="0" y1="270" x2="1100" y2="270" stroke="#222" strokeWidth="1" />
        <rect x="0" y="271" width="1100" height="69" fill="#0D0D0D" />
        <circle cx="30" cy="290" r="4" fill="#4ADE80" className="node-pulse" />
        <text x="42" y="294" fontFamily="monospace" fontSize="9" fill="#888" letterSpacing={1}>READY</text>
        <text x="140" y="294" fontFamily="monospace" fontSize="9" fill="#555" letterSpacing={1}>NETWORK: HEDERA TESTNET</text>
        <text x="420" y="294" fontFamily="monospace" fontSize="9" fill="#555" letterSpacing={1}>PROTOCOL: x402 + HCS</text>
        <text x="30" y="318" fontFamily="monospace" fontSize="9" fill="#333" letterSpacing={1}>
          EVERY STAGE ABOVE EXECUTES AS REAL MIDDLEWARE ON EACH REQUEST.
        </text>
      </svg>
    </>
  );
}
