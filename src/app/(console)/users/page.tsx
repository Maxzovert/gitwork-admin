import Link from "next/link";

import {
  Badge,
  DataTable,
  PageHeader,
  Panel,
  SearchForm,
} from "@/components/ui";
import { createUserAction } from "@/lib/actions";
import { db } from "@/lib/db";
import { formatDate, formatNumber } from "@/lib/utils";

function banBadge(status: string) {
  if (status === "BLOCKED") return <Badge tone="warn">Blocked</Badge>;
  if (status === "TEMP_BANNED") return <Badge tone="warn">Temp ban</Badge>;
  if (status === "PERMANENT") return <Badge tone="bad">Permanent</Badge>;
  return <Badge tone="good">Active</Badge>;
}

export default async function UsersPage({
  searchParams,
}: {
  searchParams: Promise<{ q?: string; type?: string; ban?: string }>;
}) {
  const { q, type, ban } = await searchParams;
  const query = q?.trim();

  const users = await db.user.findMany({
    where: {
      AND: [
        query
          ? {
              OR: [
                { emailAdress: { contains: query, mode: "insensitive" } },
                { firstName: { contains: query, mode: "insensitive" } },
                { lastName: { contains: query, mode: "insensitive" } },
              ],
            }
          : {},
        type === "DEMO" || type === "REAL" ? { accountType: type } : {},
        ban === "NONE" ||
        ban === "BLOCKED" ||
        ban === "TEMP_BANNED" ||
        ban === "PERMANENT"
          ? { banStatus: ban }
          : {},
      ],
    },
    orderBy: { createdAt: "desc" },
    take: 100,
    select: {
      id: true,
      emailAdress: true,
      firstName: true,
      lastName: true,
      plan: true,
      credits: true,
      platformRole: true,
      accountType: true,
      banStatus: true,
      createdAt: true,
      _count: { select: { userToProjects: true } },
    },
  });

  return (
    <>
      <PageHeader
        title="Users"
        description="Create demo/real accounts, search, and open full user management."
        actions={<SearchForm placeholder="Search email or name" defaultValue={q} />}
      />

      <div className="mb-4 flex flex-wrap gap-2 text-xs">
        <Link
          href="/users"
          className="rounded-xl border border-[#d1cdc7] bg-white px-3 py-1.5 font-medium hover:bg-[#faf8f6]"
        >
          All
        </Link>
        <Link
          href="/users?type=DEMO"
          className="rounded-xl border border-[#d1cdc7] bg-white px-3 py-1.5 font-medium hover:bg-[#faf8f6]"
        >
          Demo
        </Link>
        <Link
          href="/users?type=REAL"
          className="rounded-xl border border-[#d1cdc7] bg-white px-3 py-1.5 font-medium hover:bg-[#faf8f6]"
        >
          Real
        </Link>
        <Link
          href="/users?ban=BLOCKED"
          className="rounded-xl border border-[#d1cdc7] bg-white px-3 py-1.5 font-medium hover:bg-[#faf8f6]"
        >
          Blocked
        </Link>
        <Link
          href="/users?ban=PERMANENT"
          className="rounded-xl border border-[#d1cdc7] bg-white px-3 py-1.5 font-medium hover:bg-[#faf8f6]"
        >
          Permanent
        </Link>
      </div>

      <Panel className="mb-6 p-5">
        <h2 className="font-display text-lg tracking-[-0.02em]">Add user</h2>
        <p className="mt-1 text-sm text-[#696969]">
          Demo accounts get a password and can sign in on the main Gitwork app.
        </p>
        <form
          action={createUserAction}
          className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-3"
        >
          <label className="block text-sm">
            <span className="text-[#696969]">Email</span>
            <input
              name="email"
              type="email"
              required
              className="mt-1 h-10 w-full rounded-xl border border-[#d1cdc7] bg-white px-3 text-sm outline-none focus:border-[#141413]"
            />
          </label>
          <label className="block text-sm">
            <span className="text-[#696969]">First name</span>
            <input
              name="firstName"
              className="mt-1 h-10 w-full rounded-xl border border-[#d1cdc7] bg-white px-3 text-sm outline-none focus:border-[#141413]"
            />
          </label>
          <label className="block text-sm">
            <span className="text-[#696969]">Last name</span>
            <input
              name="lastName"
              className="mt-1 h-10 w-full rounded-xl border border-[#d1cdc7] bg-white px-3 text-sm outline-none focus:border-[#141413]"
            />
          </label>
          <label className="block text-sm">
            <span className="text-[#696969]">Account type</span>
            <select
              name="accountType"
              defaultValue="DEMO"
              className="mt-1 h-10 w-full rounded-xl border border-[#d1cdc7] bg-white px-3 text-sm outline-none focus:border-[#141413]"
            >
              <option value="DEMO">DEMO</option>
              <option value="REAL">REAL</option>
            </select>
          </label>
          <label className="block text-sm">
            <span className="text-[#696969]">Plan</span>
            <select
              name="plan"
              defaultValue="FREE"
              className="mt-1 h-10 w-full rounded-xl border border-[#d1cdc7] bg-white px-3 text-sm outline-none focus:border-[#141413]"
            >
              <option value="FREE">FREE</option>
              <option value="BASIC">BASIC (Pro)</option>
              <option value="PRO">PRO (Plus)</option>
            </select>
          </label>
          <label className="block text-sm">
            <span className="text-[#696969]">Initial credits</span>
            <input
              name="credits"
              type="number"
              min={0}
              defaultValue={10000}
              className="mt-1 h-10 w-full rounded-xl border border-[#d1cdc7] bg-white px-3 text-sm outline-none focus:border-[#141413]"
            />
          </label>
          <label className="block text-sm sm:col-span-2">
            <span className="text-[#696969]">Password (required for DEMO)</span>
            <input
              name="password"
              type="password"
              minLength={8}
              placeholder="At least 8 characters"
              className="mt-1 h-10 w-full rounded-xl border border-[#d1cdc7] bg-white px-3 text-sm outline-none focus:border-[#141413]"
            />
          </label>
          <div className="flex items-end">
            <button
              type="submit"
              className="h-10 w-full rounded-xl bg-[#141413] px-4 text-sm font-medium text-[#f3f0ee] transition hover:bg-[#2a2928]"
            >
              Create user
            </button>
          </div>
        </form>
      </Panel>

      <Panel>
        <DataTable
          headers={[
            "User",
            "Type",
            "Plan",
            "Credits",
            "Projects",
            "Status",
            "Joined",
          ]}
        >
          {users.map((user) => (
            <tr
              key={user.id}
              className="border-b border-[#d1cdc7] last:border-0"
            >
              <td className="px-4 py-3">
                <Link
                  href={`/users/${user.id}`}
                  className="font-medium hover:underline"
                >
                  {user.emailAdress}
                </Link>
                <p className="text-xs text-[#696969]">
                  {[user.firstName, user.lastName].filter(Boolean).join(" ") ||
                    "—"}
                  {user.platformRole === "ADMIN" ? " · Admin" : ""}
                </p>
              </td>
              <td className="px-4 py-3">
                {user.accountType === "DEMO" ? (
                  <Badge tone="accent">Demo</Badge>
                ) : (
                  <Badge>Real</Badge>
                )}
              </td>
              <td className="px-4 py-3">
                <Badge tone="accent">{user.plan}</Badge>
              </td>
              <td className="px-4 py-3 tabular-nums">
                {formatNumber(user.credits)}
              </td>
              <td className="px-4 py-3 tabular-nums">
                {user._count.userToProjects}
              </td>
              <td className="px-4 py-3">{banBadge(user.banStatus)}</td>
              <td className="px-4 py-3 text-[#696969]">
                {formatDate(user.createdAt)}
              </td>
            </tr>
          ))}
        </DataTable>
      </Panel>
    </>
  );
}
