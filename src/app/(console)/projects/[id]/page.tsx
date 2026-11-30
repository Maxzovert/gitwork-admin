import Link from "next/link";
import { notFound } from "next/navigation";

import { Badge, DataTable, PageHeader, Panel } from "@/components/ui";
import {
  restoreProjectAction,
  softDeleteProjectAction,
} from "@/lib/actions";
import { db } from "@/lib/db";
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
        take: 15,
      },
      branchIndexStates: true,
      _count: {
        select: {
          sourceCodeEmbeddings: true,
          savedQuestions: true,
          meetings: true,
          commit: true,
        },
      },
    },
  });

  if (!project) notFound();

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

      <div className="grid gap-4 sm:grid-cols-4">
        <Panel className="p-4">
          <p className="eyebrow text-[#696969]">
            Embeddings
          </p>
          <p className="mt-1 font-display text-2xl tabular-nums">
            {formatNumber(project._count.sourceCodeEmbeddings)}
          </p>
        </Panel>
        <Panel className="p-4">
          <p className="eyebrow text-[#696969]">
            Q&A
          </p>
          <p className="mt-1 font-display text-2xl tabular-nums">
            {formatNumber(project._count.savedQuestions)}
          </p>
        </Panel>
        <Panel className="p-4">
          <p className="eyebrow text-[#696969]">
            Meetings
          </p>
          <p className="mt-1 font-display text-2xl tabular-nums">
            {formatNumber(project._count.meetings)}
          </p>
        </Panel>
        <Panel className="p-4">
          <p className="eyebrow text-[#696969]">
            Commits
          </p>
          <p className="mt-1 font-display text-2xl tabular-nums">
            {formatNumber(project._count.commit)}
          </p>
        </Panel>
      </div>

      <div className="mt-6 grid gap-6 lg:grid-cols-2">
        <Panel className="p-5">
          <h2 className="text-sm font-medium">Index state</h2>
          <dl className="mt-4 space-y-2 text-sm">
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
                    href={`/users/${m.user.id}`}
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
