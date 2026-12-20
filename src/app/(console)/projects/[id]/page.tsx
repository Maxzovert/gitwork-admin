import Link from "next/link";
import { notFound } from "next/navigation";

import { Badge, DataTable, PageHeader, Panel } from "@/components/ui";
import {
  restoreProjectAction,
  softDeleteProjectAction,
} from "@/lib/actions";
import { db } from "@/lib/db";
import { embeddingProviderLabel } from "@/lib/api-catalog";
import {
  reviewDepthLabel,
  summarizeArchitecture,
  summarizePrAnalysis,
} from "@/lib/feature-insights";
import { userPath } from "@/lib/user-path";
import { formatDate, formatNumber } from "@/lib/utils";

export default async function ProjectDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;

  const project = await db.project.findUnique({
    where: { id },
    include: {
      userToProjects: {
        include: {
          user: {
            select: { id: true, emailAdress: true, plan: true },
          },
        },
      },
      indexingJobs: {
        orderBy: { createdAt: "desc" },
        take: 20,
      },
      branchIndexStates: true,
      pullRequestAnalyses: {
        orderBy: { generatedAt: "desc" },
        take: 20,
      },
      creditTransactions: {
        orderBy: { createdAt: "desc" },
        take: 20,
        include: {
          user: { select: { id: true, emailAdress: true } },
        },
      },
      _count: {
        select: {
          sourceCodeEmbeddings: true,
          savedQuestions: true,
          meetings: true,
          commit: true,
          creditTransactions: true,
          indexingJobs: true,
          pullRequestAnalyses: true,
        },
      },
    },
  });

  if (!project) notFound();

  const projectSpend = await db.creditTransaction.aggregate({
    where: { projectId: id, amount: { lt: 0 } },
    _sum: { amount: true },
  });
  const spentOnProject = Math.abs(projectSpend._sum.amount ?? 0);
  const architecture = summarizeArchitecture(project.architecture);
  const architectureStale = Boolean(
    project.architectureCommitSha &&
      project.lastIndexedCommitSha &&
      project.architectureCommitSha !== project.lastIndexedCommitSha,
  );

  return (
    <>
      <PageHeader
        title={project.name}
        description={project.githubUrl}
        actions={
          project.deletedAt ? (
            <Badge tone="bad">Deleted {formatDate(project.deletedAt)}</Badge>
          ) : (
            <Badge tone="good">Active</Badge>
          )
        }
      />

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-5">
        <Panel className="p-4">
          <p className="eyebrow text-[#696969]">Embeddings</p>
          <p className="mt-1 font-display text-2xl tabular-nums">
            {formatNumber(project._count.sourceCodeEmbeddings)}
          </p>
        </Panel>
        <Panel className="p-4">
          <p className="eyebrow text-[#696969]">Q&A</p>
          <p className="mt-1 font-display text-2xl tabular-nums">
            {formatNumber(project._count.savedQuestions)}
          </p>
        </Panel>
        <Panel className="p-4">
          <p className="eyebrow text-[#696969]">Meetings</p>
          <p className="mt-1 font-display text-2xl tabular-nums">
            {formatNumber(project._count.meetings)}
          </p>
        </Panel>
        <Panel className="p-4">
          <p className="eyebrow text-[#696969]">Indexing jobs</p>
          <p className="mt-1 font-display text-2xl tabular-nums">
            {formatNumber(project._count.indexingJobs)}
          </p>
        </Panel>
        <Panel className="p-4">
          <p className="eyebrow text-[#696969]">Credits spent</p>
          <p className="mt-1 font-display text-2xl tabular-nums text-rose-700">
            {formatNumber(spentOnProject)}
          </p>
        </Panel>
      </div>

      <div className="mt-6 grid gap-6 lg:grid-cols-2">
        <Panel className="p-5">
          <h2 className="text-sm font-medium">Index state</h2>
          <dl className="mt-4 space-y-2 text-sm">
            <div className="flex justify-between gap-4">
              <dt className="text-[#696969]">Index model</dt>
              <dd>
                <Badge
                  tone={
                    project.embeddingProvider === "JINA" ? "accent" : "neutral"
                  }
                >
                  {embeddingProviderLabel(project.embeddingProvider)}
                </Badge>
              </dd>
            </div>
            <div className="flex justify-between gap-4">
              <dt className="text-[#696969]">Active branch</dt>
              <dd className="font-mono text-xs">
                {project.activeBranch ?? "—"}
              </dd>
            </div>
            <div className="flex justify-between gap-4">
              <dt className="text-[#696969]">Last indexed</dt>
              <dd>{formatDate(project.lastIndexedAt)}</dd>
            </div>
            <div className="flex justify-between gap-4">
              <dt className="text-[#696969]">Commit SHA</dt>
              <dd className="font-mono text-xs">
                {project.lastIndexedCommitSha?.slice(0, 10) ?? "—"}
              </dd>
            </div>
            <div className="flex justify-between gap-4">
              <dt className="text-[#696969]">Webhook</dt>
              <dd>
                {project.githubWebhookId ? (
                  <Badge tone="good">#{project.githubWebhookId}</Badge>
                ) : (
                  <Badge tone="warn">Missing</Badge>
                )}
              </dd>
            </div>
          </dl>

          <div className="mt-5 border-t border-[#d1cdc7] pt-4">
            {project.deletedAt ? (
              <form action={restoreProjectAction}>
                <input type="hidden" name="projectId" value={project.id} />
                <button
                  type="submit"
                  className="h-10 rounded-xl bg-[#141413] px-4 text-sm font-medium text-[#f3f0ee] transition hover:bg-[#2a2928]"
                >
                  Restore project
                </button>
              </form>
            ) : (
              <form action={softDeleteProjectAction}>
                <input type="hidden" name="projectId" value={project.id} />
                <button
                  type="submit"
                  className="h-10 rounded-xl bg-[#cf4500] px-4 text-sm font-medium text-white transition hover:bg-[#b33c00]"
                >
                  Soft-delete project
                </button>
              </form>
            )}
          </div>
        </Panel>

        <Panel>
          <div className="border-b border-[#d1cdc7] px-4 py-3">
            <h2 className="text-sm font-medium">Members</h2>
          </div>
          <DataTable headers={["User", "Role", "Plan"]}>
            {project.userToProjects.map((m) => (
              <tr
                key={m.id}
                className="border-b border-[#d1cdc7] last:border-0"
              >
                <td className="px-4 py-3">
                  <Link
                    href={userPath(m.user.id)}
                    className="hover:underline"
                  >
                    {m.user.emailAdress}
                  </Link>
                </td>
                <td className="px-4 py-3">{m.role}</td>
                <td className="px-4 py-3">
                  <Badge tone="accent">{m.user.plan}</Badge>
                </td>
              </tr>
            ))}
          </DataTable>
        </Panel>
      </div>

      <div className="mt-6 grid gap-6 lg:grid-cols-2">
        <Panel>
          <div className="border-b border-[#d1cdc7] px-4 py-3">
            <h2 className="text-sm font-medium">Branch index states</h2>
          </div>
          <DataTable headers={["Branch", "Last SHA", "Pending", "Indexed"]}>
            {project.branchIndexStates.map((b) => (
              <tr
                key={b.id}
                className="border-b border-[#d1cdc7] last:border-0"
              >
                <td className="px-4 py-3 font-mono text-xs">{b.branch}</td>
                <td className="px-4 py-3 font-mono text-xs">
                  {b.lastIndexedCommitSha?.slice(0, 10) ?? "—"}
                </td>
                <td className="px-4 py-3 font-mono text-xs">
                  {b.pendingIndexSha?.slice(0, 10) ?? "—"}
                </td>
                <td className="px-4 py-3 text-[#696969]">
                  {formatDate(b.lastIndexedAt)}
                </td>
              </tr>
            ))}
          </DataTable>
        </Panel>

        <Panel>
          <div className="border-b border-[#d1cdc7] px-4 py-3">
            <h2 className="text-sm font-medium">Recent indexing jobs</h2>
          </div>
          <DataTable headers={["Status", "Mode", "Progress", "When"]}>
            {project.indexingJobs.map((job) => (
              <tr
                key={job.id}
                className="border-b border-[#d1cdc7] last:border-0"
              >
                <td className="px-4 py-3">
                  <JobBadge status={job.status} />
                </td>
                <td className="px-4 py-3 text-xs">
                  {job.mode} · {job.branch}
                </td>
                <td className="px-4 py-3 tabular-nums text-xs">
                  {job.processedFiles}/{job.totalFiles}
                  {job.failedFiles > 0 ? ` · ${job.failedFiles} fail` : ""}
                </td>
                <td className="px-4 py-3 text-[#696969]">
                  {formatDate(job.createdAt)}
                </td>
              </tr>
            ))}
          </DataTable>
        </Panel>
      </div>

      <div className="mt-6 grid gap-6 lg:grid-cols-2">
        <Panel className="p-5">
          <div className="flex items-center justify-between gap-3">
            <h2 className="text-sm font-medium">Architecture analysis</h2>
            {architecture ? (
              architectureStale ? (
                <Badge tone="warn">Stale</Badge>
              ) : (
                <Badge tone="good">Current</Badge>
              )
            ) : (
              <Badge>Not run</Badge>
            )}
          </div>
          {architecture ? (
            <dl className="mt-4 space-y-2 text-sm">
              <div className="flex justify-between gap-4">
                <dt className="text-[#696969]">Generated</dt>
                <dd>{formatDate(project.architectureGeneratedAt)}</dd>
              </div>
              <div className="flex justify-between gap-4">
                <dt className="text-[#696969]">At commit</dt>
                <dd className="font-mono text-xs">
                  {project.architectureCommitSha?.slice(0, 10) ?? "—"}
                </dd>
              </div>
              <div className="flex justify-between gap-4">
                <dt className="text-[#696969]">Modules</dt>
                <dd className="tabular-nums">{architecture.modules}</dd>
              </div>
              <div className="flex justify-between gap-4">
                <dt className="text-[#696969]">Risks</dt>
                <dd className="flex gap-1">
                  <Badge tone="bad">{architecture.risks.high} high</Badge>
                  <Badge tone="warn">{architecture.risks.medium} med</Badge>
                  <Badge>{architecture.risks.low} low</Badge>
                </dd>
              </div>
              <div className="flex justify-between gap-4">
                <dt className="text-[#696969]">GitHub issues opened</dt>
                <dd className="tabular-nums">{architecture.issuesOpened}</dd>
              </div>
            </dl>
          ) : (
            <p className="mt-3 text-sm text-[#696969]">
              No architecture analysis generated for this project.
            </p>
          )}
        </Panel>

        <Panel>
          <div className="border-b border-[#d1cdc7] px-4 py-3">
            <h2 className="text-sm font-medium">
              Deep PR analyses ({project._count.pullRequestAnalyses})
            </h2>
          </div>
          <DataTable headers={["PR", "Depth", "Risks", "Tests", "Generated"]}>
            {project.pullRequestAnalyses.length === 0 ? (
              <tr>
                <td colSpan={5} className="px-4 py-6 text-sm text-[#696969]">
                  No deep PR analyses yet.
                </td>
              </tr>
            ) : (
              project.pullRequestAnalyses.map((analysis) => {
                const summary = summarizePrAnalysis(analysis.result);
                return (
                  <tr
                    key={analysis.id}
                    className="border-b border-[#d1cdc7] last:border-0"
                  >
                    <td className="px-4 py-3">
                      <a
                        href={`${project.githubUrl.replace(/\.git$/, "").replace(/\/$/, "")}/pull/${analysis.prNumber}`}
                        target="_blank"
                        rel="noreferrer"
                        className="hover:underline"
                      >
                        #{analysis.prNumber}
                      </a>
                      <p className="font-mono text-xs text-[#696969]">
                        {analysis.headSha.slice(0, 7)}
                      </p>
                    </td>
                    <td className="px-4 py-3">
                      <Badge
                        tone={
                          analysis.depth === "full"
                            ? "accent"
                            : analysis.depth === "basic"
                              ? "neutral"
                              : "warn"
                        }
                      >
                        {reviewDepthLabel(analysis.depth)}
                      </Badge>
                    </td>
                    <td className="px-4 py-3 text-xs">
                      {summary.highRisks > 0 ? (
                        <Badge tone="bad">{summary.highRisks} high</Badge>
                      ) : null}
                      <span className="ml-1 text-[#696969]">
                        {summary.totalRisks} total
                      </span>
                    </td>
                    <td className="px-4 py-3 tabular-nums text-xs">
                      {analysis.depth === "full"
                        ? `${summary.missingTests} missing`
                        : "—"}
                    </td>
                    <td className="px-4 py-3 text-[#696969]">
                      {formatDate(analysis.generatedAt)}
                    </td>
                  </tr>
                );
              })
            )}
          </DataTable>
        </Panel>
      </div>

      <Panel className="mt-6">
        <div className="border-b border-[#d1cdc7] px-4 py-3">
          <h2 className="text-sm font-medium">
            Credit transactions ({project._count.creditTransactions})
          </h2>
        </div>
        <DataTable headers={["When", "User", "Reason", "Amount", "Balance"]}>
          {project.creditTransactions.length === 0 ? (
            <tr>
              <td colSpan={5} className="px-4 py-6 text-sm text-[#696969]">
                No credit activity attributed to this project.
              </td>
            </tr>
          ) : (
            project.creditTransactions.map((tx) => (
              <tr
                key={tx.id}
                className="border-b border-[#d1cdc7] last:border-0"
              >
                <td className="px-4 py-3 text-[#696969]">
                  {formatDate(tx.createdAt)}
                </td>
                <td className="px-4 py-3">
                  <Link
                    href={userPath(tx.user.id)}
                    className="hover:underline"
                  >
                    {tx.user.emailAdress}
                  </Link>
                </td>
                <td className="px-4 py-3">
                  <Badge>{tx.reason}</Badge>
                </td>
                <td
                  className={`px-4 py-3 tabular-nums ${
                    tx.amount < 0 ? "text-rose-700" : "text-emerald-700"
                  }`}
                >
                  {tx.amount > 0 ? "+" : ""}
                  {formatNumber(tx.amount)}
                </td>
                <td className="px-4 py-3 tabular-nums">
                  {formatNumber(tx.balanceAfter)}
                </td>
              </tr>
            ))
          )}
        </DataTable>
      </Panel>
    </>
  );
}

function JobBadge({ status }: { status: string }) {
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
