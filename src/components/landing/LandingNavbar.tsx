"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { FileText, Menu, X, ArrowRight } from "lucide-react";

const NAV_LINKS = [
  { label: "Features", href: "#features" },
  { label: "How It Works", href: "#how-it-works" },
  { label: "Benefits", href: "#benefits" },
  { label: "FAQ", href: "#faq" },
] as const;

export function LandingNavbar() {
  const [scrolled, setScrolled] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 12);
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  return (
    <header
      className={`sticky top-0 z-50 transition-all duration-300 ${
        scrolled
          ? "border-b border-[#c3c6d7]/60 bg-white/85 shadow-[0_4px_24px_-8px_rgba(13,28,46,0.08)] backdrop-blur-md"
          : "border-b border-transparent bg-white/60 backdrop-blur-sm"
      }`}
    >
      <div className="mx-auto flex w-full max-w-7xl items-center justify-between gap-4 px-4 py-3.5 sm:px-8">
        {/* Left: Brand & Tagline */}
        <Link href="/" className="group flex items-center gap-3">
          <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-gradient-to-br from-[#2563eb] via-[#4b41e1] to-[#6a1edb] text-white shadow-sm transition-transform duration-200 group-hover:scale-105">
            <FileText className="h-[18px] w-[18px]" aria-hidden="true" />
          </div>
          <div className="flex flex-col">
            <span className="font-display text-lg font-bold tracking-tight text-[#0d1c2e] leading-none">
              BriefReady
            </span>
            <span className="mt-0.5 hidden text-[11px] font-medium text-[#434655] sm:inline-block">
              Clarity Before Development
            </span>
          </div>
        </Link>

        {/* Center: Smooth Scroll Links */}
        <nav
          aria-label="Landing page navigation"
          className="hidden items-center gap-7 md:flex"
        >
          {NAV_LINKS.map((item) => (
            <a
              key={item.href}
              href={item.href}
              className="text-sm font-medium text-[#434655] transition-colors duration-200 hover:text-[#0d1c2e]"
            >
              {item.label}
            </a>
          ))}
        </nav>

        {/* Right: Primary CTA + Mobile Toggle */}
        <div className="flex items-center gap-2.5">
          <Link
            href="/workspace"
            className="hidden items-center gap-1.5 rounded-xl bg-[#0d1c2e] px-4 py-2 text-xs font-semibold text-white shadow-sm transition-all duration-200 hover:bg-[#1e293b] hover:shadow-md active:scale-95 sm:inline-flex"
          >
            <span>Try BriefReady Free</span>
            <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
          </Link>

          <button
            type="button"
            onClick={() => setMobileOpen((prev) => !prev)}
            aria-label={mobileOpen ? "Close menu" : "Open menu"}
            aria-expanded={mobileOpen}
            className="inline-flex h-9 w-9 items-center justify-center rounded-xl border border-[#c3c6d7]/70 bg-white text-[#0d1c2e] transition hover:bg-[#eff4ff] md:hidden"
          >
            {mobileOpen ? (
              <X className="h-4 w-4" aria-hidden="true" />
            ) : (
              <Menu className="h-4 w-4" aria-hidden="true" />
            )}
          </button>
        </div>
      </div>

      {/* Mobile Menu Drawer */}
      {mobileOpen && (
        <div className="border-t border-[#c3c6d7]/50 bg-white/95 px-4 py-4 backdrop-blur-md md:hidden">
          <nav className="flex flex-col gap-1.5">
            {NAV_LINKS.map((item) => (
              <a
                key={item.href}
                href={item.href}
                onClick={() => setMobileOpen(false)}
                className="rounded-xl px-3 py-2 text-sm font-medium text-[#0d1c2e] transition hover:bg-[#eff4ff]"
              >
                {item.label}
              </a>
            ))}
            <Link
              href="/workspace"
              onClick={() => setMobileOpen(false)}
              className="mt-2 inline-flex items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-[#2563eb] to-[#4b41e1] px-4 py-2.5 text-sm font-semibold text-white shadow-sm"
            >
              <span>Try BriefReady Free</span>
              <ArrowRight className="h-4 w-4" aria-hidden="true" />
            </Link>
          </nav>
        </div>
      )}
    </header>
  );
}
