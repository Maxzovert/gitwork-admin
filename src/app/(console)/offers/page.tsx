import { Tag } from "lucide-react";

import {
  createCouponAction,
  createOfferAction,
  deleteCouponAction,
  deleteOfferAction,
  toggleCouponAction,
  toggleOfferAction,
} from "@/lib/actions";
import { db } from "@/lib/db";
import { formatDate, formatNumber } from "@/lib/utils";
import { Badge, DataTable, PageHeader, Panel } from "@/components/ui";

function discountLabel(item: {
  discountType: string;
  discountValue: number;
  fixedCurrency: string | null;
}) {
  if (item.discountType === "PERCENT") return `${item.discountValue}% off`;
  const cur = (item.fixedCurrency ?? "usd").toUpperCase();
  return `${(item.discountValue / 100).toFixed(2)} ${cur} off`;
}

export default async function OffersPage({
  searchParams,
}: {
  searchParams: Promise<{ created?: string }>;
}) {
  const { created } = await searchParams;
  const [offers, coupons] = await Promise.all([
    db.offer.findMany({
      orderBy: [{ active: "desc" }, { priority: "desc" }, { createdAt: "desc" }],
      include: {
        user: { select: { emailAdress: true } },
        _count: { select: { paymentOrders: true } },
      },
      take: 100,
    }),
    db.coupon.findMany({
      orderBy: [{ active: "desc" }, { createdAt: "desc" }],
      take: 100,
    }),
  ]);

  return (
    <>
      <PageHeader
        title="Offers & coupons"
        description="Create payment promos that appear in Gitwork checkout, plus redeemable coupon codes."
      />

      {created === "offer" ? (
        <p className="mb-4 rounded-xl border border-[#cfe8d6] bg-[#e8f3ec] px-4 py-3 text-sm text-[#1f6b3a]">
          Offer created. Active offers show in Gitwork Plans & credits.
        </p>
      ) : null}
      {created === "coupon" ? (
        <p className="mb-4 rounded-xl border border-[#cfe8d6] bg-[#e8f3ec] px-4 py-3 text-sm text-[#1f6b3a]">
          Coupon created. Users can enter the code at checkout.
        </p>
      ) : null}

      <div className="grid gap-6 xl:grid-cols-2">
        <Panel className="p-5">
          <div className="mb-4 flex items-center gap-2">
            <Tag className="size-4 text-[#cf4500]" />
            <h2 className="font-display text-lg tracking-[-0.02em]">
              New offer
            </h2>
          </div>
          <form action={createOfferAction} className="grid gap-3">
            <label className="block text-sm">
              <span className="text-[#696969]">Title</span>
              <input
                name="title"
                required
                placeholder="Spring launch — 20% off Plus"
                className="mt-1 h-10 w-full rounded-xl border border-[#d1cdc7] bg-white px-3"
              />
            </label>
            <label className="block text-sm">
              <span className="text-[#696969]">Description</span>
              <textarea
                name="description"
                rows={2}
                placeholder="Shown in the payments dialog"
                className="mt-1 w-full rounded-xl border border-[#d1cdc7] bg-white px-3 py-2"
              />
            </label>
            <div className="grid gap-3 sm:grid-cols-2">
              <label className="block text-sm">
                <span className="text-[#696969]">Badge label</span>
                <input
                  name="badgeLabel"
                  placeholder="20% OFF"
                  className="mt-1 h-10 w-full rounded-xl border border-[#d1cdc7] bg-white px-3"
                />
              </label>
              <label className="block text-sm">
                <span className="text-[#696969]">Priority</span>
                <input
                  name="priority"
                  type="number"
                  min={0}
                  defaultValue={10}
                  className="mt-1 h-10 w-full rounded-xl border border-[#d1cdc7] bg-white px-3"
                />
              </label>
            </div>
            <div className="grid gap-3 sm:grid-cols-3">
              <label className="block text-sm">
                <span className="text-[#696969]">Type</span>
                <select
                  name="discountType"
                  defaultValue="PERCENT"
                  className="mt-1 h-10 w-full rounded-xl border border-[#d1cdc7] bg-white px-3"
                >
                  <option value="PERCENT">Percent</option>
                  <option value="FIXED">Fixed amount</option>
                </select>
              </label>
              <label className="block text-sm">
                <span className="text-[#696969]">Value</span>
                <input
                  name="discountValue"
                  type="number"
                  required
                  min={1}
                  placeholder="20 or 500 (= $5.00)"
                  className="mt-1 h-10 w-full rounded-xl border border-[#d1cdc7] bg-white px-3"
                />
              </label>
              <label className="block text-sm">
                <span className="text-[#696969]">Fixed currency</span>
                <select
                  name="fixedCurrency"
                  defaultValue="usd"
                  className="mt-1 h-10 w-full rounded-xl border border-[#d1cdc7] bg-white px-3"
                >
                  <option value="usd">USD</option>
                  <option value="inr">INR</option>
                  <option value="eur">EUR</option>
                  <option value="gbp">GBP</option>
                </select>
              </label>
            </div>
            <div className="grid gap-3 sm:grid-cols-2">
              <label className="block text-sm">
                <span className="text-[#696969]">Applies to</span>
                <select
                  name="scope"
                  defaultValue="ALL"
                  className="mt-1 h-10 w-full rounded-xl border border-[#d1cdc7] bg-white px-3"
                >
                  <option value="ALL">Plans + credit packs</option>
                  <option value="PLANS">Plans only</option>
                  <option value="CREDITS">Credit packs only</option>
                </select>
              </label>
              <label className="block text-sm">
                <span className="text-[#696969]">Product ids (optional)</span>
                <input
                  name="productIds"
                  placeholder="plus_30d, topup_50k"
                  className="mt-1 h-10 w-full rounded-xl border border-[#d1cdc7] bg-white px-3"
                />
              </label>
            </div>
            <label className="block text-sm">
              <span className="text-[#696969]">
                Limit to user email (optional)
              </span>
              <input
                name="userEmail"
                type="email"
                placeholder="user@company.com"
                className="mt-1 h-10 w-full rounded-xl border border-[#d1cdc7] bg-white px-3"
              />
            </label>
            <div className="grid gap-3 sm:grid-cols-2">
              <label className="block text-sm">
                <span className="text-[#696969]">Starts</span>
                <input
                  name="startsAt"
                  type="datetime-local"
                  className="mt-1 h-10 w-full rounded-xl border border-[#d1cdc7] bg-white px-3"
                />
              </label>
              <label className="block text-sm">
                <span className="text-[#696969]">Ends</span>
                <input
                  name="endsAt"
                  type="datetime-local"
                  className="mt-1 h-10 w-full rounded-xl border border-[#d1cdc7] bg-white px-3"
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
            <button
              type="submit"
              className="h-10 rounded-xl bg-[#141413] px-4 text-sm font-medium text-[#f3f0ee] transition hover:bg-[#2a2928]"
            >
              Create offer
            </button>
          </form>
        </Panel>

        <Panel className="p-5">
          <div className="mb-4 flex items-center gap-2">
            <Tag className="size-4 text-[#cf4500]" />
            <h2 className="font-display text-lg tracking-[-0.02em]">
              New coupon
            </h2>
          </div>
          <form action={createCouponAction} className="grid gap-3">
            <label className="block text-sm">
              <span className="text-[#696969]">Code</span>
              <input
                name="code"
                required
                placeholder="LAUNCH20"
                className="mt-1 h-10 w-full rounded-xl border border-[#d1cdc7] bg-white px-3 uppercase"
              />
            </label>
            <label className="block text-sm">
              <span className="text-[#696969]">Description</span>
              <input
                name="description"
                placeholder="Internal note / checkout hint"
                className="mt-1 h-10 w-full rounded-xl border border-[#d1cdc7] bg-white px-3"
              />
            </label>
            <div className="grid gap-3 sm:grid-cols-3">
              <label className="block text-sm">
                <span className="text-[#696969]">Type</span>
                <select
                  name="discountType"
                  defaultValue="PERCENT"
                  className="mt-1 h-10 w-full rounded-xl border border-[#d1cdc7] bg-white px-3"
                >
                  <option value="PERCENT">Percent</option>
                  <option value="FIXED">Fixed amount</option>
                </select>
              </label>
              <label className="block text-sm">
                <span className="text-[#696969]">Value</span>
                <input
                  name="discountValue"
                  type="number"
                  required
                  min={1}
                  className="mt-1 h-10 w-full rounded-xl border border-[#d1cdc7] bg-white px-3"
                />
              </label>
              <label className="block text-sm">
                <span className="text-[#696969]">Fixed currency</span>
                <select
                  name="fixedCurrency"
                  defaultValue="usd"
                  className="mt-1 h-10 w-full rounded-xl border border-[#d1cdc7] bg-white px-3"
                >
                  <option value="usd">USD</option>
                  <option value="inr">INR</option>
                  <option value="eur">EUR</option>
                  <option value="gbp">GBP</option>
                </select>
              </label>
            </div>
            <div className="grid gap-3 sm:grid-cols-2">
              <label className="block text-sm">
                <span className="text-[#696969]">Applies to</span>
                <select
                  name="scope"
                  defaultValue="ALL"
                  className="mt-1 h-10 w-full rounded-xl border border-[#d1cdc7] bg-white px-3"
                >
                  <option value="ALL">Plans + credit packs</option>
                  <option value="PLANS">Plans only</option>
                  <option value="CREDITS">Credit packs only</option>
                </select>
              </label>
              <label className="block text-sm">
                <span className="text-[#696969]">Product ids (optional)</span>
                <input
                  name="productIds"
                  placeholder="pro_30d, topup_10k"
                  className="mt-1 h-10 w-full rounded-xl border border-[#d1cdc7] bg-white px-3"
                />
              </label>
            </div>
            <div className="grid gap-3 sm:grid-cols-2">
              <label className="block text-sm">
                <span className="text-[#696969]">Max redemptions (global)</span>
                <input
                  name="maxRedemptions"
                  type="number"
                  min={1}
                  placeholder="Unlimited"
                  className="mt-1 h-10 w-full rounded-xl border border-[#d1cdc7] bg-white px-3"
                />
              </label>
              <label className="block text-sm">
                <span className="text-[#696969]">Max per user</span>
                <input
                  name="maxPerUser"
                  type="number"
                  min={1}
                  defaultValue={1}
                  className="mt-1 h-10 w-full rounded-xl border border-[#d1cdc7] bg-white px-3"
                />
              </label>
            </div>
            <div className="grid gap-3 sm:grid-cols-2">
              <label className="block text-sm">
                <span className="text-[#696969]">Starts</span>
                <input
                  name="startsAt"
                  type="datetime-local"
                  className="mt-1 h-10 w-full rounded-xl border border-[#d1cdc7] bg-white px-3"
                />
              </label>
              <label className="block text-sm">
                <span className="text-[#696969]">Ends</span>
                <input
                  name="endsAt"
                  type="datetime-local"
                  className="mt-1 h-10 w-full rounded-xl border border-[#d1cdc7] bg-white px-3"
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
            <button
              type="submit"
              className="h-10 rounded-xl bg-[#141413] px-4 text-sm font-medium text-[#f3f0ee] transition hover:bg-[#2a2928]"
            >
              Create coupon
            </button>
          </form>
        </Panel>
      </div>

      <div className="mt-8 space-y-6">
        <Panel>
          <div className="border-b border-[#d1cdc7] px-5 py-4">
            <h2 className="font-display text-lg tracking-[-0.02em]">Offers</h2>
            <p className="mt-1 text-sm text-[#696969]">
              Auto-applied in Gitwork payments when eligible (best discount
              wins). Coupons override offers when entered.
            </p>
          </div>
          <DataTable
            headers={[
              "Offer",
              "Discount",
              "Scope",
              "Audience",
              "Orders",
              "Status",
              "",
            ]}
          >
            {offers.length === 0 ? (
              <tr>
                <td colSpan={7} className="px-5 py-8 text-sm text-[#696969]">
                  No offers yet.
                </td>
              </tr>
            ) : (
              offers.map((offer) => (
                <tr key={offer.id} className="border-b border-[#e8e2da]">
                  <td className="px-5 py-3">
                    <p className="font-medium text-[#141413]">{offer.title}</p>
                    {offer.description ? (
                      <p className="mt-0.5 max-w-xs text-xs text-[#696969]">
                        {offer.description}
                      </p>
                    ) : null}
                    <p className="mt-1 text-[11px] text-[#696969]">
                      {offer.startsAt || offer.endsAt
                        ? `${offer.startsAt ? formatDate(offer.startsAt) : "—"} → ${offer.endsAt ? formatDate(offer.endsAt) : "—"}`
                        : "No schedule"}
                    </p>
                  </td>
                  <td className="px-5 py-3 text-sm">
                    {discountLabel(offer)}
                    {offer.badgeLabel ? (
                      <span className="mt-1 block text-xs text-[#cf4500]">
                        {offer.badgeLabel}
                      </span>
                    ) : null}
                  </td>
                  <td className="px-5 py-3 text-sm text-[#696969]">
                    {offer.scope}
                    {offer.productIds.length ? (
                      <span className="mt-1 block font-mono text-[11px]">
                        {offer.productIds.join(", ")}
                      </span>
                    ) : null}
                  </td>
                  <td className="px-5 py-3 text-sm text-[#696969]">
                    {offer.user?.emailAdress ?? "Everyone"}
                  </td>
                  <td className="px-5 py-3 tabular-nums">
                    {formatNumber(offer._count.paymentOrders)}
                  </td>
                  <td className="px-5 py-3">
                    {offer.active ? (
                      <Badge tone="good">Active</Badge>
                    ) : (
                      <Badge tone="neutral">Off</Badge>
                    )}
                  </td>
                  <td className="px-5 py-3">
                    <div className="flex flex-wrap gap-2">
                      <form action={toggleOfferAction}>
                        <input type="hidden" name="id" value={offer.id} />
                        <input
                          type="hidden"
                          name="active"
                          value={offer.active ? "false" : "true"}
                        />
                        <button
                          type="submit"
                          className="h-8 rounded-lg border border-[#d1cdc7] bg-white px-2.5 text-xs font-medium"
                        >
                          {offer.active ? "Disable" : "Enable"}
                        </button>
                      </form>
                      <form action={deleteOfferAction}>
                        <input type="hidden" name="id" value={offer.id} />
                        <button
                          type="submit"
                          className="h-8 rounded-lg border border-[#f3cfc9] bg-[#fdecea] px-2.5 text-xs font-medium text-[#8a1f11]"
                        >
                          Delete
                        </button>
                      </form>
                    </div>
                  </td>
                </tr>
              ))
            )}
          </DataTable>
        </Panel>

        <Panel>
          <div className="border-b border-[#d1cdc7] px-5 py-4">
            <h2 className="font-display text-lg tracking-[-0.02em]">Coupons</h2>
          </div>
          <DataTable
            headers={[
              "Code",
              "Discount",
              "Scope",
              "Usage",
              "Status",
              "",
            ]}
          >
            {coupons.length === 0 ? (
              <tr>
                <td colSpan={6} className="px-5 py-8 text-sm text-[#696969]">
                  No coupons yet.
                </td>
              </tr>
            ) : (
              coupons.map((coupon) => (
                <tr key={coupon.id} className="border-b border-[#e8e2da]">
                  <td className="px-5 py-3">
                    <p className="font-mono text-sm font-semibold tracking-wide text-[#141413]">
                      {coupon.code}
                    </p>
                    {coupon.description ? (
                      <p className="mt-0.5 text-xs text-[#696969]">
                        {coupon.description}
                      </p>
                    ) : null}
                  </td>
                  <td className="px-5 py-3 text-sm">{discountLabel(coupon)}</td>
                  <td className="px-5 py-3 text-sm text-[#696969]">
                    {coupon.scope}
                    {coupon.productIds.length ? (
                      <span className="mt-1 block font-mono text-[11px]">
                        {coupon.productIds.join(", ")}
                      </span>
                    ) : null}
                  </td>
                  <td className="px-5 py-3 text-sm tabular-nums text-[#696969]">
                    {formatNumber(coupon.redemptionCount)}
                    {coupon.maxRedemptions != null
                      ? ` / ${formatNumber(coupon.maxRedemptions)}`
                      : " / ∞"}
                    <span className="mt-0.5 block text-[11px]">
                      max {coupon.maxPerUser}/user
                    </span>
                  </td>
                  <td className="px-5 py-3">
                    {coupon.active ? (
                      <Badge tone="good">Active</Badge>
                    ) : (
                      <Badge tone="neutral">Off</Badge>
                    )}
                  </td>
                  <td className="px-5 py-3">
                    <div className="flex flex-wrap gap-2">
                      <form action={toggleCouponAction}>
                        <input type="hidden" name="id" value={coupon.id} />
                        <input
                          type="hidden"
                          name="active"
                          value={coupon.active ? "false" : "true"}
                        />
                        <button
                          type="submit"
                          className="h-8 rounded-lg border border-[#d1cdc7] bg-white px-2.5 text-xs font-medium"
                        >
                          {coupon.active ? "Disable" : "Enable"}
                        </button>
                      </form>
                      <form action={deleteCouponAction}>
                        <input type="hidden" name="id" value={coupon.id} />
                        <button
                          type="submit"
                          className="h-8 rounded-lg border border-[#f3cfc9] bg-[#fdecea] px-2.5 text-xs font-medium text-[#8a1f11]"
                        >
                          Delete
                        </button>
                      </form>
                    </div>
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
