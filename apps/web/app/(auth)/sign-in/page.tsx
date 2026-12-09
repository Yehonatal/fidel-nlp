"use client";

import { useState } from "react";
import { signIn } from "@/lib/auth-client";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { Loader2 } from "lucide-react";

export default function SignInPage() {
  const router = useRouter();
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  async function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setLoading(true);
    setError(null);
    const fd = new FormData(e.currentTarget);

    const { error: err } = await signIn.email({
      email: fd.get("email") as string,
      password: fd.get("password") as string,
    });

    if (err) {
      setError(err.message ?? "Sign in failed");
      setLoading(false);
      return;
    }

    router.push("/dashboard");
  }

  const inputClass =
    "w-full px-3.5 py-2.5 rounded-md border border-black/[0.12] dark:border-white/[0.12] bg-transparent text-sm text-[#111110] dark:text-[#f4f4f5] placeholder-[#9a9a94] dark:placeholder-[#52525b] hover:border-black/[0.24] dark:hover:border-white/[0.24] focus:border-[#111110] dark:focus:border-[#f4f4f5] focus:ring-0 outline-none transition-colors";

  return (
    <div className="space-y-8 animate-fade-in">
      <div className="space-y-2">
        <span className="block text-[11px] font-mono uppercase tracking-[0.08em] text-[#9a9a94] dark:text-[#52525b]">
          NLP Console
        </span>
        <h1 className="text-3xl font-medium tracking-[-0.03em] text-[#111110] dark:text-[#f4f4f5]">
          Sign in
        </h1>
        <p className="text-sm text-[#666661] dark:text-[#8e8e93]">
          Access your API keys, usage logs, and developer console.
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
            name="email"
            type="email"
            required
            autoComplete="email"
            className={inputClass}
            placeholder="you@domain.com"
          />
        </div>

        <div className="space-y-1">
          <div className="flex items-center justify-between">
            <label
              htmlFor="password"
              className="block text-[11px] font-mono uppercase tracking-[0.08em] text-[#9a9a94] dark:text-[#52525b]"
            >
              Password
            </label>
            <Link
              href="/forgot-password"
              className="text-xs text-[#666661] dark:text-[#8e8e93] hover:text-[#111110] dark:hover:text-[#f4f4f5] transition-colors"
            >
              Forgot?
            </Link>
          </div>
          <input
            id="password"
            name="password"
            type="password"
            required
            autoComplete="current-password"
            className={inputClass}
            placeholder="••••••••"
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
              Signing in...
            </span>
          ) : (
            "Sign in"
          )}
        </button>
      </form>

      <div className="pt-6 border-t border-black/[0.08] dark:border-white/[0.08] text-xs text-[#666661] dark:text-[#8e8e93]">
        Don&apos;t have an account?{" "}
        <Link
          href="/sign-up"
          className="text-[#111110] dark:text-[#f4f4f5] font-medium underline underline-offset-4 hover:opacity-75 transition-opacity"
        >
          Sign up
        </Link>
      </div>
    </div>
  );
}
