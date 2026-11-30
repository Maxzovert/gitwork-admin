import Link from "next/link";

import { Badge, DataTable, PageHeader, Panel, StatCard } from "@/components/ui";
import { db } from "@/lib/db";
import { formatDate, formatNumber } from "@/lib/utils";

export default async function CreditsPage() {
  const since = new Date(Date.now() - 7 * 24 * 60 * 60 * 1000);

  const [spent, granted, byReason, recent] = await Promise.all([
    db.creditTransaction.aggregate({
      where: { amount: { lt: 0 }, createdAt: { gte: since } },
      _sum: { amount: true },
    }),
    db.creditTransaction.aggregate({
      where: {
        reason: { in: ["GRANT", "PLAN_ALLOTMENT", "REFUND"] },
        createdAt: { gte: since },
      },
      _sum: { amount: true },
    }),
    db.creditTransaction.groupBy({
      by: ["reason"],
      where: { createdAt: { gte: since }, amount: { lt: 0 } },
      _sum: { amount: true },
      _count: { _all: true },
      orderBy: { _sum: { amount: "asc" } },
    }),
    db.creditTransaction.findMany({
      orderBy: { createdAt: "desc" },
      take: 50,
      include: {
        user: { select: { id: true, emailAdress: true } },
        project: { select: { id: true, name: true } },
      },
    }),
  ]);

  return (
    <>
      <PageHeader
        title="Credits"
        description="Usage ledger, grants, and spend by reason (last 7 days)."
      />

      <div className="grid gap-4 sm:grid-cols-2">
        <StatCard
          label="Spent (7d)"
          value={formatNumber(Math.abs(spent._sum.amount ?? 0))}
        />
        <StatCard
          label="Granted / allotted (7d)"
          value={formatNumber(granted._sum.amount ?? 0)}
        />
      </div>

      <div className="mt-6 grid gap-6 lg:grid-cols-3">
        <Panel className="lg:col-span-1">
          <div className="border-b border-[#d1cdc7] px-4 py-3">
            <h2 className="text-sm font-medium">Spend by reason</h2>
          </div>
          <ul className="divide-y divide-[#d1cdc7]">
            {byReason.map((row) => (
              <li
                key={row.reason}
                className="flex items-center justify-between px-4 py-3 text-sm"
              >
                <span>
                  <Badge>{row.reason}</Badge>
                  <span className="ml-2 text-xs text-[#696969]">
                    {row._count._all} tx
                  </span>
                </span>
                <span className="tabular-nums text-rose-700">
                  {formatNumber(Math.abs(row._sum.amount ?? 0))}
                </span>
              </li>
            ))}
            {byReason.length === 0 ? (
              <li className="px-4 py-6 text-sm text-[#696969]">
                No spend in the last 7 days.
              </li>
            ) : null}
          </ul>
        </Panel>

        <Panel className="lg:col-span-2">
          <div className="border-b border-[#d1cdc7] px-4 py-3">
            <h2 className="text-sm font-medium">Recent transactions</h2>
          </div>
          <DataTable
            headers={["When", "User", "Reason", "Amount", "Project"]}
          >
            {recent.map((tx) => (
              <tr
                key={tx.id}
                className="border-b border-[#d1cdc7] last:border-0"
              >
                <td className="px-4 py-3 text-[#696969]">
                  {formatDate(tx.createdAt)}
                </td>
                <td className="px-4 py-3">
                  <Link
                    href={`/users/${tx.user.id}`}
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
              </tr>
            ))}
          </DataTable>
        </Panel>
      </div>
    </>
  );
}
