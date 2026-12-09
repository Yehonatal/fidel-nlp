"use client";

import { useState, useEffect } from "react";
import Link from "next/link";
import OnboardingWizard from "@/components/onboarding-wizard";
import QuickStartClient from "@/components/quick-start-client";
import { ChevronRight } from "lucide-react";

interface ApiKey {
  id: string;
  name: string;
  keyPrefix: string;
  status: "active" | "revoked";
  lastUsedAt: Date | null;
  expiresAt: Date | null;
  createdAt: Date;
}

interface DashboardClientProps {
  user: {
    id: string;
    name: string;
    email: string;
  };
  keys: ApiKey[];
  stats: { label: string; value: string | number }[];
  displayKey: string;
}

export default function DashboardClient({ user, keys, stats, displayKey }: DashboardClientProps) {
  const [showOnboarding, setShowOnboarding] = useState(true);

  useEffect(() => {
    const activeKeys = keys.filter((k) => k.status === "active");
    const completed = localStorage.getItem("fidel-onboarding-completed") === "true";
    if (activeKeys.length > 0 || completed) {
      setShowOnboarding(false);
    }
  }, [keys]);

  const handleCompleteOnboarding = () => {
    localStorage.setItem("fidel-onboarding-completed", "true");
    setShowOnboarding(false);
  };

  return (
    <div className="space-y-8">
      <div className="flex items-center justify-between border-b border-black/[0.08] dark:border-white/[0.08] pb-4">
        <div className="flex items-center gap-6 text-[13px]">
          <button
            type="button"
            onClick={() => setShowOnboarding(false)}
            className={`cursor-pointer transition-colors ${
              !showOnboarding
                ? "text-[#111110] dark:text-[#f4f4f5] font-medium"
                : "text-[#9a9a94] dark:text-[#52525b] hover:text-[#111110] dark:hover:text-[#f4f4f5]"
            }`}
          >
            Telemetry Console
          </button>
          <button
            type="button"
            onClick={() => setShowOnboarding(true)}
            className={`cursor-pointer transition-colors ${
              showOnboarding
                ? "text-[#111110] dark:text-[#f4f4f5] font-medium"
                : "text-[#9a9a94] dark:text-[#52525b] hover:text-[#111110] dark:hover:text-[#f4f4f5]"
            }`}
          >
            Setup Guide
          </button>
        </div>

        <span className="hidden sm:inline text-[11px] font-mono text-[#9a9a94] dark:text-[#52525b]">
          api: active &middot; {user.name}
        </span>
      </div>

      {showOnboarding ? (
        <div className="animate-fade-in">
          <OnboardingWizard apiKey={displayKey} onComplete={handleCompleteOnboarding} />
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-10 animate-fade-in">
          <div className="lg:col-span-2 space-y-10">
            {/* Hairline-divided stats strip */}
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 border-y border-black/[0.09] dark:border-white/[0.09] divide-y sm:divide-y-0 sm:divide-x divide-black/[0.09] dark:divide-white/[0.09]">
              {stats.map((stat, i) => (
                <div key={i} className="py-5 sm:px-5 first:pl-0 last:pr-0 space-y-2">
                  <span className="block text-[10px] font-mono text-[#9a9a94] dark:text-[#52525b] uppercase tracking-[0.08em]">
                    {stat.label}
                  </span>
                  <p className="text-2xl font-medium font-mono text-[#111110] dark:text-[#f4f4f5] tracking-tight">
                    {stat.value}
                  </p>
                </div>
              ))}
            </div>

            <div className="space-y-4">
              <div className="flex items-center justify-between">
                <h2 className="text-[11px] font-mono text-[#9a9a94] dark:text-[#52525b] uppercase tracking-[0.08em]">
                  Quick Integration
                </h2>
                <Link
                  href="/dashboard/api-keys"
                  className="text-xs font-medium text-[#666661] dark:text-[#8e8e93] hover:text-[#111110] dark:hover:text-[#f4f4f5] inline-flex items-center gap-0.5 transition-colors"
                >
                  <span>Manage keys</span>
                  <ChevronRight className="w-3.5 h-3.5" />
                </Link>
              </div>
              <QuickStartClient apiKey={displayKey} />
            </div>
          </div>

          <div className="space-y-10">
            <div className="border-t border-black/[0.09] dark:border-white/[0.09] pt-5 space-y-4">
              <h2 className="text-[11px] font-mono text-[#9a9a94] dark:text-[#52525b] uppercase tracking-[0.08em]">
                API Key Context
              </h2>
              {keys.length > 0 ? (
                <div className="divide-y divide-black/[0.08] dark:divide-white/[0.08]">
                  {keys.slice(0, 3).map((key) => (
                    <div key={key.id} className="flex items-center justify-between py-2.5">
                      <div className="flex flex-col gap-0.5 min-w-0">
                        <span className="text-[13px] font-medium text-[#111110] dark:text-[#f4f4f5] truncate">
                          {key.name}
                        </span>
                        <span className="font-mono text-[11px] text-[#9a9a94] dark:text-[#52525b]">
                          {key.keyPrefix}&bull;&bull;&bull;&bull;
                        </span>
                      </div>
                      <span
                        className={`text-[10px] font-mono uppercase tracking-wider ${
                          key.status === "active"
                            ? "text-[#111110] dark:text-[#f4f4f5]"
                            : "text-[#9a9a94] dark:text-[#52525b]"
                        }`}
                      >
                        {key.status}
                      </span>
                    </div>
                  ))}
                </div>
              ) : (
                <div className="py-4 space-y-1.5">
                  <p className="text-xs text-[#666661] dark:text-[#8e8e93]">
                    No API keys created yet.
                  </p>
                  <Link
                    href="/dashboard/api-keys"
                    className="text-xs font-medium text-[#111110] dark:text-[#f4f4f5] underline underline-offset-4"
                  >
                    Create one now
                  </Link>
                </div>
              )}
            </div>

            <div className="border-t border-black/[0.09] dark:border-white/[0.09] pt-5 space-y-4">
              <h2 className="text-[11px] font-mono text-[#9a9a94] dark:text-[#52525b] uppercase tracking-[0.08em]">
                API Reference
              </h2>
              <p className="text-xs text-[#666661] dark:text-[#8e8e93] leading-relaxed">
                Explore parameters for transliteration, normalization, and stemming.
              </p>
              <div className="font-mono text-[11px] text-[#666661] dark:text-[#8e8e93] space-y-1 border-y border-black/[0.08] dark:border-white/[0.08] py-3">
                <div>POST /api/v1/normalize</div>
                <div>POST /api/v1/stem</div>
                <div>POST /api/v1/transliterate</div>
              </div>
              <a
                href="https://fidel-nlp.vercel.app"
                target="_blank"
                rel="noopener noreferrer"
                className="inline-block text-xs font-medium text-[#111110] dark:text-[#f4f4f5] hover:opacity-75 transition-opacity underline underline-offset-4"
              >
                Open Documentation
              </a>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
