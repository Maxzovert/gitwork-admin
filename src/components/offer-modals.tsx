"use client";

import { Plus, Tag, X } from "lucide-react";
import { useEffect, useState } from "react";

import { createCouponAction, createOfferAction } from "@/lib/actions";

function useModalLock(open: boolean, onClose: () => void) {
  useEffect(() => {
    if (!open) return;
    function onKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") onClose();
    }
    document.addEventListener("keydown", onKeyDown);
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.removeEventListener("keydown", onKeyDown);
      document.body.style.overflow = prev;
    };
  }, [open, onClose]);
}

const fieldClass =
  "mt-1 h-10 w-full rounded-xl border border-[#d1cdc7] bg-white px-3 text-sm text-[#141413] outline-none focus:border-[#141413]";
const labelClass = "block text-sm";
const hintClass = "text-[#696969]";

export function AddOfferButton() {
  const [open, setOpen] = useState(false);
  useModalLock(open, () => setOpen(false));

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        className="inline-flex h-9 items-center gap-1.5 rounded-xl bg-[#141413] px-3 text-sm font-medium text-[#f3f0ee] transition hover:bg-[#2a2928]"
      >
        <Plus className="size-3.5" />
        Add offer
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
            aria-labelledby="add-offer-title"
            className="relative z-10 flex max-h-[90vh] w-full max-w-xl flex-col overflow-hidden rounded-2xl border border-[#d1cdc7] bg-[#fcfbfa] shadow-[0_20px_50px_-28px_rgba(20,20,19,0.35)]"
          >
            <div className="flex shrink-0 items-start justify-between gap-4 border-b border-[#d1cdc7] bg-[#f3f0ee] px-5 py-4">
              <div>
                <div className="mb-1 flex items-center gap-2">
                  <Tag className="size-4 text-[#cf4500]" />
                  <h2
                    id="add-offer-title"
                    className="font-display text-xl tracking-[-0.02em] text-[#141413]"
                  >
                    New offer
                  </h2>
                </div>
                <p className="text-sm text-[#696969]">
                  Shown automatically in Gitwork checkout when eligible.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setOpen(false)}
                className="rounded-lg p-1.5 text-[#696969] transition hover:bg-white hover:text-[#141413]"
                aria-label="Close"
              >
                <X className="size-4" />
              </button>
            </div>

            <form
              action={createOfferAction}
              className="grid gap-3 overflow-y-auto px-5 py-5"
            >
              <label className={labelClass}>
                <span className={hintClass}>Title</span>
                <input
                  name="title"
                  required
                  placeholder="Spring launch — 20% off Plus"
                  className={fieldClass}
                />
              </label>
              <label className={labelClass}>
                <span className={hintClass}>Description</span>
                <textarea
                  name="description"
                  rows={2}
                  placeholder="Shown in the payments dialog"
                  className="mt-1 w-full rounded-xl border border-[#d1cdc7] bg-white px-3 py-2 text-sm outline-none focus:border-[#141413]"
                />
              </label>
              <div className="grid gap-3 sm:grid-cols-2">
                <label className={labelClass}>
                  <span className={hintClass}>Badge label</span>
                  <input
                    name="badgeLabel"
                    placeholder="20% OFF"
                    className={fieldClass}
                  />
                </label>
                <label className={labelClass}>
                  <span className={hintClass}>Priority</span>
                  <input
                    name="priority"
                    type="number"
                    min={0}
                    defaultValue={10}
                    className={fieldClass}
                  />
                </label>
              </div>
              <div className="grid gap-3 sm:grid-cols-3">
                <label className={labelClass}>
                  <span className={hintClass}>Type</span>
                  <select
                    name="discountType"
                    defaultValue="PERCENT"
                    className={fieldClass}
                  >
                    <option value="PERCENT">Percent</option>
                    <option value="FIXED">Fixed amount</option>
                  </select>
                </label>
                <label className={labelClass}>
                  <span className={hintClass}>Value</span>
                  <input
                    name="discountValue"
                    type="number"
                    required
                    min={1}
                    placeholder="20 or 500 (= $5.00)"
                    className={fieldClass}
                  />
                </label>
                <label className={labelClass}>
                  <span className={hintClass}>Fixed currency</span>
                  <select
                    name="fixedCurrency"
                    defaultValue="usd"
                    className={fieldClass}
                  >
                    <option value="usd">USD</option>
                    <option value="inr">INR</option>
                    <option value="eur">EUR</option>
                    <option value="gbp">GBP</option>
                  </select>
                </label>
              </div>
              <div className="grid gap-3 sm:grid-cols-2">
                <label className={labelClass}>
                  <span className={hintClass}>Applies to</span>
                  <select name="scope" defaultValue="ALL" className={fieldClass}>
                    <option value="ALL">Plans + credit packs</option>
                    <option value="PLANS">Plans only</option>
                    <option value="CREDITS">Credit packs only</option>
                  </select>
                </label>
                <label className={labelClass}>
                  <span className={hintClass}>Product ids (optional)</span>
                  <input
                    name="productIds"
                    placeholder="plus_30d, topup_50k"
                    className={fieldClass}
                  />
                </label>
              </div>
              <label className={labelClass}>
                <span className={hintClass}>Limit to user email (optional)</span>
                <input
                  name="userEmail"
                  type="email"
                  placeholder="user@company.com"
                  className={fieldClass}
                />
              </label>
              <div className="grid gap-3 sm:grid-cols-2">
                <label className={labelClass}>
                  <span className={hintClass}>Starts</span>
                  <input
                    name="startsAt"
                    type="datetime-local"
                    className={fieldClass}
                  />
                </label>
                <label className={labelClass}>
                  <span className={hintClass}>Ends</span>
                  <input
                    name="endsAt"
                    type="datetime-local"
                    className={fieldClass}
                  />
                </label>
              </div>
              <label className="flex items-center gap-2 text-sm text-[#141413]">
                <input
                  name="active"
                  type="checkbox"
                  defaultChecked
                  className="size-4 rounded border-[#d1cdc7]"
                />
                Active (show in Gitwork payments)
              </label>
              <div className="sticky bottom-0 -mx-5 mt-1 flex justify-end gap-2 border-t border-[#d1cdc7] bg-[#fcfbfa] px-5 pt-4">
                <button
                  type="button"
                  onClick={() => setOpen(false)}
                  className="h-10 rounded-xl border border-[#d1cdc7] bg-white px-4 text-sm font-medium text-[#141413]"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="h-10 rounded-xl bg-[#141413] px-4 text-sm font-medium text-[#f3f0ee] transition hover:bg-[#2a2928]"
                >
                  Create offer
                </button>
              </div>
            </form>
          </div>
        </div>
      ) : null}
    </>
  );
}

