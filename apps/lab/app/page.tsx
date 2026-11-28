"use client";

import React from "react";
import Link from "next/link";
import { Terminal, ArrowRight, Cpu } from "lucide-react";

export default function LabLandingPage() {
  return (
    <div className="min-h-[calc(100vh-4rem)] flex flex-col items-center justify-center px-4 py-12 md:py-20 relative overflow-hidden font-sans">
      {/* Background Ornaments */}
      <div className="absolute top-[20%] left-[10%] w-[30vw] h-[30vw] bg-blue-500/5 rounded-full blur-[120px] pointer-events-none" />
      <div className="absolute bottom-[20%] right-[10%] w-[30vw] h-[30vw] bg-indigo-500/5 rounded-full blur-[120px] pointer-events-none" />

      {/* Header Info */}
      <div className="text-center max-w-2xl space-y-4 mb-10 md:mb-12 animate-in fade-in slide-in-from-bottom-4 duration-500">
        <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-blue-500/5 dark:bg-blue-500/10 border border-blue-500/15 dark:border-blue-500/20 text-[10px] font-mono font-bold text-blue-600 dark:text-sky-400 uppercase tracking-wider">
          <Cpu className="w-3.5 h-3.5 animate-pulse" />
          <span>Fidel NLP Lab</span>
        </div>
        <h1 className="text-4xl sm:text-5xl font-extrabold tracking-tight text-zinc-900 dark:text-white leading-tight flex flex-wrap items-center justify-center gap-x-3">
          <span className="font-loga font-light tracking-tight text-5xl sm:text-6xl text-zinc-950 dark:text-zinc-50">
            ፊደል
          </span>
          <span>Tools Interactive Lab</span>
        </h1>
        <p className="text-sm md:text-base text-zinc-500 dark:text-zinc-400 font-medium max-w-lg mx-auto">
          Explore Ethiopic Natural Language Processing across all endpoints in an interactive developer console.
        </p>
      </div>

      {/* Developer Console Card */}
      <div className="w-full max-w-xl animate-in fade-in slide-in-from-bottom-8 duration-700">
        <Link
          href="/dev"
          className="group relative rounded-2xl border border-zinc-200 dark:border-zinc-800 bg-white/50 dark:bg-zinc-950/40 backdrop-blur-md p-8 flex flex-col justify-between cursor-pointer hover:border-blue-500 hover:shadow-[0_0_30px_rgba(59,130,246,0.15)] transition-all duration-300 active:scale-[0.99] overflow-hidden"
        >
          <div className="absolute top-0 right-0 w-32 h-32 bg-blue-500/5 rounded-full blur-3xl group-hover:bg-blue-500/10 transition-all duration-300" />
          <div className="space-y-6">
            <div className="inline-flex p-3.5 rounded-xl bg-blue-500/10 text-blue-500 border border-blue-500/20 shadow-inner group-hover:scale-110 transition-all duration-300">
              <Terminal className="w-6 h-6" />
            </div>
            <div className="space-y-2">
              <h3 className="text-xl font-bold text-zinc-900 dark:text-white group-hover:text-blue-500 transition-colors">
                Developer Console
              </h3>
              <p className="text-xs text-zinc-500 dark:text-zinc-400 leading-relaxed font-semibold">
                Academic API environment built for builders. Analyze live HTTP request/response shapes, schema bindings, headers, and code integrations.
              </p>
            </div>
            <ul className="space-y-2 text-left pt-2">
              {[
                "Live request/response JSON viewers",
                "Full-featured pipeline tracers",
                "Executable code snippets (JS / CLI)",
                "API reference documentation framework",
              ].map((feature, i) => (
                <li
                  key={i}
                  className="flex items-center gap-2 text-[11px] font-semibold text-zinc-400 dark:text-zinc-500"
                >
                  <span className="w-1.5 h-1.5 rounded-full bg-blue-500" />
                  <span>{feature}</span>
                </li>
              ))}
            </ul>
          </div>

          <div className="mt-8 pt-4 border-t border-zinc-100 dark:border-zinc-900 flex items-center justify-between">
            <span className="text-xs font-bold text-blue-500 font-mono">console: /dev</span>
            <span className="inline-flex items-center gap-1.5 text-xs font-bold text-zinc-900 dark:text-white group-hover:translate-x-1.5 transition-transform">
              <span>Open Developer Console</span>
              <ArrowRight className="w-3.5 h-3.5 text-blue-500" />
            </span>
          </div>
        </Link>
      </div>
    </div>
  );
}
