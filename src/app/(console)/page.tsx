import Link from "next/link";

import { Badge, DataTable, PageHeader, Panel, StatCard } from "@/components/ui";
import { db } from "@/lib/db";
import { formatDate, formatNumber } from "@/lib/utils";

export default async function OverviewPage() {
  const [
    userCount,
    projectCount,
    activeProjects,
    bannedUsers,
    failedJobs,
    queuedJobs,
    processingJobs,
    creditSpend,
    recentJobs,
    recentUsers,
  ] = await Promise.all([
    db.user.count(),
    db.project.count(),
    db.project.count({ where: { deletedAt: null } }),
    db.user.count({ where: { banStatus: { not: "NONE" } } }),
    db.indexingJob.count({ where: { status: "FAILED" } }),
    db.indexingJob.count({ where: { status: "QUEUED" } }),
    db.indexingJob.count({ where: { status: "PROCESSING" } }),
    db.creditTransaction.aggregate({
      where: { amount: { lt: 0 }, createdAt: { gte: daysAgo(7) } },
      _sum: { amount: true },
    }),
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
  ]);

  const spend7d = Math.abs(creditSpend._sum.amount ?? 0);

  return (
    <>
      <PageHeader
        title="Overview"
        description="Platform health across users, projects, indexing, and credits."
      />

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <StatCard label="Users" value={formatNumber(userCount)} />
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
          label="Credits spent (7d)"
          value={formatNumber(spend7d)}
          hint={`${formatNumber(bannedUsers)} restricted users`}
        />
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
                  <Link href={`/users/${user.id}`} className="hover:underline">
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

function daysAgo(n: number) {
  return new Date(Date.now() - n * 24 * 60 * 60 * 1000);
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
