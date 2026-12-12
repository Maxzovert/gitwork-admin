import { Gift } from "lucide-react";

import { updatePromoCampaignAction } from "@/lib/actions";
import { db } from "@/lib/db";
import { formatDate, formatNumber } from "@/lib/utils";
import { Badge, PageHeader, Panel, StatCard } from "@/components/ui";

async function getAnalytics() {
  const campaign = await db.promoCampaign.upsert({
    where: { id: "default" },
    create: { id: "default", enabled: false },
    update: {},
  });

  const now = new Date();
  await db.promoClaim.updateMany({
    where: {
      campaignId: "default",
      status: "RESERVED",
      reservationExpiresAt: { lt: now },
    },
    data: {
      status: "FAILED",
      lastError: "Reservation expired before payment method setup completed.",
    },
  });

  const [
    activeTrials,
    activePaid,
    cancelAtEnd,
    cancelled,
    failed,
    reserved,
  ] = await Promise.all([
    db.promoClaim.count({
      where: { campaignId: "default", status: "ACTIVE_TRIAL" },
    }),
    db.promoClaim.count({
      where: { campaignId: "default", status: "ACTIVE_PAID" },
    }),
    db.promoClaim.count({
      where: { campaignId: "default", status: "CANCEL_AT_PERIOD_END" },
    }),
    db.promoClaim.count({
      where: { campaignId: "default", status: "CANCELLED" },
    }),
    db.promoClaim.count({
      where: { campaignId: "default", status: "FAILED" },
    }),
    db.promoClaim.count({
      where: {
        campaignId: "default",
        status: "RESERVED",
        reservationExpiresAt: { gt: now },
      },
    }),
  ]);

  const conversionRate =
    campaign.claimedCount > 0
      ? Math.round((activePaid / campaign.claimedCount) * 1000) / 10
      : 0;

  return {
    campaign,
    remaining: Math.max(0, campaign.maxClaims - campaign.claimedCount),
    activeTrials,
    activePaid,
    cancelAtEnd,
    cancelled,
    failed,
    reserved,
    conversionRate,
  };
}

