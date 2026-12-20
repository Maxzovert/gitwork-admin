import Link from "next/link";
import { notFound } from "next/navigation";

import { PasswordInput } from "@/components/password-input";
import { Badge, DataTable, PageHeader, Panel } from "@/components/ui";
import {
  clearBanAction,
  deleteUserAction,
  grantCreditsAction,
  resetDemoPasswordAction,
  setBanAction,
  setCreditsAction,
  setPlanAction,
} from "@/lib/actions";
import { embeddingProviderLabel } from "@/lib/api-catalog";
import { db } from "@/lib/db";
import {
  FEATURE_REASONS,
  FEATURE_REASON_VALUES,
  featureLabel,
  summarizeArchitecture,
} from "@/lib/feature-insights";
import { resolveUserIdParam, userPath } from "@/lib/user-path";
import { formatDate, formatNumber } from "@/lib/utils";

function banBadge(status: string) {
  if (status === "BLOCKED") return <Badge tone="warn">Blocked</Badge>;
  if (status === "TEMP_BANNED") return <Badge tone="warn">Temp ban</Badge>;
  if (status === "PERMANENT") return <Badge tone="bad">Permanent</Badge>;
  return <Badge tone="good">Active</Badge>;
}

function ArchitectureCell({
  project,
}: {
  project: {
    architecture: unknown;
    architectureGeneratedAt: Date | null;
    architectureCommitSha: string | null;
    lastIndexedCommitSha: string | null;
  };
}) {
  const summary = summarizeArchitecture(project.architecture);
  if (!summary) return <span className="text-xs text-[#696969]">Not run</span>;

  const stale =
    project.architectureCommitSha &&
    project.lastIndexedCommitSha &&
    project.architectureCommitSha !== project.lastIndexedCommitSha;

  return (
    <div className="space-y-1">
      <div className="flex flex-wrap items-center gap-1">
        {summary.risks.high > 0 ? (
          <Badge tone="bad">{summary.risks.high} high</Badge>
        ) : null}
        {summary.risks.medium > 0 ? (
          <Badge tone="warn">{summary.risks.medium} med</Badge>
        ) : null}
        {stale ? <Badge tone="neutral">Stale</Badge> : null}
      </div>
      <p className="text-xs text-[#696969]">
        {formatDate(project.architectureGeneratedAt)}
        {summary.issuesOpened ? ` · ${summary.issuesOpened} issues` : ""}
      </p>
    </div>
  );
}

