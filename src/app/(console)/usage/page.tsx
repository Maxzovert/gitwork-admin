import { Badge, DataTable, PageHeader, Panel, StatCard } from "@/components/ui";
import {
  addRollup,
  apiProvider,
  emptyRollup,
  PRICE_LINES,
  PROVIDER_LABELS,
  PROVIDER_ORDER,
  purposeLabel,
  type ApiProvider,
  type UsageRollup,
} from "@/lib/api-catalog";
import { db } from "@/lib/db";
import { formatDate, formatNumber, formatUsdFromMicro } from "@/lib/utils";

function since(hours: number) {
  return new Date(Date.now() - hours * 60 * 60 * 1000);
}

async function windowTotals(from: Date) {
  const [totals, failed] = await Promise.all([
    db.geminiApiUsage.aggregate({
      where: { createdAt: { gte: from }, ok: true },
      _sum: {
        promptTokens: true,
        outputTokens: true,
        totalTokens: true,
        costMicroUsd: true,
      },
      _count: true,
    }),
    db.geminiApiUsage.count({
      where: { createdAt: { gte: from }, ok: false },
    }),
  ]);

  return {
    calls: totals._count,
    failed,
    promptTokens: totals._sum.promptTokens ?? 0,
    outputTokens: totals._sum.outputTokens ?? 0,
    totalTokens: totals._sum.totalTokens ?? 0,
    costMicroUsd: totals._sum.costMicroUsd ?? 0,
  };
}

