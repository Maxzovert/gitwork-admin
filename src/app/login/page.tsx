import Link from "next/link";
import { redirect } from "next/navigation";

import { GitworkLogo } from "@/components/gitwork-logo";
import { loginAction } from "@/lib/actions";
import { readAdminSession } from "@/lib/auth";

export default async function LoginPage({
  searchParams,
}: {
  searchParams: Promise<{ error?: string }>;
}) {
  const session = await readAdminSession();
  if (session) redirect("/");

  const params = await searchParams;
  const error = params.error;

  return (
    <div className="relative flex min-h-screen flex-col items-center justify-center overflow-hidden bg-[#f3f0ee] px-4 py-12">
      <div
        aria-hidden
        className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_at_top,_rgba(207,69,0,0.08),_transparent_55%),radial-gradient(ellipse_at_bottom,_rgba(20,20,19,0.04),_transparent_50%)]"
      />

      <div className="relative z-10 mb-10 flex flex-col items-center gap-5 sm:mb-12 sm:gap-6">
        <Link href="/login" className="transition-transform hover:scale-[1.02]">
          <GitworkLogo size={64} withWordmark className="gap-3.5 sm:gap-4" />
        </Link>
        <p className="text-center text-base font-[450] tracking-[-0.01em] text-[#696969] sm:text-lg">
          Sign in to the admin console
        </p>
      </div>

      <div className="relative z-10 w-full max-w-md">
        <div className="flex flex-col gap-5 rounded-2xl border border-[#d1cdc7] bg-[#fcfbfa] p-6 shadow-[0_20px_50px_-28px_rgba(20,20,19,0.35)] sm:p-8">
          {error ? (
            <p className="rounded-lg bg-[#fdecea] px-3 py-2 text-sm text-[#8a1f11]">
              {error}
            </p>
          ) : null}

          <form action={loginAction} className="space-y-4">
            <label className="block text-sm">
              <span className="text-[#696969]">Email</span>
              <input
                name="email"
                type="email"
                required
                autoComplete="username"
                className="mt-1 h-11 w-full rounded-xl border border-[#d1cdc7] bg-white px-3 text-[#141413] outline-none focus:border-[#141413]"
              />
            </label>
            <label className="block text-sm">
              <span className="text-[#696969]">Admin password</span>
              <input
                name="password"
                type="password"
                required
                autoComplete="current-password"
                className="mt-1 h-11 w-full rounded-xl border border-[#d1cdc7] bg-white px-3 text-[#141413] outline-none focus:border-[#141413]"
              />
            </label>
            <button
              type="submit"
              className="h-11 w-full rounded-xl bg-[#141413] text-sm font-medium text-[#f3f0ee] transition hover:bg-[#2a2928]"
            >
              Sign in
            </button>
          </form>
        </div>
      </div>
    </div>
  );
}
