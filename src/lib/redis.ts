import { Redis } from "@upstash/redis";

let cached: Redis | null | undefined;

export function getRedis(): Redis | null {
  if (cached !== undefined) return cached;

  const url = process.env.UPSTASH_REDIS_REST_URL?.trim();
  const token = process.env.UPSTASH_REDIS_REST_TOKEN?.trim();
  if (!url || !token) {
    cached = null;
    return null;
  }

  cached = new Redis({ url, token });
  return cached;
}

export const REDIS_KEYS = {
  sessionVersion: (userId: string) => `sessionVersion:${userId}`,
  ban: (userId: string) => `ban:${userId}`,
} as const;
