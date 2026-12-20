import Link from "next/link";

import {
  Badge,
  DataTable,
  PageHeader,
  Panel,
  SearchForm,
} from "@/components/ui";
import { embeddingProviderLabel } from "@/lib/api-catalog";
import { db } from "@/lib/db";
import { userPath } from "@/lib/user-path";
import { formatDate } from "@/lib/utils";

export default async function ProjectsPage({
  searchParams,
}: {
  searchParams: Promise<{ q?: string; status?: string }>;
}) {
  const { q, status } = await searchParams;
  const query = q?.trim();

  const projects = await db.project.findMany({
    where: {
      AND: [
        status === "deleted"
          ? { deletedAt: { not: null } }
          : status === "active"
            ? { deletedAt: null }
            : {},
        query
          ? {
              OR: [
                { name: { contains: query, mode: "insensitive" } },
                { githubUrl: { contains: query, mode: "insensitive" } },
              ],
            }
          : {},
      ],
    },
    orderBy: { updatedAt: "desc" },
    take: 100,
    include: {
      userToProjects: {
        where: { role: "OWNER" },
        take: 1,
        include: {
          user: { select: { id: true, emailAdress: true } },
        },
      },
      _count: {
        select: {
          sourceCodeEmbeddings: true,
          indexingJobs: true,
          meetings: true,
        },
      },
    },
  });

  return (
    <>
      <PageHeader
        title="Projects"
        description="Workspaces, owners, index freshness, and soft-deletes."
        actions={
          <div className="flex flex-wrap items-center gap-2">
            <Link
              href="/projects?status=active"
              className="rounded-xl border border-[#d1cdc7] bg-white px-3 py-1.5 text-xs font-medium transition hover:bg-[#faf8f6]"
            >
              Active
            </Link>
            <Link
              href="/projects?status=deleted"
              className="rounded-xl border border-[#d1cdc7] bg-white px-3 py-1.5 text-xs font-medium transition hover:bg-[#faf8f6]"
            >
              Deleted
            </Link>
            <SearchForm placeholder="Search name or repo URL" defaultValue={q} />
          </div>
        }
      />

      <Panel>
        <DataTable
          headers={[
            "Project",
            "Owner",
            "Index model",
            "Branch",
            "Embeddings",
            "Indexed",
            "Status",
          ]}
        >
          {projects.map((project) => {
            const owner = project.userToProjects[0]?.user;
            return (
              <tr
                key={project.id}
                className="border-b border-[#d1cdc7] last:border-0"
              >
                <td className="px-4 py-3">
                  <Link
                    href={`/projects/${project.id}`}
                    className="font-medium hover:underline"
                  >
                    {project.name}
                  </Link>
                  <p className="truncate text-xs text-[#696969]">
                    {project.githubUrl}
                  </p>
                </td>
                <td className="px-4 py-3">
                  {owner ? (
                    <Link
                      href={userPath(owner.id)}
                      className="hover:underline"
                    >
                      {owner.emailAdress}
                    </Link>
                  ) : (
                    "—"
                  )}
                </td>
                <td className="px-4 py-3">
                  <Badge
                    tone={
                      project.embeddingProvider === "JINA"
                        ? "accent"
                        : project.embeddingProvider === "GEMINI"
                          ? "neutral"
                          : "warn"
                    }
                  >
                    {embeddingProviderLabel(project.embeddingProvider)}
                  </Badge>
                </td>
                <td className="px-4 py-3 font-mono text-xs">
                  {project.activeBranch ?? "—"}
                </td>
                <td className="px-4 py-3 tabular-nums">
                  {project._count.sourceCodeEmbeddings}
                </td>
                <td className="px-4 py-3 text-[#696969]">
                  {formatDate(project.lastIndexedAt)}
                </td>
                <td className="px-4 py-3">
                  {project.deletedAt ? (
                    <Badge tone="bad">Deleted</Badge>
                  ) : (
                    <Badge tone="good">Active</Badge>
                  )}
                </td>
              </tr>
            );
          })}
        </DataTable>
      </Panel>
    </>
  );
}
