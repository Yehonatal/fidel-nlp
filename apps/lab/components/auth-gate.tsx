"use client";

import React, { useState, useEffect } from "react";
import { Lock, Key, ShieldAlert, Eye, EyeOff } from "lucide-react";

export function AuthGateProvider({ children }: { children: React.ReactNode }) {
  const [isUnlocked, setIsUnlocked] = useState<boolean | null>(null);
  const [inputPasskey, setInputPasskey] = useState("");
  const [inputPassphrase, setInputPassphrase] = useState("");
  const [showPasskey, setShowPasskey] = useState(false);
  const [showPassphrase, setShowPassphrase] = useState(false);
  const [isVerifying, setIsVerifying] = useState(false);
  const [errorMsg, setErrorMsg] = useState("");

  useEffect(() => {
    if (typeof window === "undefined") return;

    const originalFetch = window.fetch;
    window.fetch = async (input, init) => {
      const pk = sessionStorage.getItem("fidel-passkey") || "";
      const pp = sessionStorage.getItem("fidel-passphrase") || "";

      let targetUrl = "";
      if (typeof input === "string") {
        targetUrl = input;
      } else if (input instanceof URL) {
        targetUrl = input.pathname;
      } else if (input instanceof Request) {
        targetUrl = input.url;
      }

      if (pk && pp && (targetUrl.startsWith("/api/") || targetUrl.includes("/api/"))) {
        const newInit = { ...init };
        const headersObj = new Headers(newInit.headers || {});
        headersObj.set("x-passkey", pk);
        headersObj.set("x-passphrase", pp);
        newInit.headers = headersObj;
        return originalFetch(input, newInit);
      }

      return originalFetch(input, init);
    };

    const savedPk = sessionStorage.getItem("fidel-passkey");
    const savedPp = sessionStorage.getItem("fidel-passphrase");

    if (savedPk && savedPp) {
      setIsUnlocked(true);
    } else {
      setIsUnlocked(false);
    }
  }, []);

  const handleUnlockSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!inputPasskey || !inputPassphrase) {
      setErrorMsg("Both Passkey and Passphrase are required.");
      return;
    }

    setIsVerifying(true);
    setErrorMsg("");

    try {
      const res = await fetch("/api/auth/token", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          passkey: inputPasskey,
          passphrase: inputPassphrase,
        }),
      });

      if (res.ok) {
        sessionStorage.setItem("fidel-passkey", inputPasskey);
        sessionStorage.setItem("fidel-passphrase", inputPassphrase);
        setIsUnlocked(true);
      } else {
        const json = await res.json().catch(() => ({}));
        setErrorMsg(json.message || json.error || "Invalid passkey or passphrase. Access denied.");
      }
    } catch {
      setErrorMsg("Failed to verify access. Ensure the API server is listening.");
    } finally {
      setIsVerifying(false);
    }
  };

  if (isUnlocked === null) {
    return null;
  }

  if (!isUnlocked) {
    return (
      <div className="fixed inset-0 z-[150000] bg-zinc-950 flex items-center justify-center font-sans overflow-y-auto px-4 py-8">
        <style
          dangerouslySetInnerHTML={{
            __html: `
            @keyframes scanline {
              0% { transform: translateY(-100%); }
              100% { transform: translateY(100%); }
            }
            .scanline-effect {
              position: absolute;
              inset: 0;
              background: linear-gradient(to bottom, transparent, rgba(59, 130, 246, 0.03) 50%, transparent);
              animation: scanline 8s linear infinite;
              pointer-events: none;
            }
          `,
          }}
        />
        <div className="scanline-effect" />

        <div className="max-w-md w-full rounded-2xl border border-zinc-800 bg-zinc-900/60 backdrop-blur-xl p-8 shadow-2xl relative">
          <div className="flex flex-col items-center text-center gap-4 mb-8">
            <div className="w-14 h-14 rounded-full bg-blue-500/10 border border-blue-500 flex items-center justify-center text-blue-500 shadow-[0_0_15px_rgba(59,130,246,0.15)] animate-pulse">
              <Lock className="w-6 h-6" />
            </div>

            <div className="space-y-1">
              <div className="flex items-center justify-center gap-1.5 leading-none select-none">
                <span className="font-loga text-2xl font-light text-white">ፊደል</span>
                <span className="font-sans font-semibold text-zinc-400 text-sm mt-1">LAB</span>
              </div>
              <p className="text-[11px] font-bold font-mono tracking-widest text-zinc-550 uppercase">
                API GATEWAY SECURITY LOCK
              </p>
            </div>
            <p className="text-xs text-zinc-400 max-w-xs leading-relaxed">
              This sandbox accesses high-performance natural language models. Please enter your
              credentials to activate your terminal session.
            </p>
          </div>

          <form onSubmit={handleUnlockSubmit} className="space-y-5">
            <div className="space-y-1.5">
              <label className="text-[10px] font-bold font-mono tracking-wider text-zinc-400 uppercase flex items-center gap-1">
                <Key className="w-3.5 h-3.5 text-zinc-500" /> Security Passkey / API Key
              </label>
              <div className="relative">
                <input
                  type={showPasskey ? "text" : "password"}
                  value={inputPasskey}
                  onChange={(e) => setInputPasskey(e.target.value)}
                  placeholder="fidel_dev_key_... or ft_..."
                  className="w-full bg-zinc-950 border border-zinc-800 rounded-lg py-2.5 pl-3 pr-10 text-xs font-mono text-zinc-200 placeholder-zinc-700 focus:outline-none focus:border-blue-500 focus:ring-1 focus:ring-blue-500 transition-colors"
                />
                <button
                  type="button"
                  onClick={() => setShowPasskey(!showPasskey)}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-zinc-650 hover:text-zinc-300 transition-colors"
                >
                  {showPasskey ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>
            </div>

            <div className="space-y-1.5">
              <label className="text-[10px] font-bold font-mono tracking-wider text-zinc-400 uppercase flex items-center gap-1">
                <Lock className="w-3.5 h-3.5 text-zinc-500" /> Secret Passphrase
              </label>
              <div className="relative">
                <input
                  type={showPassphrase ? "text" : "password"}
                  value={inputPassphrase}
                  onChange={(e) => setInputPassphrase(e.target.value)}
                  placeholder="Enter secret developer phrase..."
                  className="w-full bg-zinc-950 border border-zinc-800 rounded-lg py-2.5 pl-3 pr-10 text-xs font-mono text-zinc-200 placeholder-zinc-700 focus:outline-none focus:border-blue-500 focus:ring-1 focus:ring-blue-500 transition-colors"
                />
                <button
                  type="button"
                  onClick={() => setShowPassphrase(!showPassphrase)}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-zinc-650 hover:text-zinc-300 transition-colors"
                >
                  {showPassphrase ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>
            </div>

            {errorMsg && (
              <div className="flex items-start gap-2 bg-red-950/40 border border-red-900/60 rounded-lg p-3 text-[11px] text-red-400 leading-relaxed font-sans animate-shake">
                <ShieldAlert className="w-4 h-4 shrink-0 text-red-500 mt-0.5" />
                <span>{errorMsg}</span>
              </div>
            )}

            <button
              type="submit"
              disabled={isVerifying}
              className="w-full bg-gradient-to-r from-blue-600 to-indigo-650 hover:from-blue-500 hover:to-indigo-550 disabled:opacity-50 text-white rounded-lg py-2.5 text-xs font-bold font-mono tracking-wider uppercase transition-colors shadow-md flex items-center justify-center gap-2"
            >
              {isVerifying ? "Verifying Token..." : "Authenticate Session"}
            </button>
          </form>

          <div className="text-center mt-3">
            <a
              href="/login"
              target="_blank"
              rel="noopener noreferrer"
              className="text-[10px] font-mono text-zinc-500 hover:text-blue-400 transition-colors underline decoration-dotted"
            >
              Get API Key from Fidel Tools Console
            </a>
          </div>

          <div className="mt-8 border-t border-zinc-850 pt-4 flex flex-col gap-1 text-[8px] font-mono text-zinc-600">
            <div>[SYS] SYSTEM ENCRYPTION KEY VALIDATION: ACTIVE</div>
            <div>[SYS] SESSION STATUS: WAITING FOR TOKEN RESPONSE</div>
          </div>
        </div>
      </div>
    );
  }

  return <>{children}</>;
}
