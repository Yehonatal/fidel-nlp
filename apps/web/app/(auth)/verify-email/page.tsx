import Link from "next/link";

export default async function VerifyEmailPage({
  searchParams,
}: {
  searchParams: Promise<{ status?: string }>;
}) {
  const params = await searchParams;
  const sent = params.status === "sent";

  return (
    <div className="space-y-8 animate-fade-in">
      <div className="space-y-2">
        <span className="block text-[11px] font-mono uppercase tracking-[0.08em] text-[#9a9a94] dark:text-[#52525b]">
          Verification
        </span>
        <h1 className="text-3xl font-medium tracking-[-0.03em] text-[#111110] dark:text-[#f4f4f5]">
          Check your inbox
        </h1>
        {sent ? (
          <p className="text-sm text-[#666661] dark:text-[#8e8e93] leading-relaxed">
            We sent a verification link to your email address. Click it to activate your account
            and start using the API.
          </p>
        ) : (
          <p className="text-sm text-[#666661] dark:text-[#8e8e93] leading-relaxed">
            Verifying your email address credentials...
          </p>
        )}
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
  );
}
