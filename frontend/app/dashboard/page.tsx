import type { Metadata } from "next";
import Navbar from "@/components/Navbar";
import Dashboard from "@/components/Dashboard";
import Footer from "@/components/Footer";

export const metadata: Metadata = {
  title: "Skills402 — Dashboard",
  description: "Live usage and revenue for Skills402, computed from the on-chain HCS audit topic.",
};

export default function DashboardPage() {
  return (
    <main className="flex flex-col w-full bg-[#0A0A0A] pt-[60px]">
      <Navbar />
      <Dashboard />
      <Footer />
    </main>
  );
}
