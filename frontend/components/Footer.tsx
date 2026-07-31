export default function Footer() {
  return (
    <footer className="flex flex-col w-full bg-[#050505]">
      <div className="flex flex-col md:flex-row gap-12 md:gap-[80px] px-6 md:px-[120px] py-12 md:py-[64px]">
        <div className="flex flex-col gap-6 md:w-[320px] md:shrink-0">
          <div className="flex items-center gap-[12px]">
            <div className="w-[32px] h-[32px] bg-[#FFD600] shrink-0" />
            <span className="font-grotesk text-[16px] font-bold text-[#FFD600] tracking-[3px]">SKILLS402</span>
          </div>
          <p className="font-ibm-mono text-[11px] text-[#888888] tracking-[1px] leading-[1.6] max-w-[280px]">
            A FINANCE-NATIVE SKILL EXCHANGE FOR AUTONOMOUS AGENTS, BUILT ON HEDERA x402.
          </p>
        </div>

        <div className="grid grid-cols-2 md:flex md:flex-1 gap-8 md:gap-[80px]">
          <div className="flex flex-col gap-4 md:gap-[20px]">
            <span className="font-grotesk text-[11px] font-bold text-[#F5F5F0] tracking-[2px]">PROJECT</span>
            <a
              href="https://github.com/Rohitamalraj/Skills402"
              target="_blank"
              rel="noopener noreferrer"
              className="font-ibm-mono text-[12px] text-[#888888] tracking-[1px] hover:text-[#CCCCCC] transition-colors"
            >
              GITHUB
            </a>
            <a
              href="#architecture"
              className="font-ibm-mono text-[12px] text-[#888888] tracking-[1px] hover:text-[#CCCCCC] transition-colors"
            >
              ARCHITECTURE
            </a>
          </div>
          <div className="flex flex-col gap-4 md:gap-[20px]">
            <span className="font-grotesk text-[11px] font-bold text-[#F5F5F0] tracking-[2px]">STACK</span>
            <span className="font-ibm-mono text-[12px] text-[#888888] tracking-[1px]">HEDERA HCS</span>
            <span className="font-ibm-mono text-[12px] text-[#888888] tracking-[1px]">@x402/*</span>
            <span className="font-ibm-mono text-[12px] text-[#888888] tracking-[1px]">HONO</span>
          </div>
        </div>
      </div>

      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between w-full px-6 md:px-[120px] py-4 md:h-[56px] border-t border-t-[#1D1D1D] gap-3 sm:gap-0">
        <span className="font-ibm-mono text-[11px] text-[#666666] tracking-[1px]">
          © 2026 SKILLS402 — SETTLEMENT NETWORK: HEDERA
        </span>
      </div>
    </footer>
  );
}
