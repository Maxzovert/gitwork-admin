import { Ratelimit } from "@upstash/ratelimit";

import { getRedis } from "@/lib/redis";

type Bucket = { count: number; resetAt: number };
const memoryBuckets = new Map<string, Bucket>();
const upstashLimiters = new Map<string, Ratelimit>();

function memoryRateLimit(params: {
  key: string;
  limit: number;
  windowMs: number;
}): { ok: true } | { ok: false; retryAfterMs: number } {
  const now = Date.now();
  const existing = memoryBuckets.get(params.key);
  if (!existing || existing.resetAt <= now) {
    memoryBuckets.set(params.key, { count: 1, resetAt: now + params.windowMs });
    return { ok: true };
  }
  if (existing.count >= params.limit) {
    return { ok: false, retryAfterMs: Math.max(0, existing.resetAt - now) };
  }
  existing.count += 1;
  return { ok: true };
}

export async function rateLimit(params: {
  key: string;
  limit: number;
  windowMs: number;
}): Promise<{ ok: true } | { ok: false; retryAfterMs: number }> {
  const redis = getRedis();
  if (!redis) return memoryRateLimit(params);

  const cacheKey = `${params.limit}:${params.windowMs}`;
  let limiter = upstashLimiters.get(cacheKey);
  if (!limiter) {
    const seconds = Math.max(1, Math.ceil(params.windowMs / 1000));
    limiter = new Ratelimit({
      redis,
      limiter: Ratelimit.slidingWindow(params.limit, `${seconds} s`),
      prefix: "rl:admin",
      analytics: false,
    });
    upstashLimiters.set(cacheKey, limiter);
  }

  try {
    const result = await limiter.limit(params.key);
    if (result.success) return { ok: true };
    return {
      ok: false,
      retryAfterMs: Math.max(0, result.reset - Date.now()),
    };
  } catch {
    return memoryRateLimit(params);
  }
}
