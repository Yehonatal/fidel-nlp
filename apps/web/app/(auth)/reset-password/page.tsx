"use client";

import { useState, use } from "react";
import { authClient } from "@/lib/auth-client";
import Link from "next/link";
import { Loader2 } from "lucide-react";

export default function ResetPasswordPage({
  searchParams,
}: {
  searchParams: Promise<{ token?: string }>;
}) {
  const params = use(searchParams);
  const token = params.token;

  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [success, setSuccess] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  async function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();

    if (!token) {
      setError("Reset token is missing or invalid. Please request a new link.");
      return;
    }

    if (password !== confirmPassword) {
      setError("Passwords do not match.");
      return;
    }

    setLoading(true);
    setError(null);

    const { error: err } = await authClient.resetPassword({
      newPassword: password,
      token,
    });

    if (err) {
      setError(err.message ?? "Failed to reset password.");
      setLoading(false);
      return;
    }

    setSuccess(true);
    setLoading(false);
  }

  const inputClass =
    "w-full px-3.5 py-2.5 rounded-md border border-black/[0.12] dark:border-white/[0.12] bg-transparent text-sm text-[#111110] dark:text-[#f4f4f5] placeholder-[#9a9a94] dark:placeholder-[#52525b] hover:border-black/[0.24] dark:hover:border-white/[0.24] focus:border-[#111110] dark:focus:border-[#f4f4f5] focus:ring-0 outline-none transition-colors";

  return (
    <div className="space-y-8 animate-fade-in">
      {!token ? (
        <div className="space-y-6">
          <div className="space-y-2">
            <span className="block text-[11px] font-mono uppercase tracking-[0.08em] text-red-500">
              Invalid Token
            </span>
            <h1 className="text-3xl font-medium tracking-[-0.03em] text-[#111110] dark:text-[#f4f4f5]">
              Invalid reset link
            </h1>
            <p className="text-sm text-[#666661] dark:text-[#8e8e93] leading-relaxed">
              The password recovery token is missing, expired, or invalid. Please request a new
              link.
            </p>
          </div>
          <div className="pt-6 border-t border-black/[0.08] dark:border-white/[0.08]">
            <Link
              href="/forgot-password"
              className="text-xs font-medium text-[#111110] dark:text-[#f4f4f5] underline underline-offset-4 hover:opacity-75 transition-opacity"
            >
              &larr; Request a new link
            </Link>
          </div>
        </div>
      ) : success ? (
        <div className="space-y-6">
          <div className="space-y-2">
            <span className="block text-[11px] font-mono uppercase tracking-[0.08em] text-emerald-600 dark:text-emerald-400">
              Updated
            </span>
            <h1 className="text-3xl font-medium tracking-[-0.03em] text-[#111110] dark:text-[#f4f4f5]">
              Password reset
            </h1>
            <p className="text-sm text-[#666661] dark:text-[#8e8e93] leading-relaxed">
              Your password has been updated. You can now sign in with your new credentials.
            </p>
          </div>
          <div className="pt-6 border-t border-black/[0.08] dark:border-white/[0.08]">
            <Link
              href="/sign-in"
              className="text-xs font-medium text-[#111110] dark:text-[#f4f4f5] underline underline-offset-4 hover:opacity-75 transition-opacity"
            >
              Sign in &rarr;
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
              New password
            </h1>
            <p className="text-sm text-[#666661] dark:text-[#8e8e93]">
              Choose a new password for your account.
            </p>
          </div>

          <form onSubmit={handleSubmit} className="space-y-6">
            <div className="space-y-1">
              <label
                htmlFor="password"
                className="block text-[11px] font-mono uppercase tracking-[0.08em] text-[#9a9a94] dark:text-[#52525b]"
              >
                New Password
              </label>
              <input
                id="password"
                type="password"
                required
                minLength={8}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className={inputClass}
                placeholder="Min. 8 characters"
              />
            </div>

            <div className="space-y-1">
              <label
                htmlFor="confirmPassword"
                className="block text-[11px] font-mono uppercase tracking-[0.08em] text-[#9a9a94] dark:text-[#52525b]"
              >
                Confirm Password
              </label>
              <input
                id="confirmPassword"
                type="password"
                required
                minLength={8}
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
                className={inputClass}
                placeholder="Confirm new password"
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
                  Updating...
                </span>
              ) : (
                "Update password"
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
