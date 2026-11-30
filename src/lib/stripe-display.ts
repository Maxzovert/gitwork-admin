/** Mirror of gitwork Stripe catalog for admin display (amounts in USD cents). */
const CREDIT_PACKS = [
  { credits: 10_000, amountCents: 1_200, label: "10k credits top-up" },
  { credits: 50_000, amountCents: 4_500, label: "50k credits top-up" },
  { credits: 150_000, amountCents: 9_900, label: "150k credits top-up" },
] as const;

const PLAN_PRODUCTS = [
  { plan: "BASIC", credits: 50_000, amountCents: 2_900, label: "Pro — 30 days" },
  { plan: "PRO", credits: 150_000, amountCents: 7_900, label: "Plus — 30 days" },
] as const;

export function describeStripeLedgerTx(params: {
  reason: string;
  amount: number;
}) {
  if (params.reason === "PLAN_ALLOTMENT") {
    const plan = PLAN_PRODUCTS.find((p) => p.credits === params.amount);
    return {
      kind: "Plan purchase" as const,
      product: plan?.label ?? "Plan allotment",
      amountCents: plan?.amountCents ?? null,
    };
  }

  if (params.reason === "GRANT" && params.amount > 0) {
    const pack = CREDIT_PACKS.find((p) => p.credits === params.amount);
    return {
      kind: "Credit top-up" as const,
      product: pack?.label ?? "Credit grant",
      amountCents: pack?.amountCents ?? null,
    };
  }

  return {
    kind: "Stripe payment" as const,
    product: params.reason,
    amountCents: null as number | null,
  };
}

export function formatUsdCents(cents: number | null) {
  if (cents == null) return "—";
  return new Intl.NumberFormat("en-US", {
    style: "currency",
    currency: "USD",
  }).format(cents / 100);
}

export function isStripeCheckoutReference(referenceId: string | null | undefined) {
  return Boolean(referenceId?.startsWith("cs_"));
}
