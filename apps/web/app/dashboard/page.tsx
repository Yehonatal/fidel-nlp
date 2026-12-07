import { getRequiredSession } from "@/lib/session";
import { listApiKeys } from "@/lib/api-keys";
import { db, usageLogs } from "@fidel-tools/db";
import { eq, count, gte, and } from "drizzle-orm";
import DashboardClient from "./dashboard-client";

export default async function DashboardPage() {
  const session = await getRequiredSession();
  const user = {
    id: session.user.id,
    name: session.user.name,
    email: session.user.email,
  };

  let rawKeys: Awaited<ReturnType<typeof listApiKeys>> = [];
  try {
    rawKeys = await listApiKeys(session.user.id);
  } catch (err) {
    console.error("Failed to list API keys:", err);
  }

  const keys = rawKeys.map((k) => ({
    id: k.id,
    name: k.name,
    keyPrefix: k.keyPrefix,
    status: k.status,
    lastUsedAt: k.lastUsedAt ? new Date(k.lastUsedAt) : null,
    expiresAt: k.expiresAt ? new Date(k.expiresAt) : null,
    createdAt: new Date(k.createdAt),
  }));

  const activeKeys = keys.filter((k) => k.status === "active");

  const displayKey =
    activeKeys.length > 0 ? `${activeKeys[0].keyPrefix}••••••••••••••••••••••••••••••••` : "";

  const now = new Date();
  const startOfMonth = new Date(now.getFullYear(), now.getMonth(), 1);

  let monthlyRequests = 0;
  try {
    const [result] = await db
      .select({ count: count() })
      .from(usageLogs)
      .where(and(eq(usageLogs.userId, session.user.id), gte(usageLogs.createdAt, startOfMonth)));
    monthlyRequests = result?.count ?? 0;
  } catch {
    // Usage table may not exist yet
  }

  const stats = [
    {
      label: "Active API Keys",
      value: activeKeys.length,
    },
    {
      label: "Requests This Month",
      value: monthlyRequests.toLocaleString(),
    },
    {
      label: "Account Tier",
      value: (session.user as Record<string, unknown>).tier === "pro" ? "Pro" : "Free",
    },
    {
      label: "Monthly Quota",
      value: (
        ((session.user as Record<string, unknown>).monthlyQuota as number) ?? 10000
      ).toLocaleString(),
    },
  ];

  return (
    <div className="max-w-5xl mx-auto py-10 px-6 sm:px-10 animate-fade-in font-sans">
      <div className="text-[11px] text-[#9a9a94] dark:text-[#52525b] font-mono uppercase tracking-[0.08em] mb-3">
        Console / Overview
      </div>

      <div className="border-b border-black/[0.09] dark:border-white/[0.09] pb-6 mb-8">
        <h1 className="text-2xl sm:text-3xl font-medium tracking-[-0.025em] text-[#111110] dark:text-[#f4f4f5]">
          Developer Workspace
        </h1>
        <p className="text-sm text-[#666661] dark:text-[#8e8e93] mt-1">
          Complete your application setup and monitor API metrics.
        </p>
      </div>

      <DashboardClient user={user} keys={keys} stats={stats} displayKey={displayKey} />
    </div>
  );
}
