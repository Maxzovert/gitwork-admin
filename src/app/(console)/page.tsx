import Link from "next/link";

import { Badge, DataTable, PageHeader, Panel, StatCard } from "@/components/ui";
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
    recentJobs,
    recentUsers,
    geminiMonth,
  ] = await Promise.all([
    db.user.count(),
    db.project.count(),
    db.project.count({ where: { deletedAt: null } }),
    db.user.count({ where: { banStatus: { not: "NONE" } } }),
    db.user.count({ where: { accountType: "DEMO" } }),
    db.indexingJob.count({ where: { status: "FAILED" } }),
    db.indexingJob.count({ where: { status: "QUEUED" } }),
    db.indexingJob.count({ where: { status: "PROCESSING" } }),
    db.indexingJob.findMany({
      take: 8,
      orderBy: { createdAt: "desc" },
      include: {
        project: { select: { name: true, githubUrl: true } },
      },
    }),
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
    db.geminiApiUsage.aggregate({
      where: {
        createdAt: { gte: new Date(Date.now() - 30 * 24 * 60 * 60 * 1000) },
        ok: true,
      },
      _sum: { costMicroUsd: true, totalTokens: true },
      _count: true,
    }),
  ]);

  return (
    <>
      <PageHeader
        title="Overview"
        description="Platform health. Open a user for credit spend, transactions, and plan history."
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
          hint="See indexing on each user/project"
        />
        <Link href="/usage" className="block">
          <StatCard
            label="Gemini, 30 days"
            value={formatUsdFromMicro(geminiMonth._sum.costMicroUsd ?? 0)}
            hint={`${formatNumber(geminiMonth._count)} calls · paid-tier estimate`}
          />
        </Link>
      </div>

      <div className="mt-8 grid gap-6 lg:grid-cols-2">
        <Panel>
          <div className="border-b border-[#d1cdc7] px-4 py-3">
            <h2 className="text-sm font-medium">Recent indexing jobs</h2>
          </div>
          <DataTable headers={["Project", "Status", "Branch", "When"]}>
            {recentJobs.map((job) => (
              <tr key={job.id} className="border-b border-[#d1cdc7] last:border-0">
                <td className="px-4 py-3">
                  <Link
                    href={`/projects/${job.projectId}`}
                    className="hover:underline"
                  >
                    {job.project.name}
                  </Link>
                </td>
                <td className="px-4 py-3">
                  <JobStatus status={job.status} />
                </td>
                <td className="px-4 py-3 font-mono text-xs">{job.branch}</td>
                <td className="px-4 py-3 text-[#696969]">
                  {formatDate(job.createdAt)}
                </td>
              </tr>
            ))}
          </DataTable>
        </Panel>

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

function JobStatus({ status }: { status: string }) {
  const tone =
    status === "COMPLETED"
      ? "good"
      : status === "FAILED"
        ? "bad"
        : status === "PROCESSING"
          ? "warn"
          : "neutral";
  return <Badge tone={tone}>{status}</Badge>;
}
