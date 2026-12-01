import Link from "next/link";

import { AddUserButton } from "@/components/add-user-modal";
import { DeleteUserButton } from "@/components/delete-user-button";
import {
  Badge,
  DataTable,
  PageHeader,
  Panel,
  SearchForm,
} from "@/components/ui";
import { db } from "@/lib/db";
import { userPath } from "@/lib/user-path";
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
  searchParams: Promise<{
    q?: string;
    type?: string;
    ban?: string;
    deleted?: string;
    error?: string;
  }>;
}) {
  const { q, type, ban, deleted, error } = await searchParams;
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
        description="Search accounts and open full user management."
        actions={
          <div className="flex flex-wrap items-center gap-2">
            <SearchForm placeholder="Search email or name" defaultValue={q} />
            <AddUserButton />
          </div>
        }
      />

      {deleted ? (
        <p className="mb-4 rounded-xl border border-[#cfe8d6] bg-[#e8f3ec] px-4 py-3 text-sm text-[#1f6b3a]">
          User deleted.
        </p>
      ) : null}
      {error ? (
        <p className="mb-4 rounded-xl border border-[#f3cfc9] bg-[#fdecea] px-4 py-3 text-sm text-[#8a1f11]">
          {error}
        </p>
      ) : null}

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
            "Actions",
          ]}
        >
          {users.map((user) => (
            <tr
              key={user.id}
              className="border-b border-[#d1cdc7] last:border-0"
            >
              <td className="px-4 py-3">
                <Link
                  href={userPath(user.id)}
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
              <td className="px-4 py-3">
                {user.platformRole === "ADMIN" ? (
                  <span className="text-xs text-[#696969]">—</span>
                ) : (
                  <DeleteUserButton
                    userId={user.id}
                    email={user.emailAdress}
                  />
                )}
              </td>
            </tr>
          ))}
        </DataTable>
      </Panel>
    </>
  );
}
