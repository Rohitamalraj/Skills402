"use client";

import { useState, useEffect } from "react";
import Link from "next/link";

const links = [
  { label: "ARCHITECTURE", href: "/#architecture" },
  { label: "SKILLS", href: "/skills#skills" },
  { label: "REGISTRY", href: "/skills#registry" },
  { label: "DASHBOARD", href: "/dashboard#dashboard" },
];

export default function Navbar() {
  const [scrolled, setScrolled] = useState(false);
  const [active, setActive] = useState("");
  const [menuOpen, setMenuOpen] = useState(false);

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 24);
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  // Only sections that actually exist on the current page get observed —
  // links pointing at the other page just never show "active", which is fine.
  useEffect(() => {
    const ids = links.map((l) => l.href.split("#")[1]).filter(Boolean);
    const obs: IntersectionObserver[] = [];

    ids.forEach((id) => {
      const el = document.getElementById(id!);
      if (!el) return;
      const o = new IntersectionObserver(
        ([entry]) => {
          if (entry.isIntersecting) setActive(id!);
        },
        { rootMargin: "-35% 0px -60% 0px" },
      );
      o.observe(el);
      obs.push(o);
    });

    return () => obs.forEach((o) => o.disconnect());
  }, []);

  return (
    <header
      className="fixed top-0 left-0 right-0 z-50 transition-all duration-300"
      style={{
        background: scrolled ? "rgba(10,10,10,0.88)" : "transparent",
        backdropFilter: scrolled ? "blur(14px)" : "none",
        WebkitBackdropFilter: scrolled ? "blur(14px)" : "none",
        borderBottom: scrolled ? "1px solid #1E1E1E" : "1px solid transparent",
      }}
    >
      <div className="flex items-center justify-between h-[60px] px-6 md:px-[48px] max-w-[1400px] mx-auto">
        <Link href="/" className="flex items-center gap-[10px] shrink-0 group">
          <span className="w-[10px] h-[10px] bg-[#FFD600] group-hover:scale-110 transition-transform" />
          <span className="font-grotesk text-[13px] font-bold text-[#F5F5F0] tracking-[2.5px]">
            SKILLS402
          </span>
        </Link>

        <nav className="hidden md:flex items-center gap-[36px]">
          {links.map(({ label, href }) => {
            const isActive = active === href.split("#")[1];
            return (
              <Link
                key={label}
                href={href}
                className="relative font-ibm-mono text-[10px] tracking-[1.5px] transition-colors duration-150"
                style={{ color: isActive ? "#FFD600" : "#555" }}
                onMouseEnter={(e) => {
                  if (!isActive) (e.currentTarget as HTMLAnchorElement).style.color = "#F5F5F0";
                }}
                onMouseLeave={(e) => {
                  (e.currentTarget as HTMLAnchorElement).style.color = isActive ? "#FFD600" : "#555";
                }}
              >
                {label}
                <span
                  className="absolute left-0 -bottom-[3px] h-[1.5px] bg-[#FFD600] transition-all duration-300"
                  style={{ width: isActive ? "100%" : "0%" }}
                />
              </Link>
            );
          })}
        </nav>

        <div className="hidden md:flex items-center gap-[14px]">
          <span className="font-ibm-mono text-[10px] text-[#4ADE80] tracking-[1.5px] flex items-center gap-[6px]">
            <span className="w-[6px] h-[6px] rounded-full bg-[#4ADE80]" />
            TESTNET
          </span>
          <a
            href="https://github.com/Rohitamalraj/Skills402"
            target="_blank"
            rel="noopener noreferrer"
            className="font-grotesk text-[11px] font-bold text-[#0A0A0A] bg-[#FFD600] tracking-[1.5px] px-[18px] py-[9px] hover:bg-[#F5F5F0] transition-colors"
          >
            GITHUB
          </a>
        </div>

        <button
          className="md:hidden flex flex-col gap-[5px] p-2 -mr-2"
          onClick={() => setMenuOpen((v) => !v)}
          aria-label="Toggle menu"
        >
          <span
            className="block w-[20px] h-[1.5px] bg-[#F5F5F0] transition-transform duration-200 origin-center"
            style={{ transform: menuOpen ? "translateY(6.5px) rotate(45deg)" : "none" }}
          />
          <span
            className="block w-[20px] h-[1.5px] bg-[#F5F5F0] transition-opacity duration-200"
            style={{ opacity: menuOpen ? 0 : 1 }}
          />
          <span
            className="block w-[20px] h-[1.5px] bg-[#F5F5F0] transition-transform duration-200 origin-center"
            style={{ transform: menuOpen ? "translateY(-6.5px) rotate(-45deg)" : "none" }}
          />
        </button>
      </div>

      <div
        className="md:hidden overflow-hidden transition-all duration-300"
        style={{
          maxHeight: menuOpen ? "400px" : "0px",
          background: "rgba(10,10,10,0.97)",
          backdropFilter: "blur(14px)",
          borderBottom: menuOpen ? "1px solid #1E1E1E" : "none",
        }}
      >
        <nav className="flex flex-col px-6 py-5 gap-0">
          {links.map(({ label, href }) => {
            const isActive = active === href.split("#")[1];
            return (
              <Link
                key={label}
                href={href}
                onClick={() => setMenuOpen(false)}
                className="flex items-center gap-2 w-full font-ibm-mono text-[12px] tracking-[2px] py-[14px] border-b border-[#141414] transition-colors"
                style={{ color: isActive ? "#FFD600" : "#666" }}
              >
                <span
                  className="w-[4px] h-[4px] rounded-full shrink-0 transition-colors"
                  style={{ background: isActive ? "#FFD600" : "#2D2D2D" }}
                />
                {label}
              </Link>
            );
          })}
          <div className="flex flex-col gap-[10px] pt-5">
            <a
              href="https://github.com/Rohitamalraj/Skills402"
              target="_blank"
              rel="noopener noreferrer"
              className="font-grotesk text-[11px] font-bold text-[#0A0A0A] bg-[#FFD600] tracking-[1.5px] px-[18px] py-[11px] text-center hover:bg-[#F5F5F0] transition-colors"
            >
              GITHUB
            </a>
          </div>
        </nav>
      </div>
    </header>
  );
}