export default async function ApiUsagePage() {
  const day = since(24);
  const week = since(24 * 7);
  const month = since(24 * 30);
  const fortnight = since(24 * 14);

  const [lastDay, lastWeek, lastMonth, byPurpose, byModel, failedByModel, recent, dayRows] =
    await Promise.all([
      windowTotals(day),
      windowTotals(week),
      windowTotals(month),
      db.geminiApiUsage.groupBy({
        by: ["purpose"],
        where: { createdAt: { gte: month }, ok: true },
        _sum: { costMicroUsd: true, totalTokens: true },
        _count: true,
      }),
      db.geminiApiUsage.groupBy({
        by: ["model"],
        where: { createdAt: { gte: month }, ok: true },
        _sum: { costMicroUsd: true, totalTokens: true },
        _count: true,
      }),
      db.geminiApiUsage.groupBy({
        by: ["model"],
        where: { createdAt: { gte: month }, ok: false },
        _count: true,
      }),
      db.geminiApiUsage.findMany({
        take: 40,
        orderBy: { createdAt: "desc" },
      }),
      db.$queryRaw<Array<{ day: Date | string; calls: bigint; cost: bigint }>>`
        SELECT date_trunc('day', "createdAt") AS day,
               COUNT(*)::bigint AS calls,
               COALESCE(SUM(CASE WHEN "ok" THEN "costMicroUsd" ELSE 0 END), 0)::bigint AS cost
        FROM "GeminiApiUsage"
        WHERE "createdAt" >= ${fortnight}
        GROUP BY 1
        ORDER BY 1 ASC
      `,
    ]);

  const daily = fillDays(fortnight, dayRows);
  const purposes = [...byPurpose].sort(
    (a, b) => (b._sum.costMicroUsd ?? 0) - (a._sum.costMicroUsd ?? 0),
  );
  const models = [...byModel].sort(
    (a, b) => (b._sum.costMicroUsd ?? 0) - (a._sum.costMicroUsd ?? 0),
  );

  const providers = Object.fromEntries(
    PROVIDER_ORDER.map((provider) => [provider, emptyRollup()]),
  ) as Record<ApiProvider, UsageRollup>;
  for (const row of byModel) {
    addRollup(providers[apiProvider(row.model)], {
      calls: row._count,
      tokens: row._sum.totalTokens ?? 0,
      costMicroUsd: row._sum.costMicroUsd ?? 0,
    });
  }
  for (const row of failedByModel) {
    providers[apiProvider(row.model)].failed += row._count;
  }

  const failedModels = [...failedByModel].sort((a, b) => b._count - a._count);

  return (
    <>
      <PageHeader
        title="API usage"
        description="Gemini, Claude, and Jina calls Gitwork makes. Older Voyage calls stay in the log. Cost is each vendor’s paid-tier list price, so you can see what this volume costs after free tiers end."
      />

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <StatCard
          label="Est. spend, 24 hours"
          value={formatUsdFromMicro(lastDay.costMicroUsd)}
          hint={`${formatNumber(lastDay.calls)} successful · ${formatNumber(lastDay.failed)} failed`}
        />
        <StatCard
          label="Est. spend, 7 days"
          value={formatUsdFromMicro(lastWeek.costMicroUsd)}
          hint={`${formatNumber(lastWeek.totalTokens)} tokens`}
        />
        <StatCard
          label="Est. spend, 30 days"
          value={formatUsdFromMicro(lastMonth.costMicroUsd)}
          hint={`${formatNumber(lastMonth.calls)} successful calls`}
        />
        <StatCard
          label="Tokens, 30 days"
          value={formatNumber(lastMonth.totalTokens)}
          hint={`${formatNumber(lastMonth.promptTokens)} in · ${formatNumber(lastMonth.outputTokens)} out`}
        />
      </div>

      <div className="mt-4 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {PROVIDER_ORDER.map((provider) => {
          const row = providers[provider];
          return (
            <StatCard
              key={provider}
              label={`${PROVIDER_LABELS[provider]}, 30 days`}
              value={formatUsdFromMicro(row.costMicroUsd)}
              hint={`${formatNumber(row.calls)} calls · ${formatNumber(row.failed)} failed`}
            />
          );
        })}
      </div>

      <p className="mt-4 max-w-3xl text-xs leading-relaxed text-[#696969]">
        {PRICE_LINES.join(" ")} Free tiers bill $0. This is not an invoice, and
        calls made before this log existed are not included. Counts marked
        “est.” are approximated from text length when the API omits usage.
        Unknown models are priced as Gemini Flash-Lite.
      </p>

      <Panel className="mt-8">
        <div className="border-b border-[#d1cdc7] px-4 py-3">
          <h2 className="text-sm font-medium">Last 14 days</h2>
        </div>
        <DataTable headers={["Day", "Calls", "Est. spend"]}>
          {daily.map((row) => (
            <tr key={row.key} className="border-b border-[#d1cdc7] last:border-0">
              <td className="px-4 py-3 text-[#141413]">{row.label}</td>
              <td className="px-4 py-3 tabular-nums">{formatNumber(row.calls)}</td>
              <td className="px-4 py-3 tabular-nums">
                {formatUsdFromMicro(row.costMicroUsd)}
              </td>
            </tr>
          ))}
        </DataTable>
      </Panel>

      <div className="mt-6 grid gap-6 lg:grid-cols-2">
        <Panel>
          <div className="border-b border-[#d1cdc7] px-4 py-3">
            <h2 className="text-sm font-medium">By provider, 30 days</h2>
          </div>
          <DataTable headers={["Provider", "Calls", "Failed", "Tokens", "Est. spend"]}>
            {PROVIDER_ORDER.map((provider) => {
              const row = providers[provider];
              return (
                <tr
                  key={provider}
                  className="border-b border-[#d1cdc7] last:border-0"
                >
                  <td className="px-4 py-3">{PROVIDER_LABELS[provider]}</td>
                  <td className="px-4 py-3 tabular-nums">
                    {formatNumber(row.calls)}
                  </td>
                  <td className="px-4 py-3 tabular-nums">
                    {row.failed > 0 ? (
                      <Badge tone="bad">{formatNumber(row.failed)}</Badge>
                    ) : (
                      formatNumber(0)
                    )}
                  </td>
                  <td className="px-4 py-3 tabular-nums">
                    {formatNumber(row.tokens)}
                  </td>
                  <td className="px-4 py-3 tabular-nums">
                    {formatUsdFromMicro(row.costMicroUsd)}
                  </td>
                </tr>
              );
            })}
          </DataTable>
        </Panel>

        <Panel>
          <div className="border-b border-[#d1cdc7] px-4 py-3">
            <h2 className="text-sm font-medium">Failed calls, 30 days</h2>
          </div>
          <DataTable headers={["Provider", "Model", "Failures"]}>
            {failedModels.length ? (
              failedModels.map((row) => (
                <tr
                  key={row.model}
                  className="border-b border-[#d1cdc7] last:border-0"
                >
                  <td className="px-4 py-3">{PROVIDER_LABELS[apiProvider(row.model)]}</td>
                  <td className="px-4 py-3 font-mono text-xs">{row.model}</td>
                  <td className="px-4 py-3 tabular-nums">
                    <Badge tone="bad">{formatNumber(row._count)}</Badge>
                  </td>
                </tr>
              ))
            ) : (
              <tr>
                <td className="px-4 py-6 text-[#696969]" colSpan={3}>
                  No failed API calls in the last 30 days.
                </td>
              </tr>
            )}
          </DataTable>
        </Panel>
      </div>

      <div className="mt-6 grid gap-6 lg:grid-cols-2">
        <Panel>
          <div className="border-b border-[#d1cdc7] px-4 py-3">
            <h2 className="text-sm font-medium">By feature, 30 days</h2>
          </div>
          <DataTable headers={["Feature", "Calls", "Tokens", "Est. spend"]}>
            {purposes.length ? (
              purposes.map((row) => (
                <tr
                  key={row.purpose}
                  className="border-b border-[#d1cdc7] last:border-0"
                >
                  <td className="px-4 py-3">{purposeLabel(row.purpose)}</td>
                  <td className="px-4 py-3 tabular-nums">
                    {formatNumber(row._count)}
                  </td>
                  <td className="px-4 py-3 tabular-nums">
                    {formatNumber(row._sum.totalTokens ?? 0)}
                  </td>
                  <td className="px-4 py-3 tabular-nums">
                    {formatUsdFromMicro(row._sum.costMicroUsd ?? 0)}
                  </td>
                </tr>
              ))
            ) : (
              <tr>
                <td className="px-4 py-6 text-[#696969]" colSpan={4}>
                  No successful API calls in the last 30 days.
                </td>
              </tr>
            )}
          </DataTable>
        </Panel>

        <Panel>
          <div className="border-b border-[#d1cdc7] px-4 py-3">
            <h2 className="text-sm font-medium">By model, 30 days</h2>
          </div>
          <DataTable headers={["Model", "Provider", "Calls", "Est. spend"]}>
            {models.length ? (
              models.map((row) => (
                <tr
                  key={row.model}
                  className="border-b border-[#d1cdc7] last:border-0"
                >
                  <td className="px-4 py-3 font-mono text-xs">{row.model}</td>
                  <td className="px-4 py-3">
                    {PROVIDER_LABELS[apiProvider(row.model)]}
                  </td>
                  <td className="px-4 py-3 tabular-nums">
                    {formatNumber(row._count)}
                  </td>
                  <td className="px-4 py-3 tabular-nums">
                    {formatUsdFromMicro(row._sum.costMicroUsd ?? 0)}
                  </td>
                </tr>
              ))
            ) : (
              <tr>
                <td className="px-4 py-6 text-[#696969]" colSpan={4}>
                  No successful API calls in the last 30 days.
                </td>
              </tr>
            )}
          </DataTable>
        </Panel>
      </div>

      <Panel className="mt-6">
        <div className="border-b border-[#d1cdc7] px-4 py-3">
          <h2 className="text-sm font-medium">Recent calls</h2>
        </div>
        <DataTable
          headers={[
            "When",
            "Provider",
            "Feature",
            "Model",
            "In",
            "Out",
            "Est. spend",
            "Status",
          ]}
        >
          {recent.length ? (
            recent.map((row) => (
              <tr key={row.id} className="border-b border-[#d1cdc7] last:border-0">
                <td className="px-4 py-3 whitespace-nowrap text-[#696969]">
                  {formatDate(row.createdAt)}
                </td>
                <td className="px-4 py-3">{PROVIDER_LABELS[apiProvider(row.model)]}</td>
                <td className="px-4 py-3">{purposeLabel(row.purpose)}</td>
                <td className="px-4 py-3 font-mono text-xs">{row.model}</td>
                <td className="px-4 py-3 tabular-nums">
                  {formatNumber(row.promptTokens)}
                  {row.estimated ? (
                    <span className="ml-1 text-[10px] text-[#696969]">est.</span>
                  ) : null}
                </td>
                <td className="px-4 py-3 tabular-nums">
                  {formatNumber(row.outputTokens)}
                </td>
                <td className="px-4 py-3 tabular-nums">
                  {formatUsdFromMicro(row.costMicroUsd)}
                </td>
                <td className="px-4 py-3">
                  <Badge tone={row.ok ? "good" : "bad"}>
                    {row.ok ? "OK" : "Failed"}
                  </Badge>
                </td>
              </tr>
            ))
          ) : (
            <tr>
              <td className="px-4 py-6 text-[#696969]" colSpan={8}>
                Nothing recorded yet. The next model call will show up here.
              </td>
            </tr>
          )}
        </DataTable>
      </Panel>
    </>
  );
}

