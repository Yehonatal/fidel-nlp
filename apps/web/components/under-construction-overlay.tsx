"use client";

import { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import Link from "next/link";
import { ArrowRight, ArrowLeft } from "lucide-react";

interface UnderConstructionOverlayProps {
  title: string;
  description: string;
  badge?: string;
}

export default function UnderConstructionOverlay({
  title,
  description,
  badge = "UNDER CONSTRUCTION",
}: UnderConstructionOverlayProps) {
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    setMounted(true);
    const originalOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = originalOverflow;
    };
  }, []);

  if (!mounted) return null;

  return createPortal(
    <div className="fixed inset-0 z-[9999] flex items-center justify-center bg-[#fafaf9]/92 dark:bg-[#080809]/92 backdrop-blur-sm p-6">
      <div className="max-w-md w-full border-y border-black/[0.09] dark:border-white/[0.09] py-10 space-y-6">
        <span className="block text-[11px] font-mono uppercase tracking-[0.08em] text-[#9a9a94] dark:text-[#52525b]">
          {badge}
        </span>

        <div className="space-y-3">
          <h2 className="text-2xl sm:text-3xl font-medium tracking-[-0.03em] text-[#111110] dark:text-[#f4f4f5]">
            {title}
          </h2>
          <p className="text-sm leading-relaxed text-[#666661] dark:text-[#8e8e93]">
            {description}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-6 pt-2">
          <Link
            href="/"
            className="inline-flex items-center gap-1.5 text-[13px] font-medium text-[#666661] dark:text-[#8e8e93] hover:text-[#111110] dark:hover:text-[#f4f4f5] transition-colors"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            <span>Back to home</span>
          </Link>
          <a
            href="mailto:support@fidel.tools?subject=Early Access Request - Fidel NLP"
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded text-[13px] font-medium bg-[#111110] text-[#fafaf9] dark:bg-[#f4f4f5] dark:text-[#080809] hover:opacity-90 transition-opacity"
          >
            <span>Request early access</span>
            <ArrowRight className="w-3.5 h-3.5" />
          </a>
        </div>
      </div>
    </div>,
    document.body,
  );
}
