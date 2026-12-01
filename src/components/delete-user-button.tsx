"use client";

import { useState } from "react";
import { Trash2 } from "lucide-react";

import { deleteUserAction } from "@/lib/actions";

type DeleteUserButtonProps = {
  userId: string;
  email: string;
};

export function DeleteUserButton({ userId, email }: DeleteUserButtonProps) {
  const [open, setOpen] = useState(false);
  const [confirmEmail, setConfirmEmail] = useState("");

  return (
    <>
      <button
        type="button"
        onClick={() => {
          setConfirmEmail("");
          setOpen(true);
        }}
        className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-[#d1cdc7] bg-white px-2.5 text-xs font-medium text-[#8a1f11] transition hover:bg-[#fdecea]"
      >
        <Trash2 className="size-3.5" />
        Delete
      </button>

      {open ? (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
          <button
            type="button"
            aria-label="Close"
            className="absolute inset-0 bg-[#141413]/40"
            onClick={() => setOpen(false)}
          />
          <div className="relative z-10 w-full max-w-md rounded-2xl border border-[#d1cdc7] bg-[#fcfbfa] p-5 shadow-[0_20px_50px_-28px_rgba(20,20,19,0.45)]">
            <h3 className="text-base font-medium text-[#141413]">
              Delete user permanently?
            </h3>
            <p className="mt-2 text-sm text-[#696969]">
              This removes the account and related data (projects they own,
              embeddings, questions, credits). Type{" "}
              <span className="font-medium text-[#141413]">{email}</span> to
              confirm.
            </p>
            <form action={deleteUserAction} className="mt-4 space-y-3">
              <input type="hidden" name="userId" value={userId} />
              <input type="hidden" name="returnTo" value="list" />
              <input
                name="confirmEmail"
                value={confirmEmail}
                onChange={(e) => setConfirmEmail(e.target.value)}
                required
                placeholder={email}
                className="h-10 w-full rounded-xl border border-[#d1cdc7] bg-white px-3 text-sm outline-none focus:border-[#141413]"
              />
              <div className="flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setOpen(false)}
                  className="h-10 rounded-xl border border-[#d1cdc7] bg-white px-4 text-sm font-medium transition hover:bg-[#faf8f6]"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={
                    confirmEmail.trim().toLowerCase() !== email.toLowerCase()
                  }
                  className="h-10 rounded-xl bg-[#8a1f11] px-4 text-sm font-medium text-white transition hover:bg-[#6f180d] disabled:opacity-50"
                >
                  Delete permanently
                </button>
              </div>
            </form>
          </div>
        </div>
      ) : null}
    </>
  );
}
