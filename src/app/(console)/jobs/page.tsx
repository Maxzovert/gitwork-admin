import Link from "next/link";

import {
  Badge,
  DataTable,
  PageHeader,
  Panel,
} from "@/components/ui";
import { db } from "@/lib/db";
import { userPath } from "@/lib/user-path";
import { formatDate } from "@/lib/utils";

export default async function JobsPage({
  searchParams,
}: {
  searchParams: Promise<{ status?: string }>;
}) {
  const { status } = await searchParams;
  const statusFilter =
    status === "FAILED" ||
    status === "QUEUED" ||
    status === "PROCESSING" ||
    status === "COMPLETED"
      ? status
      : undefined;

  const [jobs, counts] = await Promise.all([
    db.indexingJob.findMany({
      where: statusFilter ? { status: statusFilter } : undefined,
      orderBy: { createdAt: "desc" },
      take: 100,
      include: {
        project: { select: { id: true, name: true } },
        triggeredBy: { select: { id: true, emailAdress: true } },
      },
    }),
    db.indexingJob.groupBy({
      by: ["status"],
      _count: { _all: true },
    }),
  ]);

  const countMap = Object.fromEntries(
    counts.map((c) => [c.status, c._count._all]),
  );

  return (
    <>
      <PageHeader
        title="Indexing"
        description="Queue health, failures, and per-job progress."
        actions={
          <div className="flex flex-wrap gap-2 text-xs">
            {(
              [
                ["ALL", undefined],
                ["QUEUED", "QUEUED"],
                ["PROCESSING", "PROCESSING"],
                ["FAILED", "FAILED"],
                ["COMPLETED", "COMPLETED"],
              ] as const
            ).map(([label, value]) => (
              <Link
                key={label}
                href={value ? `/jobs?status=${value}` : "/jobs"}
                className="rounded-xl border border-[#d1cdc7] bg-white px-3 py-1.5 font-medium text-[#141413] transition hover:bg-[#faf8f6]"
              >
                {label}
                {value ? ` (${countMap[value] ?? 0})` : ""}
              </Link>
            ))}
          </div>
        }
      />

      <Panel>
        <DataTable
          headers={[
            "Project",
            "Status",
            "Mode",
            "Branch",
            "Progress",
            "Triggered by",
            "When",
          ]}
        >
          {jobs.map((job) => (
            <tr
              key={job.id}
              className="border-b border-[#d1cdc7] last:border-0"
            >
              <td className="px-4 py-3">
                <Link
                  href={`/projects/${job.project.id}`}
                  className="hover:underline"
                >
                  {job.project.name}
                </Link>
              </td>
              <td className="px-4 py-3">
                <JobBadge status={job.status} />
              </td>
              <td className="px-4 py-3 text-xs">{job.mode}</td>
              <td className="px-4 py-3 font-mono text-xs">{job.branch}</td>
              <td className="px-4 py-3">
                <p className="tabular-nums text-xs">
                  {job.processedFiles}/{job.totalFiles}
                </p>
                {job.errorMessage ? (
                  <p className="mt-0.5 max-w-xs truncate text-xs text-rose-700">
                    {job.errorMessage}
                  </p>
                ) : null}
              </td>
              <td className="px-4 py-3 text-xs">
                {job.triggeredBy ? (
                  <Link
                    href={userPath(job.triggeredBy.id)}
                    className="hover:underline"
                  >
                    {job.triggeredBy.emailAdress}
                  </Link>
                ) : (
                  <span className="text-[#696969]">webhook/system</span>
                )}
              </td>
              <td className="px-4 py-3 text-[#696969]">
                {formatDate(job.createdAt)}
              </td>
            </tr>
          ))}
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