export function AddCouponButton() {
  const [open, setOpen] = useState(false);
  useModalLock(open, () => setOpen(false));

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        className="inline-flex h-9 items-center gap-1.5 rounded-xl bg-[#141413] px-3 text-sm font-medium text-[#f3f0ee] transition hover:bg-[#2a2928]"
      >
        <Plus className="size-3.5" />
        Add coupon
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
            aria-labelledby="add-coupon-title"
            className="relative z-10 flex max-h-[90vh] w-full max-w-xl flex-col overflow-hidden rounded-2xl border border-[#d1cdc7] bg-[#fcfbfa] shadow-[0_20px_50px_-28px_rgba(20,20,19,0.35)]"
          >
            <div className="flex shrink-0 items-start justify-between gap-4 border-b border-[#d1cdc7] bg-[#f3f0ee] px-5 py-4">
              <div>
                <div className="mb-1 flex items-center gap-2">
                  <Tag className="size-4 text-[#cf4500]" />
                  <h2
                    id="add-coupon-title"
                    className="font-display text-xl tracking-[-0.02em] text-[#141413]"
                  >
                    New coupon
                  </h2>
                </div>
                <p className="text-sm text-[#696969]">
                  Redeemable code for Gitwork checkout.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setOpen(false)}
                className="rounded-lg p-1.5 text-[#696969] transition hover:bg-white hover:text-[#141413]"
                aria-label="Close"
              >
                <X className="size-4" />
              </button>
            </div>

            <form
              action={createCouponAction}
              className="grid gap-3 overflow-y-auto px-5 py-5"
            >
              <label className={labelClass}>
                <span className={hintClass}>Code</span>
                <input
                  name="code"
                  required
                  placeholder="LAUNCH20"
                  className={`${fieldClass} uppercase`}
                />
              </label>
              <label className={labelClass}>
                <span className={hintClass}>Description</span>
                <input
                  name="description"
                  placeholder="Internal note / checkout hint"
                  className={fieldClass}
                />
              </label>
              <div className="grid gap-3 sm:grid-cols-3">
                <label className={labelClass}>
                  <span className={hintClass}>Type</span>
                  <select
                    name="discountType"
                    defaultValue="PERCENT"
                    className={fieldClass}
                  >
                    <option value="PERCENT">Percent</option>
                    <option value="FIXED">Fixed amount</option>
                  </select>
                </label>
                <label className={labelClass}>
                  <span className={hintClass}>Value</span>
                  <input
                    name="discountValue"
                    type="number"
                    required
                    min={1}
                    className={fieldClass}
                  />
                </label>
                <label className={labelClass}>
                  <span className={hintClass}>Fixed currency</span>
                  <select
                    name="fixedCurrency"
                    defaultValue="usd"
                    className={fieldClass}
                  >
                    <option value="usd">USD</option>
                    <option value="inr">INR</option>
                    <option value="eur">EUR</option>
                    <option value="gbp">GBP</option>
                  </select>
                </label>
              </div>
              <div className="grid gap-3 sm:grid-cols-2">
                <label className={labelClass}>
                  <span className={hintClass}>Applies to</span>
                  <select name="scope" defaultValue="ALL" className={fieldClass}>
                    <option value="ALL">Plans + credit packs</option>
                    <option value="PLANS">Plans only</option>
                    <option value="CREDITS">Credit packs only</option>
                  </select>
                </label>
                <label className={labelClass}>
                  <span className={hintClass}>Product ids (optional)</span>
                  <input
                    name="productIds"
                    placeholder="pro_30d, topup_10k"
                    className={fieldClass}
                  />
                </label>
              </div>
              <div className="grid gap-3 sm:grid-cols-2">
                <label className={labelClass}>
                  <span className={hintClass}>Max redemptions (global)</span>
                  <input
                    name="maxRedemptions"
                    type="number"
                    min={1}
                    placeholder="Unlimited"
                    className={fieldClass}
                  />
                </label>
                <label className={labelClass}>
                  <span className={hintClass}>Max per user</span>
                  <input
                    name="maxPerUser"
                    type="number"
                    min={1}
                    defaultValue={1}
                    className={fieldClass}
                  />
                </label>
              </div>
              <div className="grid gap-3 sm:grid-cols-2">
                <label className={labelClass}>
                  <span className={hintClass}>Starts</span>
                  <input
                    name="startsAt"
                    type="datetime-local"
                    className={fieldClass}
                  />
                </label>
                <label className={labelClass}>
                  <span className={hintClass}>Ends</span>
                  <input
                    name="endsAt"
                    type="datetime-local"
                    className={fieldClass}
                  />
                </label>
              </div>
              <label className="flex items-center gap-2 text-sm text-[#141413]">
                <input
                  name="active"
                  type="checkbox"
                  defaultChecked
                  className="size-4 rounded border-[#d1cdc7]"
                />
                Active
              </label>
              <div className="sticky bottom-0 -mx-5 mt-1 flex justify-end gap-2 border-t border-[#d1cdc7] bg-[#fcfbfa] px-5 pt-4">
                <button
                  type="button"
                  onClick={() => setOpen(false)}
                  className="h-10 rounded-xl border border-[#d1cdc7] bg-white px-4 text-sm font-medium text-[#141413]"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="h-10 rounded-xl bg-[#141413] px-4 text-sm font-medium text-[#f3f0ee] transition hover:bg-[#2a2928]"
                >
                  Create coupon
                </button>
              </div>
            </form>
          </div>
        </div>
      ) : null}
    </>
  );
}
