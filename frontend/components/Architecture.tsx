import SectionHeader from "./SectionHeader";

interface StepCardProps {
  number: string;
  title: string;
  description: string;
  bgColor?: string;
  borderColor?: string;
}

function StepCard({ number, title, description, bgColor = "#0A0A0A", borderColor = "#2D2D2D" }: StepCardProps) {
  return (
    <div
      className="flex flex-col gap-4 p-8 md:p-[40px] border w-full md:flex-1 md:h-[280px]"
      style={{ backgroundColor: bgColor, borderColor }}
    >
      <span className="font-grotesk text-[48px] font-bold text-[#FFD600] tracking-[-2px]">{number}</span>
      <h3 className="font-grotesk text-[20px] font-bold text-[#F5F5F0] tracking-[1px] leading-[1.2] whitespace-pre-line">
        {title}
      </h3>
      <p className="font-ibm-mono text-[11px] text-[#666666] tracking-[1px] leading-[1.6]">{description}</p>
    </div>
  );
}

export default function Architecture() {
  return (
    <section
      id="architecture"
      className="flex flex-col w-full bg-[#0D0D0D] py-16 px-6 md:py-[100px] md:px-[120px] gap-12 md:gap-[64px]"
    >
      <SectionHeader
        label="[01] // ARCHITECTURE"
        title={"FOUR LAYERS.\nONE PAID CALL."}
        subtitle="EVERY /SKILLS/:ID REQUEST PASSES THROUGH ALL FOUR — NOT AS DIAGRAMS, AS REAL MIDDLEWARE."
      />

      <div className="flex flex-col md:flex-row w-full gap-[2px]">
        <StepCard
          number="01"
          title={"HCS\nREGISTRY"}
          description="SKILL MANIFESTS PUBLISHED TO AN HCS TOPIC. GET /registry READS LIVE FROM THE MIRROR NODE — NOT A LOCAL CACHE."
          borderColor="#FFD600"
        />
        <StepCard
          number="02"
          title={"SESSION\nFIREWALL"}
          description="CHECKS A PER-AGENT ROLLING SPEND CAP BEFORE PAYMENT IS EVEN ATTEMPTED. DENIES WITH 403, LOGS THE DECISION TO HCS."
          bgColor="#111111"
          borderColor="#FF6B35"
        />
        <StepCard
          number="03"
          title={"x402\nPAYMENT"}
          description="402 CHALLENGE -> AGENT SIGNS -> RETRY -> SETTLE ON HEDERA TESTNET. REAL CONSENSUS, REAL TRANSACTION ID."
          borderColor="#60A5FA"
        />
        <StepCard
          number="04"
          title={"COMPLIANCE\nATTESTATION"}
          description="A SIGNED CLAIM (SKILL ID, OUTPUT HASH, POLICY CHECKS, TIMESTAMP) RETURNED INLINE, HASH LOGGED TO THE AUDIT TOPIC."
          bgColor="#111111"
          borderColor="#4ADE80"
        />
      </div>
    </section>
  );
}