export default async function PromoCampaignPage({
  searchParams,
}: {
  searchParams: Promise<{ saved?: string }>;
}) {
  const { saved } = await searchParams;
  const analytics = await getAnalytics();
  const { campaign } = analytics;

  const expiresLocal = campaign.expiresAt
    ? new Date(
        campaign.expiresAt.getTime() -
          campaign.expiresAt.getTimezoneOffset() * 60_000,
      )
        .toISOString()
        .slice(0, 16)
    : "";

  return (
    <>
      <PageHeader
        title="Pro launch promo"
        description="First-100 free Pro month campaign. Claims are verified via Stripe subscription webhooks."
      />

      {saved ? (
        <p className="mb-4 rounded-xl border border-[#cfe8d6] bg-[#e8f3ec] px-4 py-3 text-sm text-[#1f6b3a]">
          Campaign settings saved.
        </p>
      ) : null}

      <div className="mb-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <StatCard
          label="Claimed"
          value={formatNumber(campaign.claimedCount)}
          hint={`of ${formatNumber(campaign.maxClaims)}`}
        />
        <StatCard
          label="Remaining"
          value={formatNumber(analytics.remaining)}
        />
        <StatCard
          label="Active trials"
          value={formatNumber(analytics.activeTrials)}
        />
        <StatCard
          label="Converted paid"
          value={formatNumber(analytics.activePaid)}
          hint={`${analytics.conversionRate}% of claims`}
        />
      </div>

      <div className="mb-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <StatCard
          label="Cancel at period end"
          value={formatNumber(analytics.cancelAtEnd)}
        />
        <StatCard
          label="Cancelled"
          value={formatNumber(analytics.cancelled)}
        />
        <StatCard
          label="Failed setups"
          value={formatNumber(campaign.failedSetups || analytics.failed)}
        />
        <StatCard
          label="Open reservations"
          value={formatNumber(analytics.reserved)}
          hint="Held for in-progress Stripe checkout"
        />
      </div>

      <div className="grid gap-6 lg:grid-cols-[1.1fr_0.9fr]">
        <Panel className="p-5">
          <div className="mb-4 flex items-center gap-2">
            <Gift className="size-4 text-[#cf4500]" />
            <h2 className="font-display text-lg tracking-[-0.02em]">
              Campaign configuration
            </h2>
            {campaign.enabled ? (
              <Badge tone="good">Enabled</Badge>
            ) : (
              <Badge tone="neutral">Disabled</Badge>
            )}
          </div>

          <form action={updatePromoCampaignAction} className="grid gap-3">
            <label className="flex items-center gap-2 text-sm text-[#141413]">
              <input
                name="enabled"
                type="checkbox"
                defaultChecked={campaign.enabled}
                className="size-4 rounded border-[#d1cdc7]"
              />
              Campaign active (accept new claims)
            </label>
            <label className="flex items-center gap-2 text-sm text-[#141413]">
              <input
                name="showLanding"
                type="checkbox"
                defaultChecked={campaign.showLanding}
                className="size-4 rounded border-[#d1cdc7]"
              />
              Show on landing page
            </label>
            <label className="flex items-center gap-2 text-sm text-[#141413]">
              <input
                name="showDashboard"
                type="checkbox"
                defaultChecked={campaign.showDashboard}
                className="size-4 rounded border-[#d1cdc7]"
              />
              Show dashboard / credits badge
            </label>

            <label className="block text-sm">
              <span className="text-[#696969]">Title</span>
              <input
                name="title"
                required
                defaultValue={campaign.title}
                className="mt-1 h-10 w-full rounded-xl border border-[#d1cdc7] bg-white px-3"
              />
            </label>
            <label className="block text-sm">
              <span className="text-[#696969]">Description</span>
              <textarea
                name="description"
                rows={3}
                defaultValue={campaign.description ?? ""}
                className="mt-1 w-full rounded-xl border border-[#d1cdc7] bg-white px-3 py-2"
              />
            </label>
            <div className="grid gap-3 sm:grid-cols-3">
              <label className="block text-sm">
                <span className="text-[#696969]">Badge label</span>
                <input
                  name="badgeLabel"
                  defaultValue={campaign.badgeLabel ?? ""}
                  className="mt-1 h-10 w-full rounded-xl border border-[#d1cdc7] bg-white px-3"
                />
              </label>
              <label className="block text-sm">
                <span className="text-[#696969]">Max claims</span>
                <input
                  name="maxClaims"
                  type="number"
                  min={1}
                  defaultValue={campaign.maxClaims}
                  className="mt-1 h-10 w-full rounded-xl border border-[#d1cdc7] bg-white px-3"
                />
              </label>
              <label className="block text-sm">
                <span className="text-[#696969]">Trial days</span>
                <input
                  name="trialDays"
                  type="number"
                  min={1}
                  max={90}
                  defaultValue={campaign.trialDays}
                  className="mt-1 h-10 w-full rounded-xl border border-[#d1cdc7] bg-white px-3"
                />
              </label>
            </div>
            <label className="block text-sm">
              <span className="text-[#696969]">Expires at (optional)</span>
              <input
                name="expiresAt"
                type="datetime-local"
                defaultValue={expiresLocal}
                className="mt-1 h-10 w-full rounded-xl border border-[#d1cdc7] bg-white px-3"
              />
            </label>
            <p className="text-xs text-[#696969]">
              Monthly Pro price after trial comes from the existing regional
              catalog (`pro_30d`). Disabling the campaign hides landing + badge
              and blocks new claims; existing trials keep working.
            </p>
            <button
              type="submit"
              className="h-10 rounded-xl bg-[#141413] px-4 text-sm font-medium text-[#f3f0ee] transition hover:bg-[#2a2928]"
            >
              Save campaign
            </button>
          </form>
        </Panel>

        <Panel className="p-5">
          <h2 className="font-display text-lg tracking-[-0.02em]">
            How activation works
          </h2>
          <ol className="mt-4 list-decimal space-y-2 pl-5 text-sm text-[#696969]">
            <li>User claims → atomic slot reservation (30 min).</li>
            <li>
              Stripe Checkout subscription + {campaign.trialDays}-day trial
              collects a payment method with $0 charged today.
            </li>
            <li>
              Webhook `checkout.session.completed` verifies and activates Pro
              (`PlanTier.BASIC`).
            </li>
            <li>
              After trial, Stripe renews monthly; `invoice.paid` extends the
              period.
            </li>
            <li>
              Cancel sets `cancel_at_period_end` — access until trial/period
              end.
            </li>
          </ol>
          <div className="mt-5 rounded-xl border border-[#d1cdc7] bg-[#f3f0ee] px-4 py-3 text-sm text-[#696969]">
            <p>
              Expiry configured:{" "}
              {campaign.expiresAt ? formatDate(campaign.expiresAt) : "None"}
            </p>
            <p className="mt-1">
              Successful claims counted: {formatNumber(campaign.claimedCount)}
            </p>
          </div>
        </Panel>
      </div>
    </>
  );
}
