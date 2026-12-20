import Link from "next/link";

import { Badge, DataTable, PageHeader, Panel, StatCard } from "@/components/ui";
import {
  addRollup,
  apiProvider,
  emptyRollup,
  PROVIDER_LABELS,
  PROVIDER_ORDER,
  type ApiProvider,
  type UsageRollup,
} from "@/lib/api-catalog";
import { reviewDepthLabel } from "@/lib/feature-insights";
import { db } from "@/lib/db";
import { userPath } from "@/lib/user-path";
import { formatDate, formatNumber, formatUsdFromMicro } from "@/lib/utils";

export default async function OverviewPage() {
  const [
    userCount,
    projectCount,
    activeProjects,
    bannedUsers,
    demoUsers,
    failedJobs,
    queuedJobs,
    processingJobs,
    recentUsers,
    apiByModel,
    apiFailedDay,
    prDepths,
    architectureCount,
  ] = await Promise.all([
    db.user.count(),
    db.project.count(),
    db.project.count({ where: { deletedAt: null } }),
    db.user.count({ where: { banStatus: { not: "NONE" } } }),
    db.user.count({ where: { accountType: "DEMO" } }),
    db.indexingJob.count({ where: { status: "FAILED" } }),
    db.indexingJob.count({ where: { status: "QUEUED" } }),
    db.indexingJob.count({ where: { status: "PROCESSING" } }),
    db.user.findMany({
      take: 8,
      orderBy: { createdAt: "desc" },
      select: {
        id: true,
        emailAdress: true,
        plan: true,
        credits: true,
        createdAt: true,
        banStatus: true,
        accountType: true,
      },
    }),
    db.geminiApiUsage.groupBy({
      by: ["model"],
      where: {
        createdAt: { gte: new Date(Date.now() - 30 * 24 * 60 * 60 * 1000) },
        ok: true,
      },
      _sum: { costMicroUsd: true, totalTokens: true },
      _count: true,
    }),
    db.geminiApiUsage.count({
      where: {
        createdAt: { gte: new Date(Date.now() - 24 * 60 * 60 * 1000) },
        ok: false,
      },
    }),
    db.pullRequestAnalysis.groupBy({
      by: ["depth"],
      where: {
        generatedAt: { gte: new Date(Date.now() - 30 * 24 * 60 * 60 * 1000) },
      },
      _count: true,
    }),
    db.project.count({
      where: { deletedAt: null, architectureGeneratedAt: { not: null } },
    }),
  ]);

  const providers = Object.fromEntries(
    PROVIDER_ORDER.map((provider) => [provider, emptyRollup()]),
  ) as Record<ApiProvider, UsageRollup>;
  const apiMonth = emptyRollup();
  for (const row of apiByModel) {
    const piece = {
      calls: row._count,
      tokens: row._sum.totalTokens ?? 0,
      costMicroUsd: row._sum.costMicroUsd ?? 0,
    };
    addRollup(apiMonth, piece);
    addRollup(providers[apiProvider(row.model)], piece);
  }

  const reviews = { basic: 0, limited: 0, full: 0, other: 0 };
  for (const row of prDepths) {
    if (row.depth === "basic" || row.depth === "limited" || row.depth === "full") {
      reviews[row.depth] = row._count;
    } else {
      reviews.other += row._count;
    }
  }
  const reviewTotal = reviews.basic + reviews.limited + reviews.full + reviews.other;

  return (
    <>
      <PageHeader
        title="Overview"
        description="Platform health, model spend, and the new retrieval and review paths."
      />

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <StatCard
          label="Users"
          value={formatNumber(userCount)}
          hint={`${formatNumber(demoUsers)} demo · ${formatNumber(bannedUsers)} restricted`}
        />
        <StatCard
          label="Active projects"
          value={formatNumber(activeProjects)}
          hint={`${formatNumber(projectCount)} total incl. deleted`}
        />
        <StatCard
          label="Indexing queue"
          value={formatNumber(queuedJobs + processingJobs)}
          hint={`${formatNumber(failedJobs)} failed · ${formatNumber(processingJobs)} running`}
        />
        <StatCard
          label="Failed jobs"
          value={formatNumber(failedJobs)}
          hint="See indexing on each user"
        />
        <Link href="/usage" className="block">
          <StatCard
            label="API spend, 30 days"
            value={formatUsdFromMicro(apiMonth.costMicroUsd)}
            hint={`${formatNumber(apiMonth.calls)} calls · ${formatNumber(apiFailedDay)} failed in 24h`}
          />
        </Link>
      </div>

      <div className="mt-6 grid gap-6 lg:grid-cols-2">
        <Panel>
          <div className="border-b border-[#d1cdc7] px-4 py-3">
            <h2 className="text-sm font-medium">Model spend, 30 days</h2>
          </div>
          <DataTable headers={["Provider", "Calls", "Est. spend"]}>
            {PROVIDER_ORDER.map((provider) => (
              <tr
                key={provider}
                className="border-b border-[#d1cdc7] last:border-0"
              >
                <td className="px-4 py-3">
                  <Link href="/usage" className="hover:underline">
                    {PROVIDER_LABELS[provider]}
                  </Link>
                </td>
                <td className="px-4 py-3 tabular-nums">
                  {formatNumber(providers[provider].calls)}
                </td>
                <td className="px-4 py-3 tabular-nums">
                  {formatUsdFromMicro(providers[provider].costMicroUsd)}
                </td>
              </tr>
            ))}
          </DataTable>
        </Panel>

        <Panel>
          <div className="border-b border-[#d1cdc7] px-4 py-3">
            <h2 className="text-sm font-medium">Reviews, 30 days</h2>
          </div>
          <DataTable headers={["Depth", "Analyses"]}>
            {(["basic", "limited", "full"] as const).map((depth) => (
              <tr
                key={depth}
                className="border-b border-[#d1cdc7] last:border-0"
              >
                <td className="px-4 py-3">{reviewDepthLabel(depth)}</td>
                <td className="px-4 py-3 tabular-nums">
                  {formatNumber(reviews[depth])}
                </td>
              </tr>
            ))}
            <tr>
              <td className="px-4 py-3 text-[#696969]">Architecture maps</td>
              <td className="px-4 py-3 tabular-nums">
                {formatNumber(architectureCount)}
                <span className="ml-1 text-[10px] text-[#696969]">
                  · {formatNumber(reviewTotal)} PR runs
                </span>
              </td>
            </tr>
          </DataTable>
        </Panel>
      </div>

      <div className="mt-8">
        <Panel>
          <div className="border-b border-[#d1cdc7] px-4 py-3">
            <h2 className="text-sm font-medium">Newest users</h2>
          </div>
          <DataTable headers={["Email", "Plan", "Credits", "Joined"]}>
            {recentUsers.map((user) => (
              <tr key={user.id} className="border-b border-[#d1cdc7] last:border-0">
                <td className="px-4 py-3">
                  <Link href={userPath(user.id)} className="hover:underline">
                    {user.emailAdress}
                  </Link>
                  {user.accountType === "DEMO" ? (
                    <span className="ml-2">
                      <Badge tone="accent">Demo</Badge>
                    </span>
                  ) : null}
                  {user.banStatus !== "NONE" ? (
                    <span className="ml-2">
                      <Badge tone="bad">{user.banStatus}</Badge>
                    </span>
                  ) : null}
                </td>
                <td className="px-4 py-3">
                  <Badge tone="accent">{user.plan}</Badge>
                </td>
                <td className="px-4 py-3 tabular-nums">
                  {formatNumber(user.credits)}
                </td>
                <td className="px-4 py-3 text-[#696969]">
                  {formatDate(user.createdAt)}
                </td>
              </tr>
            ))}
          </DataTable>
        </Panel>
      </div>
    </>
  );
}
