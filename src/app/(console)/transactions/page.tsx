import Link from "next/link";

import {
  Badge,
  DataTable,
  PageHeader,
  Panel,
  StatCard,
} from "@/components/ui";
import { db } from "@/lib/db";
import {
  describeStripeLedgerTx,
  formatUsdCents,
  isStripeCheckoutReference,
} from "@/lib/stripe-display";
import { userPath } from "@/lib/user-path";
import { formatDate, formatNumber } from "@/lib/utils";

const PAGE_SIZE = 50;

export default async function TransactionsPage({
  searchParams,
}: {
  searchParams: Promise<{ page?: string; type?: string }>;
}) {
  const { page: pageRaw, type } = await searchParams;
  const page = Math.max(1, Number(pageRaw) || 1);
  const skip = (page - 1) * PAGE_SIZE;

  const reasonFilter =
    type === "plan"
      ? { reason: "PLAN_ALLOTMENT" as const }
      : type === "topup"
        ? { reason: "GRANT" as const }
        : {
            reason: { in: ["GRANT", "PLAN_ALLOTMENT"] as const },
          };

  const where = {
    referenceId: { startsWith: "cs_" },
    ...reasonFilter,
  };

  const [total, rows, planCount, topupCount, recentSum] = await Promise.all([
    db.creditTransaction.count({ where }),
    db.creditTransaction.findMany({
      where,
      orderBy: { createdAt: "desc" },
      skip,
      take: PAGE_SIZE,
      include: {
        user: {
          select: {
            id: true,
            emailAdress: true,
            plan: true,
            accountType: true,
          },
        },
      },
    }),
    db.creditTransaction.count({
      where: { referenceId: { startsWith: "cs_" }, reason: "PLAN_ALLOTMENT" },
    }),
    db.creditTransaction.count({
      where: { referenceId: { startsWith: "cs_" }, reason: "GRANT" },
    }),
    db.creditTransaction.findMany({
      where: {
        referenceId: { startsWith: "cs_" },
        createdAt: { gte: new Date(Date.now() - 30 * 24 * 60 * 60 * 1000) },
        reason: { in: ["GRANT", "PLAN_ALLOTMENT"] },
      },
      select: { amount: true, reason: true },
    }),
  ]);

  const revenue30dCents = recentSum.reduce((sum, tx) => {
    const meta = describeStripeLedgerTx(tx);
    return sum + (meta.amountCents ?? 0);
  }, 0);

  const totalPages = Math.max(1, Math.ceil(total / PAGE_SIZE));

  return (
    <>
      <PageHeader
        title="Transactions"
        description="Stripe Checkout payments from the Gitwork app (session id starts with cs_)."
      />

      <div className="mb-6 grid gap-4 sm:grid-cols-3">
        <StatCard
          label="Stripe payments"
          value={formatNumber(planCount + topupCount)}
          hint={`${formatNumber(planCount)} plans · ${formatNumber(topupCount)} top-ups`}
        />
        <StatCard
          label="Est. revenue (30d)"
          value={formatUsdCents(revenue30dCents)}
          hint="From known pack/plan prices"
        />
        <StatCard
          label="Showing"
          value={formatNumber(total)}
          hint={type === "plan" ? "Plans only" : type === "topup" ? "Top-ups only" : "All Stripe"}
        />
      </div>

      <div className="mb-4 flex flex-wrap gap-2 text-xs">
        <Link
          href="/transactions"
          className="rounded-xl border border-[#d1cdc7] bg-white px-3 py-1.5 font-medium hover:bg-[#faf8f6]"
        >
          All
        </Link>
        <Link
          href="/transactions?type=plan"
          className="rounded-xl border border-[#d1cdc7] bg-white px-3 py-1.5 font-medium hover:bg-[#faf8f6]"
        >
          Plans
        </Link>
        <Link
          href="/transactions?type=topup"
          className="rounded-xl border border-[#d1cdc7] bg-white px-3 py-1.5 font-medium hover:bg-[#faf8f6]"
        >
          Top-ups
        </Link>
      </div>

      <Panel>
        <div className="flex items-center justify-between border-b border-[#d1cdc7] px-4 py-3">
          <p className="text-sm text-[#696969]">
            Page {page} of {totalPages}
          </p>
          <div className="flex gap-2">
            {page > 1 ? (
              <Link
                href={`/transactions?page=${page - 1}${type ? `&type=${type}` : ""}`}
                className="rounded-xl border border-[#d1cdc7] bg-white px-3 py-1.5 text-xs font-medium hover:bg-[#faf8f6]"
              >
                Previous
              </Link>
            ) : null}
            {page < totalPages ? (
              <Link
                href={`/transactions?page=${page + 1}${type ? `&type=${type}` : ""}`}
                className="rounded-xl border border-[#d1cdc7] bg-white px-3 py-1.5 text-xs font-medium hover:bg-[#faf8f6]"
              >
                Next
              </Link>
            ) : null}
          </div>
        </div>

        <DataTable
          headers={[
            "When",
            "User",
            "Type",
            "Product",
            "Credits",
            "Amount",
            "Session",
          ]}
        >
          {rows.length === 0 ? (
            <tr>
              <td colSpan={7} className="px-4 py-8 text-sm text-[#696969]">
                No Stripe checkout payments recorded yet. Paid checkouts from
                the app land here after the Stripe webhook runs.
              </td>
            </tr>
          ) : (
            rows.map((tx) => {
              const meta = describeStripeLedgerTx(tx);
              const sessionId = tx.referenceId ?? "";
              return (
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
                      className="font-medium hover:underline"
                    >
                      {tx.user.emailAdress}
                    </Link>
                    <p className="text-xs text-[#696969]">
                      {tx.user.accountType === "DEMO" ? "Demo · " : ""}
                      {tx.user.plan}
                    </p>
                  </td>
                  <td className="px-4 py-3">
                    <Badge
                      tone={
                        meta.kind === "Plan purchase" ? "accent" : "neutral"
                      }
                    >
                      {meta.kind}
                    </Badge>
                  </td>
                  <td className="px-4 py-3 text-sm">{meta.product}</td>
                  <td className="px-4 py-3 tabular-nums text-emerald-700">
                    +{formatNumber(tx.amount)}
                  </td>
                  <td className="px-4 py-3 tabular-nums">
                    {formatUsdCents(meta.amountCents)}
                  </td>
                  <td className="max-w-[12rem] truncate px-4 py-3 font-mono text-xs text-[#696969]" title={sessionId}>
                    {isStripeCheckoutReference(sessionId)
                      ? sessionId
                      : "—"}
                  </td>
                </tr>
              );
            })
          )}
        </DataTable>
      </Panel>
    </>
  );
}
