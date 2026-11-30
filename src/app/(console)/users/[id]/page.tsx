import Link from "next/link";
import { notFound } from "next/navigation";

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
import { db } from "@/lib/db";
import { formatDate, formatNumber } from "@/lib/utils";

function banBadge(status: string) {
  if (status === "BLOCKED") return <Badge tone="warn">Blocked</Badge>;
  if (status === "TEMP_BANNED") return <Badge tone="warn">Temp ban</Badge>;
  if (status === "PERMANENT") return <Badge tone="bad">Permanent</Badge>;
  return <Badge tone="good">Active</Badge>;
}

export default async function UserDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;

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
            },
          },
        },
      },
      creditTransactions: {
        orderBy: { createdAt: "desc" },
        take: 15,
      },
      _count: {
        select: {
          questionsAsked: true,
          meetingsCreated: true,
          indexingJobs: true,
          creditTransactions: true,
        },
      },
    },
  });

  if (!user) notFound();

  const isAdmin = user.platformRole === "ADMIN";
  const isDemo = user.accountType === "DEMO";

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

      <div className="grid gap-4 sm:grid-cols-3">
        <Panel className="p-4">
          <p className="eyebrow text-[#696969]">Credits</p>
          <p className="font-display mt-1 text-2xl tabular-nums">
            {formatNumber(user.credits)}
          </p>
          <p className="mt-1 text-xs text-[#696969]">
            Period ends {formatDate(user.creditPeriodEndsAt)}
          </p>
        </Panel>
        <Panel className="p-4">
          <p className="eyebrow text-[#696969]">Activity</p>
          <p className="mt-2 text-sm">
            {user._count.questionsAsked} Q&A · {user._count.meetingsCreated}{" "}
            meetings · {user._count.indexingJobs} jobs
          </p>
          <p className="mt-1 text-xs text-[#696969]">
            Joined {formatDate(user.createdAt)}
          </p>
        </Panel>
        <Panel className="p-4">
          <p className="eyebrow text-[#696969]">Identity</p>
          <p className="mt-2 break-all text-xs text-[#696969]">
            Auth0: {user.auth0Sub ?? "—"}
          </p>
          <p className="mt-1 break-all text-xs text-[#696969]">
            GitHub: {user.githubUserId ?? "—"}
          </p>
          {user.banReason ? (
            <p className="mt-2 text-xs text-[#8a1f11]">
              Ban reason: {user.banReason}
            </p>
          ) : null}
          {user.banExpiresAt ? (
            <p className="mt-1 text-xs text-[#696969]">
              Ban expires {formatDate(user.banExpiresAt)}
            </p>
          ) : null}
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
                <input
                  name="password"
                  type="password"
                  minLength={8}
                  required
                  className="mt-1 h-10 w-full rounded-xl border border-[#d1cdc7] bg-white px-3 text-sm outline-none focus:border-[#141413]"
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
              action={deleteUserAction}
              className="mt-6 space-y-3 border-t border-[#d1cdc7] pt-5"
            >
              <input type="hidden" name="userId" value={user.id} />
              <h3 className="text-sm font-medium text-[#8a1f11]">
                Delete user
              </h3>
              <p className="text-xs text-[#696969]">
                Soft-deletes owned projects and permanently removes this
                account. Type{" "}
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
            <h2 className="text-sm font-medium">Projects</h2>
          </div>
          <DataTable headers={["Project", "Role", "Status"]}>
            {user.userToProjects.map((m) => (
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
                    {m.project.githubUrl}
                  </p>
                </td>
                <td className="px-4 py-3">{m.role}</td>
                <td className="px-4 py-3">
                  {m.project.deletedAt ? (
                    <Badge tone="bad">Deleted</Badge>
                  ) : (
                    <Badge tone="good">Active</Badge>
                  )}
                </td>
              </tr>
            ))}
          </DataTable>
        </Panel>

        <Panel>
          <div className="flex items-center justify-between border-b border-[#d1cdc7] px-4 py-3">
            <h2 className="text-sm font-medium">
              Recent transactions ({user._count.creditTransactions})
            </h2>
            <Link
              href={`/users/${user.id}/transactions`}
              className="text-xs font-medium text-[#cf4500] hover:underline"
            >
              View all
            </Link>
          </div>
          <DataTable headers={["When", "Reason", "Amount", "Balance"]}>
            {user.creditTransactions.map((tx) => (
              <tr
                key={tx.id}
                className="border-b border-[#d1cdc7] last:border-0"
              >
                <td className="px-4 py-3 text-[#696969]">
                  {formatDate(tx.createdAt)}
                </td>
                <td className="px-4 py-3">{tx.reason}</td>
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
            ))}
          </DataTable>
        </Panel>
      </div>
    </>
  );
}