function fillDays(
  from: Date,
  rows: Array<{ day: Date | string; calls: bigint; cost: bigint }>,
) {
  const byKey = new Map(
    rows.map((row) => [
      utcDayKey(row.day),
      { calls: Number(row.calls), costMicroUsd: Number(row.cost) },
    ]),
  );
  const days: Array<{
    key: string;
    label: string;
    calls: number;
    costMicroUsd: number;
  }> = [];
  const cursor = new Date(
    Date.UTC(from.getUTCFullYear(), from.getUTCMonth(), from.getUTCDate()),
  );
  const end = new Date();
  const last = new Date(
    Date.UTC(end.getUTCFullYear(), end.getUTCMonth(), end.getUTCDate()),
  );
  while (cursor <= last) {
    const key = utcDayKey(cursor);
    const hit = byKey.get(key);
    days.push({
      key,
      label: cursor.toLocaleDateString("en-US", {
        month: "short",
        day: "numeric",
        timeZone: "UTC",
      }),
      calls: hit?.calls ?? 0,
      costMicroUsd: hit?.costMicroUsd ?? 0,
    });
    cursor.setUTCDate(cursor.getUTCDate() + 1);
  }
  return days;
}

function utcDayKey(value: Date | string) {
  const date = value instanceof Date ? value : new Date(value);
  return date.toISOString().slice(0, 10);
}
