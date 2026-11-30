import Link from "next/link";
import { notFound } from "next/navigation";

import { Badge, DataTable, PageHeader, Panel } from "@/components/ui";
import { db } from "@/lib/db";
import { resolveUserIdParam, userPath } from "@/lib/user-path";
import { formatDate, formatNumber } from "@/lib/utils";

const PAGE_SIZE = 50;

export default async function UserTransactionsPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ page?: string }>;
}) {
  const id = resolveUserIdParam((await params).id);
  const { page: pageRaw } = await searchParams;
  const page = Math.max(1, Number(pageRaw) || 1);
  const skip = (page - 1) * PAGE_SIZE;

  const user = await db.user.findUnique({
    where: { id },
    select: {
      id: true,
      emailAdress: true,
      credits: true,
      plan: true,
    },
  });
  if (!user) notFound();

  const [total, transactions] = await Promise.all([
    db.creditTransaction.count({ where: { userId: id } }),
    db.creditTransaction.findMany({
      where: { userId: id },
      orderBy: { createdAt: "desc" },
      skip,
      take: PAGE_SIZE,
      include: {
        project: { select: { id: true, name: true } },
      },
    }),
  ]);

  const totalPages = Math.max(1, Math.ceil(total / PAGE_SIZE));

  return (
    <>
      <PageHeader
        title="Transaction history"
        description={`${user.emailAdress} · balance ${formatNumber(user.credits)} · ${user.plan}`}
        actions={
          <Link
            href={userPath(user.id)}
            className="rounded-xl border border-[#d1cdc7] bg-white px-3 py-2 text-sm font-medium transition hover:bg-[#faf8f6]"
          >
            Back to user
          </Link>
        }
      />

      <Panel>
        <div className="flex items-center justify-between border-b border-[#d1cdc7] px-4 py-3">
          <p className="text-sm text-[#696969]">
            {formatNumber(total)} transactions · page {page} of {totalPages}
          </p>
          <div className="flex gap-2">
            {page > 1 ? (
              <Link
                href={`${userPath(id, "/transactions")}?page=${page - 1}`}
                className="rounded-xl border border-[#d1cdc7] bg-white px-3 py-1.5 text-xs font-medium hover:bg-[#faf8f6]"
              >
                Previous
              </Link>
            ) : null}
            {page < totalPages ? (
              <Link
                href={`${userPath(id, "/transactions")}?page=${page + 1}`}
                className="rounded-xl border border-[#d1cdc7] bg-white px-3 py-1.5 text-xs font-medium hover:bg-[#faf8f6]"
              >
                Next
              </Link>
            ) : null}
          </div>
        </div>
        <DataTable
          headers={["When", "Reason", "Amount", "Balance", "Project", "Ref"]}
        >
          {transactions.map((tx) => (
            <tr
              key={tx.id}
              className="border-b border-[#d1cdc7] last:border-0"
            >
              <td className="px-4 py-3 text-[#696969]">
                {formatDate(tx.createdAt)}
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
              <td className="px-4 py-3">
                {tx.project ? (
                  <Link
                    href={`/projects/${tx.project.id}`}
                    className="hover:underline"
                  >
                    {tx.project.name}
                  </Link>
                ) : (
                  <span className="text-[#696969]">—</span>
                )}
              </td>
              <td className="max-w-[14rem] truncate px-4 py-3 font-mono text-xs text-[#696969]">
                {tx.referenceId ?? "—"}
              </td>
            </tr>
          ))}
        </DataTable>
      </Panel>
    </>
  );
}
