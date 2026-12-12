import {
  deleteCouponAction,
  deleteOfferAction,
  toggleCouponAction,
  toggleOfferAction,
} from "@/lib/actions";
import { db } from "@/lib/db";
import { formatDate, formatNumber } from "@/lib/utils";
import { AddCouponButton, AddOfferButton } from "@/components/offer-modals";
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
        description="Payment promos that appear in Gitwork checkout, plus redeemable coupon codes."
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

      <div className="space-y-6">
        <Panel>
          <div className="flex flex-wrap items-start justify-between gap-3 border-b border-[#d1cdc7] px-5 py-4">
            <div>
              <h2 className="font-display text-lg tracking-[-0.02em]">
                Offers
              </h2>
              <p className="mt-1 text-sm text-[#696969]">
                Auto-applied in Gitwork payments when eligible (best discount
                wins). Coupons override offers when entered.
              </p>
            </div>
            <AddOfferButton />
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
                  No offers yet. Use Add offer to create one.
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
          <div className="flex flex-wrap items-start justify-between gap-3 border-b border-[#d1cdc7] px-5 py-4">
            <div>
              <h2 className="font-display text-lg tracking-[-0.02em]">
                Coupons
              </h2>
              <p className="mt-1 text-sm text-[#696969]">
                Codes users can enter at checkout.
              </p>
            </div>
            <AddCouponButton />
          </div>
          <DataTable
            headers={["Code", "Discount", "Scope", "Usage", "Status", ""]}
          >
            {coupons.length === 0 ? (
              <tr>
                <td colSpan={6} className="px-5 py-8 text-sm text-[#696969]">
                  No coupons yet. Use Add coupon to create one.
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
