"use client";

import { useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import ThemeToggle from "@/components/theme-toggle";
import { useSession } from "@/lib/auth-client";
import { ChevronDown, ArrowRight, Menu, X } from "lucide-react";

export default function MarketingHeader() {
  const { data: session } = useSession();
  const pathname = usePathname();
  const [showDropdown, setShowDropdown] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const navLinks = [
    { label: "Install", href: "/install" },
    { label: "Docs", href: "/docs" },
    { label: "Packages", href: "/packages" },
    { label: "Benchmarks", href: "/benchmarks" },
    { label: "Limitations", href: "/docs/limitations" },
    { label: "Changelog", href: "/changelog" },
  ];

  return (
    <>
      <header className="border-b border-black/[0.08] dark:border-white/[0.08] bg-[#fafaf9]/85 dark:bg-[#080809]/85 backdrop-blur-md sticky top-0 z-50 transition-colors duration-200">
        <div className="max-w-5xl mx-auto px-6 sm:px-10 h-16 flex items-center justify-between">
          <div className="flex items-center gap-8">
            <Link href="/" className="inline-flex items-baseline gap-2.5 group">
              <span className="font-loga text-2xl font-light text-[#111110] dark:text-[#f4f4f5] select-none tracking-tight leading-none">
                ፊደል
              </span>
              <span className="text-xs font-mono tracking-wider text-[#666661] dark:text-[#8e8e93] group-hover:text-[#111110] dark:group-hover:text-[#f4f4f5] transition-colors uppercase">
                nlp
              </span>
            </Link>

            <nav className="hidden md:flex items-center gap-6">
              {navLinks.map((link) => {
                const active = pathname === link.href;
                return (
                  <Link
                    key={link.href}
                    href={link.href}
                    className={`text-[13px] font-medium transition-colors ${
                      active
                        ? "text-[#111110] dark:text-[#f4f4f5]"
                        : "text-[#666661] dark:text-[#8e8e93] hover:text-[#111110] dark:hover:text-[#f4f4f5]"
                    }`}
                  >
                    {link.label}
                  </Link>
                );
              })}

              <div className="relative">
                <button
                  type="button"
                  onClick={() => setShowDropdown(!showDropdown)}
                  onBlur={() => setTimeout(() => setShowDropdown(false), 200)}
                  className="flex items-center gap-1 text-[13px] font-medium text-[#666661] dark:text-[#8e8e93] hover:text-[#111110] dark:hover:text-[#f4f4f5] transition-colors cursor-pointer"
                >
                  <span>More</span>
                  <ChevronDown
                    className={`w-3.5 h-3.5 transition-transform duration-200 ${showDropdown ? "rotate-180" : ""}`}
                  />
                </button>

                {showDropdown && (
                  <div className="absolute top-8 left-0 w-72 bg-[#fafaf9] dark:bg-[#0d0d0f] border border-black/[0.09] dark:border-white/[0.09] divide-y divide-black/[0.08] dark:divide-white/[0.08] z-50 animate-fade-in">
                    <a
                      href="https://github.com/Yehonatal/fidel-nlp"
                      target="_blank"
                      rel="noopener noreferrer"
                      className="block px-4 py-3 hover:bg-black/[0.02] dark:hover:bg-white/[0.03] transition-colors"
                    >
                      <p className="text-[13px] font-medium text-[#111110] dark:text-[#f4f4f5]">
                        Framework (SDK)
                      </p>
                      <p className="text-xs text-[#666661] dark:text-[#8e8e93] mt-0.5 leading-relaxed">
                        TypeScript, Rust WASM, and Python NLP engine.
                      </p>
                    </a>

                    <Link
                      href="/dashboard"
                      className="block px-4 py-3 hover:bg-black/[0.02] dark:hover:bg-white/[0.03] transition-colors"
                    >
                      <p className="text-[13px] font-medium text-[#111110] dark:text-[#f4f4f5]">
                        API Cloud (Console)
                      </p>
                      <p className="text-xs text-[#666661] dark:text-[#8e8e93] mt-0.5 leading-relaxed">
                        REST endpoints, API keys, usage logs, and playground.
                      </p>
                    </Link>

                    <Link
                      href="/infrastructure"
                      className="block px-4 py-3 hover:bg-black/[0.02] dark:hover:bg-white/[0.03] transition-colors"
                    >
                      <p className="text-[13px] font-medium text-[#111110] dark:text-[#f4f4f5]">
                        Infrastructure
                      </p>
                      <p className="text-xs text-[#666661] dark:text-[#8e8e93] mt-0.5 leading-relaxed">
                        Managed tier limits and cluster provisioning.
                      </p>
                    </Link>

                    <Link
                      href="/enterprise"
                      className="block px-4 py-3 hover:bg-black/[0.02] dark:hover:bg-white/[0.03] transition-colors"
                    >
                      <p className="text-[13px] font-medium text-[#111110] dark:text-[#f4f4f5]">
                        Enterprise
                      </p>
                      <p className="text-xs text-[#666661] dark:text-[#8e8e93] mt-0.5 leading-relaxed">
                        Custom SLAs and dedicated deployments.
                      </p>
                    </Link>
                  </div>
                )}
              </div>
            </nav>
          </div>

          <div className="hidden md:flex items-center gap-5">
            {session ? (
              <Link
                href="/dashboard"
                className="text-[13px] font-medium text-[#111110] dark:text-[#f4f4f5] hover:opacity-75 transition-opacity inline-flex items-center gap-1.5"
              >
                <span>Console</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </Link>
            ) : (
              <>
                <Link
                  href="/sign-in"
                  className="text-[13px] font-medium text-[#666661] dark:text-[#8e8e93] hover:text-[#111110] dark:hover:text-[#f4f4f5] transition-colors"
                >
                  Cloud API / Sign In
                </Link>
                <Link
                  href="/install"
                  className="text-[13px] font-medium px-3.5 py-1.5 rounded bg-[#111110] text-[#fafaf9] dark:bg-[#f4f4f5] dark:text-[#080809] hover:opacity-90 transition-opacity"
                >
                  Get Started
                </Link>
              </>
            )}
            <div className="border-l border-black/[0.08] dark:border-white/[0.08] pl-4">
              <ThemeToggle />
            </div>
          </div>

          <div className="flex items-center gap-3 md:hidden">
            <ThemeToggle />
            <button
              type="button"
              onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
              className="p-1.5 text-[#111110] dark:text-[#f4f4f5] cursor-pointer"
              aria-label="Toggle mobile navigation menu"
            >
              {mobileMenuOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
            </button>
          </div>
        </div>
      </header>

      {mobileMenuOpen && (
        <div className="fixed inset-x-0 bottom-0 top-16 z-50 bg-[#fafaf9] dark:bg-[#080809] flex flex-col px-6 py-8 space-y-8 overflow-y-auto md:hidden">
          <div className="flex flex-col divide-y divide-black/[0.08] dark:divide-white/[0.08] border-y border-black/[0.08] dark:border-white/[0.08]">
            {navLinks.map((link) => (
              <Link
                key={link.href}
                href={link.href}
                onClick={() => setMobileMenuOpen(false)}
                className="py-4 text-base font-medium text-[#111110] dark:text-[#f4f4f5]"
              >
                {link.label}
              </Link>
            ))}
            <Link
              href="/infrastructure"
              onClick={() => setMobileMenuOpen(false)}
              className="py-4 text-base font-medium text-[#666661] dark:text-[#8e8e93]"
            >
              Infrastructure
            </Link>
            <Link
              href="/enterprise"
              onClick={() => setMobileMenuOpen(false)}
              className="py-4 text-base font-medium text-[#666661] dark:text-[#8e8e93]"
            >
              Enterprise
            </Link>
            <a
              href="https://github.com/Yehonatal/fidel-nlp"
              target="_blank"
              rel="noopener noreferrer"
              onClick={() => setMobileMenuOpen(false)}
              className="py-4 text-base font-medium text-[#666661] dark:text-[#8e8e93]"
            >
              GitHub
            </a>
          </div>

          <div className="flex flex-col gap-3 mt-auto">
            {session ? (
              <Link
                href="/dashboard"
                onClick={() => setMobileMenuOpen(false)}
                className="w-full text-center py-2.5 rounded text-sm font-medium bg-[#111110] text-[#fafaf9] dark:bg-[#f4f4f5] dark:text-[#080809]"
              >
                Open Console
              </Link>
            ) : (
              <div className="flex gap-3">
                <Link
                  href="/sign-in"
                  onClick={() => setMobileMenuOpen(false)}
                  className="flex-1 text-center py-2.5 rounded text-sm font-medium text-[#111110] dark:text-[#f4f4f5] border border-black/[0.12] dark:border-white/[0.12]"
                >
                  Cloud API / Sign In
                </Link>
                <Link
                  href="/install"
                  onClick={() => setMobileMenuOpen(false)}
                  className="flex-1 text-center py-2.5 rounded text-sm font-medium bg-[#111110] text-[#fafaf9] dark:bg-[#f4f4f5] dark:text-[#080809]"
                >
                  Get Started
                </Link>
              </div>
            )}
          </div>
        </div>
      )}
    </>
  );
}
