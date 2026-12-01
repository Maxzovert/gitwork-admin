"use client";

import { Plus, X } from "lucide-react";
import { useEffect, useState } from "react";

import { PasswordInput } from "@/components/password-input";
import { createUserAction } from "@/lib/actions";

export function AddUserButton() {
  const [open, setOpen] = useState(false);

  useEffect(() => {
    if (!open) return;
    function onKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") setOpen(false);
    }
    document.addEventListener("keydown", onKeyDown);
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.removeEventListener("keydown", onKeyDown);
      document.body.style.overflow = prev;
    };
  }, [open]);

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        className="inline-flex h-10 items-center gap-1.5 rounded-xl bg-[#141413] px-4 text-sm font-medium text-[#f3f0ee] transition hover:bg-[#2a2928]"
      >
        <Plus className="size-4" />
        Add user
      </button>

      {open ? (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
          <button
            type="button"
            aria-label="Close dialog"
            className="absolute inset-0 bg-[#141413]/40"
            onClick={() => setOpen(false)}
          />
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="add-user-title"
            className="relative z-10 w-full max-w-lg max-h-[90vh] overflow-y-auto rounded-2xl border border-[#d1cdc7] bg-[#fcfbfa] p-6 shadow-[0_20px_50px_-28px_rgba(20,20,19,0.35)]"
          >
            <div className="flex items-start justify-between gap-4">
              <div>
                <h2
                  id="add-user-title"
                  className="font-display text-xl tracking-[-0.02em] text-[#141413]"
                >
                  Add user
                </h2>
                <p className="mt-1 text-sm text-[#696969]">
                  Demo accounts get a password and can sign in on the main
                  Gitwork app.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setOpen(false)}
                className="rounded-lg p-1.5 text-[#696969] transition hover:bg-[#f3f0ee] hover:text-[#141413]"
                aria-label="Close"
              >
                <X className="size-4" />
              </button>
            </div>

            <form action={createUserAction} className="mt-5 grid gap-3 sm:grid-cols-2">
              <label className="block text-sm sm:col-span-2">
                <span className="text-[#696969]">Email</span>
                <input
                  name="email"
                  type="email"
                  required
                  autoFocus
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
              <label className="block text-sm sm:col-span-2">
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
                <span className="text-[#696969]">
                  Password (required for DEMO)
                </span>
                <PasswordInput
                  minLength={8}
                  autoComplete="new-password"
                  placeholder="At least 8 characters"
                  className="mt-1 h-10 w-full rounded-xl border border-[#d1cdc7] bg-white px-3 pr-11 text-sm outline-none focus:border-[#141413]"
                />
              </label>
              <div className="flex justify-end gap-2 sm:col-span-2 pt-1">
                <button
                  type="button"
                  onClick={() => setOpen(false)}
                  className="h-10 rounded-xl border border-[#d1cdc7] bg-white px-4 text-sm font-medium transition hover:bg-[#faf8f6]"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="h-10 rounded-xl bg-[#141413] px-4 text-sm font-medium text-[#f3f0ee] transition hover:bg-[#2a2928]"
                >
                  Create user
                </button>
              </div>
            </form>
          </div>
        </div>
      ) : null}
    </>
  );
}
