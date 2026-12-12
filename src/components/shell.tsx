"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  BarChart3,
  CreditCard,
  Gift,
  LayoutDashboard,
  LogOut,
  Tag,
  Users,
} from "lucide-react";

import { GitworkLogo } from "@/components/gitwork-logo";
import { logoutAction } from "@/lib/actions";
import { cn } from "@/lib/utils";

const NAV = [
  { href: "/", label: "Overview", icon: LayoutDashboard },
  { href: "/users", label: "Users", icon: Users },
  { href: "/transactions", label: "Transactions", icon: CreditCard },
  { href: "/offers", label: "Offers", icon: Tag },
  { href: "/promo", label: "Promo", icon: Gift },
  { href: "/usage", label: "API usage", icon: BarChart3 },
] as const;

export function AdminShell({
  children,
  email,
}: {
  children: React.ReactNode;
  email: string;
}) {
  const pathname = usePathname();

  return (
    <div className="flex min-h-svh w-full bg-[#f3f0ee] text-[#141413]">
      <aside className="flex w-60 shrink-0 flex-col border-r border-[#d1cdc7] bg-[#f3f0ee]">
        <div className="px-4 pt-5 pb-4">
          <Link href="/" className="flex items-center">
            <GitworkLogo size={28} withWordmark />
          </Link>
          <p className="mt-3 inline-flex items-center gap-2 px-1 text-[11px] font-bold tracking-[0.08em] text-[#696969] uppercase">
            <span className="size-1.5 rounded-full bg-[#cf4500]" />
            Admin
          </p>
        </div>

        <nav className="flex flex-1 flex-col gap-1 px-3 pb-4">
          {NAV.map(({ href, label, icon: Icon }) => {
            const active =
              href === "/" ? pathname === "/" : pathname.startsWith(href);
            return (
              <Link
                key={href}
                href={href}
                className={cn(
                  "flex h-10 items-center gap-2.5 rounded-xl px-3 text-sm font-medium tracking-[-0.02em] transition-colors",
                  active
                    ? "bg-[#141413] text-[#f3f0ee]"
                    : "text-[#141413] hover:bg-white",
                )}
              >
                <Icon className="size-4 shrink-0" />
                {label}
              </Link>
            );
          })}
        </nav>

        <div className="space-y-2 border-t border-[#d1cdc7] p-3">
          <div className="rounded-xl border border-[#d1cdc7] bg-white p-2.5">
            <p className="text-[10px] font-semibold tracking-[0.08em] text-[#696969] uppercase">
              Signed in
            </p>
            <p className="mt-0.5 truncate text-sm tracking-[-0.02em] text-[#141413]">
              {email}
            </p>
          </div>
          <form action={logoutAction}>
            <button
              type="submit"
              className="inline-flex h-9 w-full items-center justify-center gap-1.5 rounded-xl border border-[#d1cdc7] bg-white text-sm font-medium text-[#141413] transition hover:bg-[#faf8f6]"
            >
              <LogOut className="size-3.5" />
              Sign out
            </button>
          </form>
        </div>
      </aside>

      <div className="flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-20 flex min-h-14 shrink-0 items-center gap-3 border-b border-[#d1cdc7] bg-[#f3f0ee] px-4 py-2 sm:px-6">
          <span className="size-1.5 shrink-0 rounded-full bg-[#cf4500]" />
          <div className="min-w-0">
            <p className="text-[10px] font-semibold tracking-[0.08em] text-[#696969] uppercase">
              Platform
            </p>
            <p className="font-display truncate text-sm tracking-[-0.02em] text-[#141413]">
              Operations console
            </p>
          </div>
        </header>
        <main className="relative flex-1 overflow-y-auto">
          <div className="relative mx-auto w-full max-w-6xl px-4 py-6 sm:px-6 sm:py-8 lg:px-8">
            {children}
          </div>
        </main>
      </div>
    </div>
  );
}
