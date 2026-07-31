import type { Metadata } from "next";
import Navbar from "@/components/Navbar";
import Skills from "@/components/Skills";
import AgentChat from "@/components/AgentChat";
import Registry from "@/components/Registry";
import PixelDivider from "@/components/PixelDivider";
import Footer from "@/components/Footer";

export const metadata: Metadata = {
  title: "Skills402 — Skills",
  description: "Browse and call Skills402's pay-per-call skills for AI agents, discoverable on-chain via Hedera Consensus Service.",
};

export default function SkillsPage() {
  return (
    <main className="flex flex-col w-full bg-[#0A0A0A] pt-[60px]">
      <Navbar />
      <Skills />
      <PixelDivider />
      <AgentChat />
      <PixelDivider />
      <Registry />
      <Footer />
    </main>
  );
}
