"use client";

import { useState } from "react";
import Link from "next/link";
import { ArrowRight } from "lucide-react";
import UnderConstructionOverlay from "@/components/under-construction-overlay";

export default function InfrastructurePage() {
  const [activePlan, setActivePlan] = useState<"starter" | "pro" | "enterprise">("pro");

  const plans = {
    starter: {
      price: "$0",
      desc: "For evaluation and hobby projects.",
      features: [
        "10,000 requests / month",
        "1 active API credential key",
        "Self-service community support",
        "Access to basic stemming & tokenizer",
      ],
      buttonText: "Start building for free",
      href: "/sign-up",
    },
    pro: {
      price: "$29",
      desc: "For production services and applications.",
      features: [
        "250,000 requests / month",
        "Unlimited API credential keys",
        "Standard email & chat support",
        "Access to advanced normalization rules",
        "High-performance low-latency response priority",
      ],
      buttonText: "Get Pro Access",
      href: "/sign-up?tier=pro",
    },
    enterprise: {
      price: "Custom",
      desc: "For high-volume enterprise production workloads.",
      features: [
        "Unlimited monthly requests",
        "Dedicated isolated API instances",
        "Custom service level agreements (SLAs)",
        "24/7 priority developer support",
        "Dedicated account technical manager",
      ],
      buttonText: "Contact Sales",
      href: "mailto:support@fidel.tools",
    },
  };

  const comparisonRows = [
    {
      name: "Monthly requests limit",
      starter: "10,000 / mo",
      pro: "250,000 / mo",
      enterprise: "Unlimited",
    },
    { name: "API Keys allowed", starter: "1 key", pro: "Unlimited", enterprise: "Unlimited" },
    {
      name: "Rate limit threshold",
      starter: "60 req / min",
      pro: "600 req / min",
      enterprise: "Custom limits",
    },
    { name: "Normalize & Stemmer API", starter: "Yes", pro: "Yes", enterprise: "Yes" },
    { name: "Transliterate API", starter: "Yes", pro: "Yes", enterprise: "Yes" },
    { name: "Custom Stopwords List", starter: "No", pro: "Yes", enterprise: "Yes" },
    {
      name: "Support tier",
      starter: "Community Discord",
      pro: "Standard Email",
      enterprise: "24/7 dedicated support",
    },
    {
      name: "Service uptime SLA",
      starter: "99.0% SLA",
      pro: "99.9% SLA",
      enterprise: "99.99% custom SLA",
    },
  ];

  return (
    <main className="relative w-full max-w-5xl mx-auto px-6 sm:px-10 py-16 md:py-24 flex-grow space-y-20">
      <UnderConstructionOverlay
        title="Managed API Infrastructure"
        description="We are currently provisioning our high-performance clusters and global edge caches. This feature will be live soon."
        badge="PROVISIONING INFRASTRUCTURE"
      />

      <div className="flex flex-col lg:flex-row gap-12 lg:gap-16">
        <div className="lg:w-[35%] flex flex-col justify-between space-y-8 lg:space-y-0">
          <div className="space-y-4">
            <span className="text-[11px] font-mono text-[#9a9a94] dark:text-[#52525b] uppercase tracking-[0.08em] block">
              Infrastructure
            </span>
            <h1 className="text-3xl font-medium tracking-[-0.03em] text-[#111110] dark:text-[#f4f4f5] leading-tight">
              Managed API Infrastructure
            </h1>
            <p className="text-sm text-[#666661] dark:text-[#8e8e93] leading-relaxed">
              Connect to our globally distributed, low-latency API cloud to power your applications
              with rule stemmers and lexical normalization without hosting complexity.
            </p>
          </div>

          <div className="border-y border-black/[0.09] dark:border-white/[0.09] divide-y divide-black/[0.09] dark:divide-white/[0.09] max-w-xs">
            {(["starter", "pro", "enterprise"] as const).map((p) => {
              const active = activePlan === p;
              return (
                <button
                  key={p}
                  type="button"
                  onClick={() => setActivePlan(p)}
                  className={`w-full flex items-center justify-between py-3 text-left transition-colors cursor-pointer ${
                    active
                      ? "text-[#111110] dark:text-[#f4f4f5] font-medium"
                      : "text-[#9a9a94] dark:text-[#52525b] hover:text-[#111110] dark:hover:text-[#f4f4f5]"
                  }`}
                >
                  <span className="text-xs font-mono uppercase tracking-wider">{p}</span>
                  <span className="text-xs font-mono">{plans[p].price}</span>
                </button>
              );
            })}
          </div>
        </div>

        <div className="lg:w-[65%] border-y border-black/[0.09] dark:border-white/[0.09] py-8 flex flex-col justify-between space-y-8">
          <div className="space-y-6">
            <div className="flex items-baseline justify-between border-b border-black/[0.08] dark:border-white/[0.08] pb-5">
              <div>
                <span className="text-[11px] font-mono uppercase tracking-[0.08em] text-[#9a9a94] dark:text-[#52525b] block">
                  {activePlan} plan
                </span>
                <p className="text-sm text-[#666661] dark:text-[#8e8e93] mt-1">
                  {plans[activePlan].desc}
                </p>
              </div>
              <div className="flex items-baseline gap-1 shrink-0">
                <span className="text-3xl font-medium tracking-tight text-[#111110] dark:text-[#f4f4f5] font-mono">
                  {plans[activePlan].price}
                </span>
                {activePlan !== "enterprise" && (
                  <span className="text-xs text-[#9a9a94] dark:text-[#52525b] font-mono">/ mo</span>
                )}
              </div>
            </div>

            <ul className="space-y-3">
              {plans[activePlan].features.map((feat, i) => (
                <li
                  key={i}
                  className="flex items-baseline gap-2.5 text-[13px] text-[#666661] dark:text-[#8e8e93]"
                >
                  <span className="text-[#9a9a94] dark:text-[#52525b] shrink-0">&mdash;</span>
                  <span>{feat}</span>
                </li>
              ))}
            </ul>
          </div>

          <div>
            <Link
              href={plans[activePlan].href}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded text-[13px] font-medium bg-[#111110] text-[#fafaf9] dark:bg-[#f4f4f5] dark:text-[#080809] hover:opacity-90 transition-opacity"
            >
              <span>{plans[activePlan].buttonText}</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </Link>
          </div>
        </div>
      </div>

      <div className="space-y-6">
        <h2 className="text-[11px] font-mono text-[#9a9a94] dark:text-[#52525b] uppercase tracking-[0.08em]">
          Comparison
        </h2>
        <div className="border-y border-black/[0.09] dark:border-white/[0.09] overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead>
              <tr className="border-b border-black/[0.09] dark:border-white/[0.09]">
                <th className="py-3.5 pr-6 font-mono font-medium text-[#9a9a94] dark:text-[#52525b] uppercase tracking-wider">
                  Feature
                </th>
                <th className="py-3.5 px-4 font-mono font-medium text-[#9a9a94] dark:text-[#52525b] uppercase tracking-wider">
                  Starter
                </th>
                <th className="py-3.5 px-4 font-mono font-medium text-[#111110] dark:text-[#f4f4f5] uppercase tracking-wider">
                  Pro
                </th>
                <th className="py-3.5 pl-4 font-mono font-medium text-[#9a9a94] dark:text-[#52525b] uppercase tracking-wider">
                  Enterprise
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-black/[0.08] dark:divide-white/[0.08]">
              {comparisonRows.map((row, index) => (
                <tr key={index}>
                  <td className="py-3.5 pr-6 font-medium text-[#111110] dark:text-[#f4f4f5]">
                    {row.name}
                  </td>
                  <td className="py-3.5 px-4 text-[#666661] dark:text-[#8e8e93]">{row.starter}</td>
                  <td className="py-3.5 px-4 text-[#111110] dark:text-[#f4f4f5] font-medium">
                    {row.pro}
                  </td>
                  <td className="py-3.5 pl-4 text-[#666661] dark:text-[#8e8e93]">
                    {row.enterprise}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </main>
  );
}
