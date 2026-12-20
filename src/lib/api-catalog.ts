/** Paid-tier list prices shown in the admin console. Mirrors gitwork/src/lib/gemini-usage.ts. */

export type ApiProvider = "gemini" | "anthropic" | "jina" | "voyage";

export const PROVIDER_ORDER: ApiProvider[] = [
  "gemini",
  "anthropic",
  "jina",
  "voyage",
];

export const PROVIDER_LABELS: Record<ApiProvider, string> = {
  gemini: "Gemini",
  anthropic: "Claude",
  jina: "Jina",
  voyage: "Voyage",
};

export const PURPOSE_LABELS: Record<string, string> = {
  qa: "Code Q&A",
  embedding: "Embeddings",
  rerank: "Reranking",
  code_summary: "File summaries",
  commit_summary: "Commit summaries",
  pull_request: "Pull requests",
  pull_request_deep: "PR risk review",
  pull_request_digest: "PR digests",
  project_overview: "Repo overview",
  architecture: "Architecture",
  release_title: "Release titles",
  changelog: "Release notes",
};

export const PRICE_LINES = [
  "Gemini 3.1 Flash-Lite: $0.25 per 1M input tokens, $1.50 per 1M output tokens.",
  "Gemini embeddings: $0.15 per 1M input tokens.",
  "Claude Sonnet 4.5: $3 per 1M input tokens, $15 per 1M output tokens.",
  "Jina embeddings v3 and reranker: $0.05 per 1M input tokens.",
  "Voyage is retired. Older Voyage calls stay in this log at $0.02 per 1M input tokens.",
];

export function purposeLabel(purpose: string) {
  return PURPOSE_LABELS[purpose] ?? purpose;
}

export function apiProvider(model: string): ApiProvider {
  const id = model.replace(/^models\//, "").toLowerCase();
  if (id.startsWith("claude")) return "anthropic";
  if (id.startsWith("jina")) return "jina";
  if (id.startsWith("voyage") || id.startsWith("rerank-2")) return "voyage";
  return "gemini";
}

export function providerLabel(model: string) {
  return PROVIDER_LABELS[apiProvider(model)];
}

export function embeddingProviderLabel(value: string | null | undefined) {
  if (value === "JINA") return "Jina";
  if (value === "VOYAGE") return "Voyage";
  if (value === "GEMINI") return "Gemini";
  return "Not indexed";
}

export type UsageRollup = {
  calls: number;
  failed: number;
  tokens: number;
  costMicroUsd: number;
};

export function emptyRollup(): UsageRollup {
  return { calls: 0, failed: 0, tokens: 0, costMicroUsd: 0 };
}

export function addRollup(
  total: UsageRollup,
  row: { calls?: number; failed?: number; tokens?: number; costMicroUsd?: number },
) {
  total.calls += row.calls ?? 0;
  total.failed += row.failed ?? 0;
  total.tokens += row.tokens ?? 0;
  total.costMicroUsd += row.costMicroUsd ?? 0;
  return total;
}
