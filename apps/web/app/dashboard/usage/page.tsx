import { getRequiredSession } from "@/lib/session";
import { db, usageLogs } from "@fidel-tools/db";
import { eq, desc, count, gte, and, sum } from "drizzle-orm";

export default async function UsagePage() {
  const session = await getRequiredSession();

  const now = new Date();
  const startOfMonth = new Date(now.getFullYear(), now.getMonth(), 1);

  let monthlyRequests = 0;
  let monthlyTokens = 0;
  let recentLogs: {
    id: string;
    endpoint: string;
    method: string;
    statusCode: number;
    latencyMs: number | null;
    tokensProcessed: number | null;
    createdAt: Date;
  }[] = [];

  try {
    const [result] = await db
      .select({ count: count() })
      .from(usageLogs)
      .where(and(eq(usageLogs.userId, session.user.id), gte(usageLogs.createdAt, startOfMonth)));
    monthlyRequests = result?.count ?? 0;

    const [tokensResult] = await db
      .select({ totalTokens: sum(usageLogs.tokensProcessed) })
      .from(usageLogs)
      .where(and(eq(usageLogs.userId, session.user.id), gte(usageLogs.createdAt, startOfMonth)));
    monthlyTokens = Number(tokensResult?.totalTokens ?? 0);

    recentLogs = await db
      .select({
        id: usageLogs.id,
        endpoint: usageLogs.endpoint,
        method: usageLogs.method,
        statusCode: usageLogs.statusCode,
        latencyMs: usageLogs.latencyMs,
        tokensProcessed: usageLogs.tokensProcessed,
        createdAt: usageLogs.createdAt,
      })
      .from(usageLogs)
      .where(eq(usageLogs.userId, session.user.id))
      .orderBy(desc(usageLogs.createdAt))
      .limit(50);
  } catch (err) {
    console.error("Failed to query usage metrics:", err);
  }

  let successCount = 0;
  let totalLatency = 0;
  let latencyCount = 0;
  const endpointCounts: Record<string, number> = {};

  recentLogs.forEach((log) => {
    if (log.statusCode < 300) successCount++;
    if (log.latencyMs !== null && log.latencyMs > 0) {
      totalLatency += log.latencyMs;
      latencyCount++;
    }
    endpointCounts[log.endpoint] = (endpointCounts[log.endpoint] || 0) + 1;
  });

  const recentLogsLength = recentLogs.length;
  const successRate = recentLogsLength > 0 ? (successCount / recentLogsLength) * 100 : 100;
  const averageLatency = latencyCount > 0 ? Math.round(totalLatency / latencyCount) : 0;

  const endpointStats = Object.entries(endpointCounts)
    .map(([endpoint, total]) => ({
      endpoint,
      count: total,
      percentage: recentLogsLength > 0 ? (total / recentLogsLength) * 100 : 0,
    }))
    .sort((a, b) => b.count - a.count);

  const quota = ((session.user as Record<string, unknown>).monthlyQuota as number) ?? 10000;
  const usagePercent = Math.min((monthlyRequests / quota) * 100, 100);

  return (
    <div className="max-w-5xl mx-auto py-10 px-6 sm:px-10 animate-fade-in font-sans space-y-10">
      <div className="text-[11px] text-[#9a9a94] dark:text-[#52525b] font-mono uppercase tracking-[0.08em]">
        Console / Usage
      </div>

      <div className="border-b border-black/[0.09] dark:border-white/[0.09] pb-6 flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl sm:text-3xl font-medium tracking-[-0.025em] text-[#111110] dark:text-[#f4f4f5]">
            Usage &amp; Analytics
          </h1>
          <p className="text-sm text-[#666661] dark:text-[#8e8e93] mt-1">
            Request metrics, latency telemetry, and monthly quota usage.
          </p>
        </div>
        <span className="text-[11px] font-mono text-[#666661] dark:text-[#8e8e93]">
          status: operational
        </span>
      </div>

      {/* 4-column hairline stat strip */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 border-y border-black/[0.09] dark:border-white/[0.09] divide-y sm:divide-y-0 sm:divide-x divide-black/[0.09] dark:divide-white/[0.09]">
        <div className="py-5 sm:pr-5 space-y-1.5">
          <span className="text-[10px] font-mono text-[#9a9a94] dark:text-[#52525b] uppercase tracking-[0.08em] block">
            Monthly Queries
          </span>
          <p className="text-2xl font-medium font-mono text-[#111110] dark:text-[#f4f4f5]">
            {monthlyRequests.toLocaleString()}
          </p>
          <p className="text-[11px] font-mono text-[#666661] dark:text-[#8e8e93]">
            {usagePercent.toFixed(1)}% of {quota.toLocaleString()}
          </p>
        </div>

        <div className="py-5 sm:px-5 space-y-1.5">
          <span className="text-[10px] font-mono text-[#9a9a94] dark:text-[#52525b] uppercase tracking-[0.08em] block">
            Average Latency
          </span>
          <p className="text-2xl font-medium font-mono text-[#111110] dark:text-[#f4f4f5]">
            {averageLatency ? `${averageLatency} ms` : "—"}
          </p>
          <p className="text-[11px] font-mono text-[#666661] dark:text-[#8e8e93]">
            Last 50 executions
          </p>
        </div>

        <div className="py-5 sm:px-5 space-y-1.5">
          <span className="text-[10px] font-mono text-[#9a9a94] dark:text-[#52525b] uppercase tracking-[0.08em] block">
            Success Rate
          </span>
          <p className="text-2xl font-medium font-mono text-[#111110] dark:text-[#f4f4f5]">
            {successRate.toFixed(1)}%
          </p>
          <p className="text-[11px] font-mono text-[#666661] dark:text-[#8e8e93]">
            HTTP status &lt; 300
          </p>
        </div>

        <div className="py-5 sm:pl-5 space-y-1.5">
          <span className="text-[10px] font-mono text-[#9a9a94] dark:text-[#52525b] uppercase tracking-[0.08em] block">
            Tokens Processed
          </span>
          <p className="text-2xl font-medium font-mono text-[#111110] dark:text-[#f4f4f5]">
            {monthlyTokens.toLocaleString()}
          </p>
          <p className="text-[11px] font-mono text-[#666661] dark:text-[#8e8e93]">
            Ethiopic glyph segments
          </p>
        </div>
      </div>

      {/* Main Layout */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-12 items-start">
        <div className="lg:col-span-2 space-y-10">
          {/* Quota Bar */}
          <div className="space-y-3 border-b border-black/[0.09] dark:border-white/[0.09] pb-6">
            <div className="flex items-baseline justify-between">
              <h2 className="text-[11px] font-mono text-[#9a9a94] dark:text-[#52525b] uppercase tracking-[0.08em]">
                Monthly Quota
              </h2>
              <span className="text-xs font-mono text-[#111110] dark:text-[#f4f4f5]">
                {monthlyRequests.toLocaleString()} / {quota.toLocaleString()}
              </span>
            </div>

            <div className="w-full h-[2px] bg-black/[0.08] dark:bg-white/[0.08]">
              <div
                className="h-full transition-all duration-500"
                style={{
                  width: `${usagePercent}%`,
                  background:
                    usagePercent > 90
                      ? "#ef4444"
                      : usagePercent > 70
                        ? "#f59e0b"
                        : "currentColor",
                }}
              />
            </div>

            <div className="flex items-center justify-between text-[11px] font-mono text-[#9a9a94] dark:text-[#52525b]">
              <span>
                {usagePercent < 100
                  ? `${(100 - usagePercent).toFixed(1)}% remaining`
                  : "Quota depleted — throttling active"}
              </span>
              {usagePercent >= 80 && <span className="text-amber-500">High usage</span>}
            </div>
          </div>

          {/* Activity Log */}
          <div className="space-y-4">
            <div className="flex items-baseline justify-between">
              <h2 className="text-[11px] font-mono text-[#9a9a94] dark:text-[#52525b] uppercase tracking-[0.08em]">
                Activity Log
              </h2>
              <span className="text-[11px] font-mono text-[#9a9a94] dark:text-[#52525b]">
                Last 50 events
              </span>
            </div>

            {recentLogs.length > 0 ? (
              <div className="border-y border-black/[0.09] dark:border-white/[0.09] overflow-x-auto">
                <table className="w-full text-left border-collapse text-xs">
                  <thead>
                    <tr className="border-b border-black/[0.09] dark:border-white/[0.09]">
                      <th className="py-3 pr-4 font-mono font-medium text-[#9a9a94] dark:text-[#52525b] uppercase">
                        Route
                      </th>
                      <th className="py-3 px-3 font-mono font-medium text-[#9a9a94] dark:text-[#52525b] uppercase">
                        Method
                      </th>
                      <th className="py-3 px-3 font-mono font-medium text-[#9a9a94] dark:text-[#52525b] uppercase">
                        Status
                      </th>
                      <th className="py-3 px-3 font-mono font-medium text-[#9a9a94] dark:text-[#52525b] uppercase">
                        Latency
                      </th>
                      <th className="py-3 px-3 font-mono font-medium text-[#9a9a94] dark:text-[#52525b] uppercase">
                        Tokens
                      </th>
                      <th className="py-3 pl-3 text-right font-mono font-medium text-[#9a9a94] dark:text-[#52525b] uppercase">
                        Time
                      </th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-black/[0.08] dark:divide-white/[0.08]">
                    {recentLogs.map((log) => (
                      <tr key={log.id}>
                        <td className="py-3 pr-4 font-mono text-[#111110] dark:text-[#f4f4f5]">
                          {log.endpoint}
                        </td>
                        <td className="py-3 px-3 font-mono text-[#666661] dark:text-[#8e8e93]">
                          {log.method}
                        </td>
                        <td
                          className={`py-3 px-3 font-mono ${
                            log.statusCode < 300
                              ? "text-emerald-600 dark:text-emerald-400"
                              : log.statusCode < 500
                                ? "text-amber-600 dark:text-amber-400"
                                : "text-red-500"
                          }`}
                        >
                          {log.statusCode}
                        </td>
                        <td className="py-3 px-3 font-mono text-[#666661] dark:text-[#8e8e93]">
                          {log.latencyMs ? `${log.latencyMs}ms` : "—"}
                        </td>
                        <td className="py-3 px-3 font-mono text-[#666661] dark:text-[#8e8e93]">
                          {log.tokensProcessed ?? "—"}
                        </td>
                        <td className="py-3 pl-3 text-right font-mono text-[#9a9a94] dark:text-[#52525b]">
                          {new Date(log.createdAt).toLocaleTimeString()}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            ) : (
              <p className="border-y border-black/[0.09] dark:border-white/[0.09] py-10 text-xs text-[#666661] dark:text-[#8e8e93]">
                No query logs yet. Initiate requests using your API keys to populate this ledger.
              </p>
            )}
          </div>
        </div>

        {/* Right Column */}
        <div className="space-y-10">
          <div className="border-t border-black/[0.09] dark:border-white/[0.09] pt-5 space-y-4">
            <div className="flex items-baseline justify-between">
              <h3 className="text-[11px] font-mono text-[#9a9a94] dark:text-[#52525b] uppercase tracking-[0.08em]">
                Routes Share
              </h3>
              <span className="text-[10px] font-mono text-[#9a9a94] dark:text-[#52525b]">
                Distribution
              </span>
            </div>

            {endpointStats.length > 0 ? (
              <div className="space-y-4">
                {endpointStats.map((stat, idx) => (
                  <div key={idx} className="space-y-1.5">
                    <div className="flex items-baseline justify-between text-xs font-mono">
                      <span className="text-[#111110] dark:text-[#f4f4f5]">{stat.endpoint}</span>
                      <span className="text-[#9a9a94] dark:text-[#52525b]">
                        {stat.count} ({stat.percentage.toFixed(0)}%)
                      </span>
                    </div>
                    <div className="w-full h-[2px] bg-black/[0.08] dark:bg-white/[0.08]">
                      <div
                        className="h-full bg-[#111110] dark:bg-[#f4f4f5]"
                        style={{ width: `${stat.percentage}%` }}
                      />
                    </div>
                  </div>
                ))}
              </div>
            ) : (
              <p className="text-xs text-[#666661] dark:text-[#8e8e93] leading-relaxed">
                Distribution breakdown will appear once requests arrive.
              </p>
            )}
          </div>

          <div className="border-t border-black/[0.09] dark:border-white/[0.09] pt-5 space-y-3">
            <h3 className="text-[11px] font-mono text-[#9a9a94] dark:text-[#52525b] uppercase tracking-[0.08em]">
              Optimization
            </h3>
            <ul className="space-y-2.5 text-xs text-[#666661] dark:text-[#8e8e93] leading-relaxed">
              <li className="flex items-baseline gap-2">
                <span className="text-[#9a9a94] dark:text-[#52525b] shrink-0">&mdash;</span>
                <span>
                  <strong className="font-medium text-[#111110] dark:text-[#f4f4f5]">
                    Proximity:
                  </strong>{" "}
                  API servers run in AWS us-east-1; co-locate callers to minimize RTT.
                </span>
              </li>
              <li className="flex items-baseline gap-2">
                <span className="text-[#9a9a94] dark:text-[#52525b] shrink-0">&mdash;</span>
                <span>
                  <strong className="font-medium text-[#111110] dark:text-[#f4f4f5]">
                    Batching:
                  </strong>{" "}
                  Prefer <code className="font-mono">/pipeline</code> over sequential single calls.
                </span>
              </li>
            </ul>
          </div>
        </div>
      </div>
    </div>
  );
}
