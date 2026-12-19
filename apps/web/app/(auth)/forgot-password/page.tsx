"use client";

import { Loader2 } from "lucide-react";
import Link from "next/link";
import { useState } from "react";
import { authClient } from "@/lib/auth-client";

export default function ForgotPasswordPage() {
  const [email, setEmail] = useState("");
  const [sent, setSent] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  async function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setLoading(true);
    setError(null);

    const { error: err } = await authClient.requestPasswordReset({
      email,
      redirectTo: "/reset-password",
    });

    if (err) {
      setError(err.message ?? "Failed to send reset email");
      setLoading(false);
      return;
    }

    setSent(true);
    setLoading(false);
  }

  const inputClass =
    "w-full px-3.5 py-2.5 rounded-md border border-black/[0.12] dark:border-white/[0.12] bg-transparent text-sm text-[#111110] dark:text-[#f4f4f5] placeholder-[#9a9a94] dark:placeholder-[#52525b] hover:border-black/[0.24] dark:hover:border-white/[0.24] focus:border-[#111110] dark:focus:border-[#f4f4f5] focus:ring-0 outline-none transition-colors";

  return (
    <div className="space-y-8 animate-fade-in">
      {sent ? (
        <div className="space-y-6">
          <div className="space-y-2">
            <span className="block text-[11px] font-mono uppercase tracking-[0.08em] text-[#9a9a94] dark:text-[#52525b]">
              Recovery Sent
            </span>
            <h1 className="text-3xl font-medium tracking-[-0.03em] text-[#111110] dark:text-[#f4f4f5]">
              Check your email
            </h1>
            <p className="text-sm text-[#666661] dark:text-[#8e8e93] leading-relaxed">
              If an account exists for{" "}
              <span className="text-[#111110] dark:text-[#f4f4f5]">{email}</span>, you&apos;ll
              receive a password reset link shortly.
            </p>
          </div>

          <div className="pt-6 border-t border-black/[0.08] dark:border-white/[0.08]">
            <Link
              href="/sign-in"
              className="text-xs font-medium text-[#111110] dark:text-[#f4f4f5] underline underline-offset-4 hover:opacity-75 transition-opacity"
            >
              &larr; Back to sign in
            </Link>
          </div>
        </div>
      ) : (
        <>
          <div className="space-y-2">
            <span className="block text-[11px] font-mono uppercase tracking-[0.08em] text-[#9a9a94] dark:text-[#52525b]">
              Recovery
            </span>
            <h1 className="text-3xl font-medium tracking-[-0.03em] text-[#111110] dark:text-[#f4f4f5]">
              Reset password
            </h1>
            <p className="text-sm text-[#666661] dark:text-[#8e8e93]">
              Enter your email address to receive a recovery link.
            </p>
          </div>

          <form onSubmit={handleSubmit} className="space-y-6">
            <div className="space-y-1">
              <label
                htmlFor="email"
                className="block text-[11px] font-mono uppercase tracking-[0.08em] text-[#9a9a94] dark:text-[#52525b]"
              >
                Email
              </label>
              <input
                id="email"
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className={inputClass}
                placeholder="you@domain.com"
              />
            </div>

            {error && (
              <p className="border-l-2 border-red-500 pl-3 py-0.5 text-xs text-red-600 dark:text-red-400">
                {error}
              </p>
            )}

            <button
              type="submit"
              disabled={loading}
              className="w-full py-2.5 rounded text-[13px] font-medium bg-[#111110] text-[#fafaf9] dark:bg-[#f4f4f5] dark:text-[#080809] hover:opacity-90 disabled:opacity-50 disabled:cursor-not-allowed transition-opacity cursor-pointer flex items-center justify-center"
            >
              {loading ? (
                <span className="inline-flex items-center gap-2">
                  <Loader2 className="animate-spin w-3.5 h-3.5" />
                  Sending link...
                </span>
              ) : (
                "Send recovery link"
              )}
            </button>
          </form>

          <div className="pt-6 border-t border-black/[0.08] dark:border-white/[0.08]">
            <Link
              href="/sign-in"
              className="text-xs text-[#666661] dark:text-[#8e8e93] hover:text-[#111110] dark:hover:text-[#f4f4f5] transition-colors"
            >
              &larr; Back to sign in
            </Link>
          </div>
        </>
      )}
    </div>
  );
}
