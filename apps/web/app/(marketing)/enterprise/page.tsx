"use client";

import { useState } from "react";
import Link from "next/link";
import { ArrowRight, Send, Check } from "lucide-react";
import UnderConstructionOverlay from "@/components/under-construction-overlay";

export default function EnterprisePage() {
  const [submitted, setSubmitted] = useState(false);
  const [formData, setFormData] = useState({
    name: "",
    company: "",
    email: "",
    size: "1-10",
    description: "",
  });

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitted(true);
  };

  const fieldClass =
    "w-full px-3.5 py-2.5 rounded-md border border-black/[0.12] dark:border-white/[0.12] bg-transparent text-sm text-[#111110] dark:text-[#f4f4f5] placeholder-[#9a9a94] dark:placeholder-[#52525b] hover:border-black/[0.24] dark:hover:border-white/[0.24] focus:border-[#111110] dark:focus:border-[#f4f4f5] focus:ring-0 outline-none transition-colors";

  return (
    <main className="relative w-full max-w-5xl mx-auto px-6 sm:px-10 py-16 md:py-24 flex-grow flex flex-col justify-center">
      <UnderConstructionOverlay
        title="Enterprise Support Suite"
        description="We are preparing custom SLA options, dedicated GPU instances, and 24/7 priority support pipelines. This feature will be live soon."
        badge="PREPARING ENTERPRISE WORKSPACE"
      />

      <div className="flex flex-col lg:flex-row gap-12 lg:gap-16">
        <div className="lg:w-[45%] flex flex-col justify-between space-y-8 lg:space-y-0">
          <div className="space-y-4">
            <span className="text-[11px] font-mono text-[#9a9a94] dark:text-[#52525b] uppercase tracking-[0.08em] block">
              Enterprise
            </span>
            <h1 className="text-3xl sm:text-4xl font-medium tracking-[-0.03em] text-[#111110] dark:text-[#f4f4f5] leading-tight">
              Scale your Ethiopic NLP pipelines.
            </h1>
            <p className="text-sm text-[#666661] dark:text-[#8e8e93] leading-relaxed max-w-sm">
              Deploy isolated instances, manage custom language packs, negotiate tailored uptime
              SLAs, and receive priority engineering support for high-volume workloads.
            </p>
          </div>

          <div>
            <Link
              href="/infrastructure"
              className="text-[13px] font-medium text-[#666661] dark:text-[#8e8e93] hover:text-[#111110] dark:hover:text-[#f4f4f5] transition-colors inline-flex items-center gap-1.5"
            >
              <span>View infrastructure pricing</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </Link>
          </div>
        </div>

        <div className="lg:w-[55%] border-y border-black/[0.09] dark:border-white/[0.09] py-8">
          {submitted ? (
            <div className="py-12 space-y-3">
              <div className="inline-flex items-center gap-2 text-sm font-medium text-[#111110] dark:text-[#f4f4f5]">
                <Check className="w-4 h-4 text-emerald-500" />
                <span>Inquiry received</span>
              </div>
              <p className="text-sm text-[#666661] dark:text-[#8e8e93] leading-relaxed max-w-sm">
                Thank you for reaching out. A technical lead will get back to your organization
                within 2 business hours.
              </p>
            </div>
          ) : (
            <form onSubmit={handleSubmit} className="space-y-6">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-6">
                <div className="space-y-1">
                  <label
                    htmlFor="name"
                    className="text-[11px] font-mono text-[#9a9a94] dark:text-[#52525b] uppercase tracking-[0.08em]"
                  >
                    Full Name
                  </label>
                  <input
                    id="name"
                    type="text"
                    required
                    placeholder="Your name"
                    value={formData.name}
                    onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                    className={fieldClass}
                  />
                </div>

                <div className="space-y-1">
                  <label
                    htmlFor="company"
                    className="text-[11px] font-mono text-[#9a9a94] dark:text-[#52525b] uppercase tracking-[0.08em]"
                  >
                    Company
                  </label>
                  <input
                    id="company"
                    type="text"
                    required
                    placeholder="Company name"
                    value={formData.company}
                    onChange={(e) => setFormData({ ...formData, company: e.target.value })}
                    className={fieldClass}
                  />
                </div>
              </div>

              <div className="space-y-1">
                <label
                  htmlFor="email"
                  className="text-[11px] font-mono text-[#9a9a94] dark:text-[#52525b] uppercase tracking-[0.08em]"
                >
                  Company Email
                </label>
                <input
                  id="email"
                  type="email"
                  required
                  placeholder="name@company.com"
                  value={formData.email}
                  onChange={(e) => setFormData({ ...formData, email: e.target.value })}
                  className={fieldClass}
                />
              </div>

              <div className="space-y-1">
                <label
                  htmlFor="size"
                  className="text-[11px] font-mono text-[#9a9a94] dark:text-[#52525b] uppercase tracking-[0.08em]"
                >
                  Company Size
                </label>
                <select
                  id="size"
                  value={formData.size}
                  onChange={(e) => setFormData({ ...formData, size: e.target.value })}
                  className={`${fieldClass} bg-[#fafaf9] dark:bg-[#080809]`}
                >
                  <option value="1-10">1–10 Employees</option>
                  <option value="11-50">11–50 Employees</option>
                  <option value="51-200">51–200 Employees</option>
                  <option value="201-1000">201–1000 Employees</option>
                  <option value="1000+">1000+ Employees</option>
                </select>
              </div>

              <div className="space-y-1">
                <label
                  htmlFor="description"
                  className="text-[11px] font-mono text-[#9a9a94] dark:text-[#52525b] uppercase tracking-[0.08em]"
                >
                  Project Details
                </label>
                <textarea
                  id="description"
                  rows={3}
                  required
                  placeholder="Tell us about your requirements and expected throughput..."
                  value={formData.description}
                  onChange={(e) => setFormData({ ...formData, description: e.target.value })}
                  className={`${fieldClass} resize-none`}
                />
              </div>

              <button
                type="submit"
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded text-[13px] font-medium bg-[#111110] text-[#fafaf9] dark:bg-[#f4f4f5] dark:text-[#080809] hover:opacity-90 transition-opacity cursor-pointer"
              >
                <span>Send inquiry</span>
                <Send className="w-3.5 h-3.5" />
              </button>
            </form>
          )}
        </div>
      </div>
    </main>
  );
}
