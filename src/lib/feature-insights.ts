/** AI features that have their own credit reason, shown as "feature usage". */
export const FEATURE_REASONS = [
  { reason: "ARCHITECTURE", label: "Architecture analysis" },
  { reason: "PR_ANALYSIS", label: "Deep PR analysis" },
  { reason: "DIGEST", label: "PR digests" },
  { reason: "CHANGELOG", label: "Release title & notes" },
] as const;

export type FeatureReason = (typeof FEATURE_REASONS)[number]["reason"];

export const FEATURE_REASON_VALUES = FEATURE_REASONS.map((f) => f.reason);

export function featureLabel(reason: string) {
  return FEATURE_REASONS.find((f) => f.reason === reason)?.label ?? reason;
}

export function reviewDepthLabel(depth: string) {
  if (depth === "full") return "Plus";
  if (depth === "limited") return "Pro";
  if (depth === "basic") return "Basic";
  return depth;
}

type Severity = "low" | "medium" | "high";

function asArray(value: unknown): unknown[] {
  return Array.isArray(value) ? value : [];
}

function asRecord(value: unknown): Record<string, unknown> | null {
  return value && typeof value === "object" && !Array.isArray(value)
    ? (value as Record<string, unknown>)
    : null;
}

function severityOf(value: unknown): Severity {
  return value === "high" || value === "medium" ? value : "low";
}

export type ArchitectureSummary = {
  modules: number;
  risks: Record<Severity, number>;
  issuesOpened: number;
};

/** Counts from `Project.architecture` JSON; null when no analysis exists. */
export function summarizeArchitecture(value: unknown): ArchitectureSummary | null {
  const data = asRecord(value);
  if (!data) return null;

  const risks: Record<Severity, number> = { high: 0, medium: 0, low: 0 };
  let issuesOpened = 0;
  for (const item of asArray(data.risks)) {
    const risk = asRecord(item);
    if (!risk) continue;
    risks[severityOf(risk.severity)] += 1;
    if (risk.githubIssueUrl) issuesOpened += 1;
  }

  return {
    modules: asArray(data.modules).length,
    risks,
    issuesOpened,
  };
}

export type PrAnalysisSummary = {
  affectedSystems: number;
  highRisks: number;
  totalRisks: number;
  missingTests: number;
};

/** Counts from `PullRequestAnalysis.result` JSON. */
export function summarizePrAnalysis(value: unknown): PrAnalysisSummary {
  const data = asRecord(value);
  const risks = asArray(data?.regressionRisks).map(asRecord);
  return {
    affectedSystems: asArray(data?.affectedSystems).length,
    highRisks: risks.filter((risk) => risk?.severity === "high").length,
    totalRisks: risks.length,
    missingTests: asArray(data?.missingTests).length,
  };
}