function jobBadge(status: string) {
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

export default async function UserDetailPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ error?: string }>;
}) {
  const id = resolveUserIdParam((await params).id);
  const { error: actionError } = await searchParams;

  const user = await db.user.findUnique({
    where: { id },
    include: {
      userToProjects: {
        include: {
          project: {
            select: {
              id: true,
              name: true,
              githubUrl: true,
              deletedAt: true,
              lastIndexedAt: true,
              lastIndexedCommitSha: true,
              activeBranch: true,
              embeddingProvider: true,
              architecture: true,
              architectureGeneratedAt: true,
              architectureCommitSha: true,
            },
          },
        },
      },
      creditTransactions: {
        orderBy: { createdAt: "desc" },
        take: 20,
        include: {
          project: { select: { id: true, name: true } },
        },
      },
      planChanges: {
        orderBy: { createdAt: "desc" },
        take: 20,
        include: {
          changedBy: { select: { id: true, emailAdress: true } },
        },
      },
      indexingJobs: {
        orderBy: { createdAt: "desc" },
        take: 15,
        include: {
          project: { select: { id: true, name: true } },
        },
      },
      _count: {
        select: {
          questionsAsked: true,
          meetingsCreated: true,
          indexingJobs: true,
          creditTransactions: true,
          planChanges: true,
        },
      },
    },
  });

  if (!user) notFound();

  const [spendByReason, spentTotal, grantedTotal] = await Promise.all([
    db.creditTransaction.groupBy({
      by: ["reason"],
      where: { userId: id, amount: { lt: 0 } },
      _sum: { amount: true },
      _count: { _all: true },
      orderBy: { _sum: { amount: "asc" } },
    }),
    db.creditTransaction.aggregate({
      where: { userId: id, amount: { lt: 0 } },
      _sum: { amount: true },
    }),
    db.creditTransaction.aggregate({
      where: {
        userId: id,
        reason: { in: ["GRANT", "PLAN_ALLOTMENT", "REFUND"] },
        amount: { gt: 0 },
      },
      _sum: { amount: true },
    }),
  ]);

  const projectIds = user.userToProjects.map((m) => m.project.id);

  const [featureUsage, recentFeatureTx, prAnalysesByProject] =
    await Promise.all([
      db.creditTransaction.groupBy({
        by: ["reason"],
        where: {
          userId: id,
          reason: { in: [...FEATURE_REASON_VALUES] },
          amount: { lt: 0 },
        },
        _sum: { amount: true },
        _count: { _all: true },
        _max: { createdAt: true },
      }),
      db.creditTransaction.findMany({
        where: {
          userId: id,
          reason: { in: [...FEATURE_REASON_VALUES] },
          amount: { lt: 0 },
        },
        orderBy: { createdAt: "desc" },
        take: 15,
        include: { project: { select: { id: true, name: true } } },
      }),
      projectIds.length
        ? db.pullRequestAnalysis.groupBy({
            by: ["projectId"],
            where: { projectId: { in: projectIds } },
            _count: { _all: true },
            _max: { generatedAt: true },
          })
        : Promise.resolve([]),
    ]);

  const usageByReason = new Map(featureUsage.map((row) => [row.reason, row]));
  const prAnalysisCount = new Map(
    prAnalysesByProject.map((row) => [row.projectId, row._count._all]),
  );

  const isAdmin = user.platformRole === "ADMIN";
  const isDemo = user.accountType === "DEMO";
  const spent = Math.abs(spentTotal._sum.amount ?? 0);
  const granted = grantedTotal._sum.amount ?? 0;

  return (
    <>
      <PageHeader
        title={user.emailAdress}
        description={
          [user.firstName, user.lastName].filter(Boolean).join(" ") ||
          "Gitwork account"
        }
        actions={
          <div className="flex flex-wrap gap-2">
            {isDemo ? <Badge tone="accent">Demo</Badge> : <Badge>Real</Badge>}
            <Badge tone="accent">{user.plan}</Badge>
            {isAdmin ? <Badge>Admin</Badge> : null}
            {banBadge(user.banStatus)}
          </div>
        }
      />

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Panel className="p-4">
          <p className="eyebrow text-[#696969]">Balance</p>
          <p className="font-display mt-1 text-2xl tabular-nums">
            {formatNumber(user.credits)}
          </p>
          <p className="mt-1 text-xs text-[#696969]">
            Period ends {formatDate(user.creditPeriodEndsAt)}
          </p>
        </Panel>
        <Panel className="p-4">
          <p className="eyebrow text-[#696969]">Credits spent</p>
          <p className="font-display mt-1 text-2xl tabular-nums text-rose-700">
            {formatNumber(spent)}
          </p>
          <p className="mt-1 text-xs text-[#696969]">Lifetime lifetime</p>
        </Panel>
        <Panel className="p-4">
          <p className="eyebrow text-[#696969]">Credits granted</p>
          <p className="font-display mt-1 text-2xl tabular-nums text-emerald-700">
            {formatNumber(granted)}
          </p>
          <p className="mt-1 text-xs text-[#696969]">Grants / allotments</p>
        </Panel>
        <Panel className="p-4">
          <p className="eyebrow text-[#696969]">Activity</p>
          <p className="mt-2 text-sm">
            {user._count.questionsAsked} Q&A · {user._count.meetingsCreated}{" "}
            meetings
          </p>
          <p className="mt-1 text-xs text-[#696969]">
            {user._count.indexingJobs} indexing jobs · joined{" "}
            {formatDate(user.createdAt)}
          </p>
        </Panel>
      </div>

      <div className="mt-6 grid gap-6 lg:grid-cols-2">
        <Panel className="p-5">
          <h2 className="text-sm font-medium">Billing</h2>
          <form action={grantCreditsAction} className="mt-4 space-y-3">
            <input type="hidden" name="userId" value={user.id} />
            <label className="block text-sm">
              <span className="text-[#696969]">Grant credits</span>
              <input
                name="amount"
                type="number"
                min={1}
                required
                className="mt-1 h-10 w-full rounded-xl border border-[#d1cdc7] bg-white px-3 text-sm outline-none focus:border-[#141413]"
              />
            </label>
            <label className="block text-sm">
              <span className="text-[#696969]">Note (optional)</span>
              <input
                name="note"
                className="mt-1 h-10 w-full rounded-xl border border-[#d1cdc7] bg-white px-3 text-sm outline-none focus:border-[#141413]"
              />
            </label>
            <button
              type="submit"
              className="h-10 rounded-xl bg-[#cf4500] px-4 text-sm font-medium text-white transition hover:bg-[#b33c00]"
            >
              Grant
            </button>
          </form>

          <form
            action={setCreditsAction}
            className="mt-6 space-y-3 border-t border-[#d1cdc7] pt-5"
          >
            <input type="hidden" name="userId" value={user.id} />
            <label className="block text-sm">
              <span className="text-[#696969]">Set exact balance</span>
              <input
                name="credits"
                type="number"
                min={0}
                defaultValue={user.credits}
                required
                className="mt-1 h-10 w-full rounded-xl border border-[#d1cdc7] bg-white px-3 text-sm outline-none focus:border-[#141413]"
              />
            </label>
            <button
              type="submit"
              className="h-10 rounded-xl border border-[#d1cdc7] bg-white px-4 text-sm font-medium transition hover:bg-[#faf8f6]"
            >
              Set credits
            </button>
          </form>

          <form
            action={setPlanAction}
            className="mt-6 space-y-3 border-t border-[#d1cdc7] pt-5"
          >
            <input type="hidden" name="userId" value={user.id} />
            <label className="block text-sm">
              <span className="text-[#696969]">Plan</span>
              <select
                name="plan"
                defaultValue={user.plan}
                className="mt-1 h-10 w-full rounded-xl border border-[#d1cdc7] bg-white px-3 text-sm outline-none focus:border-[#141413]"
              >
                <option value="FREE">FREE</option>
                <option value="BASIC">BASIC (Pro)</option>
                <option value="PRO">PRO (Plus)</option>
              </select>
            </label>
            <button
              type="submit"
              className="h-10 rounded-xl bg-[#141413] px-4 text-sm font-medium text-[#f3f0ee] transition hover:bg-[#2a2928]"
            >
              Update plan
            </button>
          </form>
        </Panel>

        <Panel className="p-5">
          <h2 className="text-sm font-medium">Access controls</h2>
          {!isAdmin ? (
            <>
              <form action={setBanAction} className="mt-4 space-y-3">
                <input type="hidden" name="userId" value={user.id} />
                <label className="block text-sm">
                  <span className="text-[#696969]">Ban type</span>
                  <select
                    name="banStatus"
                    defaultValue="BLOCKED"
                    className="mt-1 h-10 w-full rounded-xl border border-[#d1cdc7] bg-white px-3 text-sm outline-none focus:border-[#141413]"
                  >
                    <option value="BLOCKED">Block</option>
                    <option value="TEMP_BANNED">Temporary ban</option>
                    <option value="PERMANENT">Permanent ban</option>
                  </select>
                </label>
                <label className="block text-sm">
                  <span className="text-[#696969]">
                    Expiry (required for temporary)
                  </span>
                  <input
                    name="banExpiresAt"
                    type="datetime-local"
                    className="mt-1 h-10 w-full rounded-xl border border-[#d1cdc7] bg-white px-3 text-sm outline-none focus:border-[#141413]"
                  />
                </label>
                <label className="block text-sm">
                  <span className="text-[#696969]">Reason</span>
                  <input
                    name="banReason"
                    className="mt-1 h-10 w-full rounded-xl border border-[#d1cdc7] bg-white px-3 text-sm outline-none focus:border-[#141413]"
                  />
                </label>
                <button
                  type="submit"
                  className="h-10 rounded-xl bg-[#cf4500] px-4 text-sm font-medium text-white transition hover:bg-[#b33c00]"
                >
                  Apply ban
                </button>
              </form>

              {user.banStatus !== "NONE" ? (
                <form
                  action={clearBanAction}
                  className="mt-4 border-t border-[#d1cdc7] pt-4"
                >
                  <input type="hidden" name="userId" value={user.id} />
                  <button
                    type="submit"
                    className="h-10 rounded-xl bg-[#141413] px-4 text-sm font-medium text-[#f3f0ee] transition hover:bg-[#2a2928]"
                  >
                    Clear ban
                  </button>
                </form>
              ) : null}
            </>
          ) : (
            <p className="mt-3 text-sm text-[#696969]">
              Platform admins cannot be banned from this console.
            </p>
          )}

          {isDemo ? (
            <form
              action={resetDemoPasswordAction}
              className="mt-6 space-y-3 border-t border-[#d1cdc7] pt-5"
            >
              <input type="hidden" name="userId" value={user.id} />
              <h3 className="text-sm font-medium">Reset demo password</h3>
              <label className="block text-sm">
                <span className="text-[#696969]">New password</span>
                <PasswordInput
                  required
                  minLength={8}
                  autoComplete="new-password"
                  className="mt-1 h-10 w-full rounded-xl border border-[#d1cdc7] bg-white px-3 pr-11 text-sm outline-none focus:border-[#141413]"
                />
              </label>
              <button
                type="submit"
                className="h-10 rounded-xl border border-[#d1cdc7] bg-white px-4 text-sm font-medium transition hover:bg-[#faf8f6]"
              >
                Reset password
              </button>
            </form>
          ) : null}

          {!isAdmin ? (
            <form
              id="danger"
              action={deleteUserAction}
              className="mt-6 space-y-3 border-t border-[#d1cdc7] pt-5"
            >
              <input type="hidden" name="userId" value={user.id} />
              <h3 className="text-sm font-medium text-[#8a1f11]">
                Delete user
              </h3>
              {actionError ? (
                <p className="rounded-lg bg-[#fdecea] px-3 py-2 text-sm text-[#8a1f11]">
                  {actionError}
                </p>
              ) : null}
              <p className="text-xs text-[#696969]">
                Permanently deletes this account and all related data
                (owned projects, embeddings, questions, meetings, credits,
                invites). Type{" "}
                <span className="font-medium text-[#141413]">
                  {user.emailAdress}
                </span>{" "}
                to confirm.
              </p>
              <input
                name="confirmEmail"
                required
                placeholder={user.emailAdress}
                className="h-10 w-full rounded-xl border border-[#d1cdc7] bg-white px-3 text-sm outline-none focus:border-[#141413]"
              />
              <button
                type="submit"
                className="h-10 rounded-xl bg-[#8a1f11] px-4 text-sm font-medium text-white transition hover:bg-[#6f180d]"
              >
                Delete permanently
              </button>
            </form>
          ) : null}
        </Panel>
      </div>

      <div className="mt-6 grid gap-6 lg:grid-cols-2">
        <Panel>
          <div className="border-b border-[#d1cdc7] px-4 py-3">
            <h2 className="text-sm font-medium">Credit spend by reason</h2>
          </div>
          <ul className="divide-y divide-[#d1cdc7]">
            {spendByReason.length === 0 ? (
              <li className="px-4 py-6 text-sm text-[#696969]">
                No credit spend yet.
              </li>
            ) : (
              spendByReason.map((row) => (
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
              ))
            )}
          </ul>
        </Panel>

        <Panel>
          <div className="border-b border-[#d1cdc7] px-4 py-3">
            <h2 className="text-sm font-medium">
              Plan history ({user._count.planChanges})
            </h2>
          </div>
          <DataTable headers={["When", "Change", "By", "Reason"]}>
            {user.planChanges.length === 0 ? (
              <tr>
                <td
                  colSpan={4}
                  className="px-4 py-6 text-sm text-[#696969]"
                >
                  No plan changes recorded yet. Updates from this console will
                  appear here.
                </td>
              </tr>
            ) : (
              user.planChanges.map((change) => (
                <tr
                  key={change.id}
                  className="border-b border-[#d1cdc7] last:border-0"
                >
                  <td className="px-4 py-3 text-[#696969]">
                    {formatDate(change.createdAt)}
                  </td>
                  <td className="px-4 py-3 text-sm">
                    <Badge>{change.fromPlan ?? "—"}</Badge>
                    <span className="mx-1 text-[#696969]">→</span>
                    <Badge tone="accent">{change.toPlan}</Badge>
                  </td>
                  <td className="px-4 py-3 text-xs text-[#696969]">
                    {change.changedBy?.emailAdress ?? "system"}
                  </td>
                  <td className="px-4 py-3 text-xs text-[#696969]">
                    {change.reason ?? "—"}
                  </td>
                </tr>
              ))
            )}
          </DataTable>
        </Panel>
      </div>

      <div className="mt-6 grid gap-6 lg:grid-cols-2">
        <Panel>
          <div className="border-b border-[#d1cdc7] px-4 py-3">
            <h2 className="text-sm font-medium">Feature usage</h2>
            <p className="mt-0.5 text-xs text-[#696969]">
              Paid AI runs. Cached deep PR analyses cost nothing and are not
              counted here.
            </p>
          </div>
          <DataTable headers={["Feature", "Runs", "Credits", "Last used"]}>
            {FEATURE_REASONS.map((feature) => {
              const row = usageByReason.get(feature.reason);
              return (
                <tr
                  key={feature.reason}
                  className="border-b border-[#d1cdc7] last:border-0"
                >
                  <td className="px-4 py-3">{feature.label}</td>
                  <td className="px-4 py-3 tabular-nums">
                    {formatNumber(row?._count._all ?? 0)}
                  </td>
                  <td className="px-4 py-3 tabular-nums text-rose-700">
                    {formatNumber(Math.abs(row?._sum.amount ?? 0))}
                  </td>
                  <td className="px-4 py-3 text-[#696969]">
                    {row?._max.createdAt
                      ? formatDate(row._max.createdAt)
                      : "Never"}
                  </td>
                </tr>
              );
            })}
          </DataTable>
        </Panel>

        <Panel>
          <div className="border-b border-[#d1cdc7] px-4 py-3">
            <h2 className="text-sm font-medium">Recent feature runs</h2>
          </div>
          <DataTable headers={["When", "Feature", "Project", "Credits"]}>
            {recentFeatureTx.length === 0 ? (
              <tr>
                <td colSpan={4} className="px-4 py-6 text-sm text-[#696969]">
                  No architecture, PR, or release runs yet.
                </td>
              </tr>
            ) : (
              recentFeatureTx.map((tx) => (
                <tr
                  key={tx.id}
                  className="border-b border-[#d1cdc7] last:border-0"
                >
                  <td className="px-4 py-3 text-[#696969]">
                    {formatDate(tx.createdAt)}
                  </td>
                  <td className="px-4 py-3">
                    <Badge>{featureLabel(tx.reason)}</Badge>
                    {tx.referenceId?.startsWith("pr:") ? (
                      <span className="ml-1.5 font-mono text-xs text-[#696969]">
                        #{tx.referenceId.slice(3)}
                      </span>
                    ) : null}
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
                  <td className="px-4 py-3 tabular-nums text-rose-700">
                    {formatNumber(Math.abs(tx.amount))}
                  </td>
                </tr>
              ))
            )}
          </DataTable>
        </Panel>
      </div>

      <Panel className="mt-6">
        <div className="flex items-center justify-between border-b border-[#d1cdc7] px-4 py-3">
          <h2 className="text-sm font-medium">
            Transaction history ({user._count.creditTransactions})
          </h2>
          <Link
            href={userPath(user.id, "/transactions")}
            className="text-xs font-medium text-[#cf4500] hover:underline"
          >
            View all
          </Link>
        </div>
        <DataTable
          headers={["When", "Reason", "Amount", "Balance", "Project"]}
        >
          {user.creditTransactions.map((tx) => (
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
            </tr>
          ))}
        </DataTable>
      </Panel>

      <div className="mt-6 grid gap-6 lg:grid-cols-2">
        <Panel>
          <div className="border-b border-[#d1cdc7] px-4 py-3">
            <h2 className="text-sm font-medium">Projects</h2>
          </div>
          <DataTable
            headers={[
              "Project",
              "Role",
              "Index",
              "Architecture",
              "PR analyses",
              "Status",
            ]}
          >
            {user.userToProjects.length === 0 ? (
              <tr>
                <td
                  colSpan={6}
                  className="px-4 py-6 text-sm text-[#696969]"
                >
                  No projects.
                </td>
              </tr>
            ) : (
              user.userToProjects.map((m) => (
                <tr
                  key={m.id}
                  className="border-b border-[#d1cdc7] last:border-0"
                >
                  <td className="px-4 py-3">
                    <Link
                      href={`/projects/${m.project.id}`}
                      className="hover:underline"
                    >
                      {m.project.name}
                    </Link>
                    <p className="truncate text-xs text-[#696969]">
                      Indexed {formatDate(m.project.lastIndexedAt)}
                    </p>
                  </td>
                  <td className="px-4 py-3">{m.role}</td>
                  <td className="px-4 py-3">
                    <Badge
                      tone={
                        m.project.embeddingProvider === "JINA"
                          ? "accent"
                          : "neutral"
                      }
                    >
                      {embeddingProviderLabel(m.project.embeddingProvider)}
                    </Badge>
                  </td>
                  <td className="px-4 py-3">
                    <ArchitectureCell project={m.project} />
                  </td>
                  <td className="px-4 py-3 tabular-nums">
                    {formatNumber(prAnalysisCount.get(m.project.id) ?? 0)}
                  </td>
                  <td className="px-4 py-3">
                    {m.project.deletedAt ? (
                      <Badge tone="bad">Deleted</Badge>
                    ) : (
                      <Badge tone="good">Active</Badge>
                    )}
                  </td>
                </tr>
              ))
            )}
          </DataTable>
        </Panel>

        <Panel>
          <div className="border-b border-[#d1cdc7] px-4 py-3">
            <h2 className="text-sm font-medium">Indexing jobs</h2>
          </div>
          <DataTable headers={["Project", "Status", "Progress", "When"]}>
            {user.indexingJobs.length === 0 ? (
              <tr>
                <td
                  colSpan={4}
                  className="px-4 py-6 text-sm text-[#696969]"
                >
                  No indexing jobs triggered by this user.
                </td>
              </tr>
            ) : (
              user.indexingJobs.map((job) => (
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
                    <p className="font-mono text-xs text-[#696969]">
                      {job.mode} · {job.branch}
                    </p>
                  </td>
                  <td className="px-4 py-3">{jobBadge(job.status)}</td>
                  <td className="px-4 py-3 tabular-nums text-xs">
                    {job.processedFiles}/{job.totalFiles}
                  </td>
                  <td className="px-4 py-3 text-[#696969]">
                    {formatDate(job.createdAt)}
                  </td>
                </tr>
              ))
            )}
          </DataTable>
        </Panel>
      </div>
    </>
  );
}
