import { ApiError } from "./http";

type Bucket = { count: number; resetAt: number };

declare global {
  var __fitlyRateBuckets: Map<string, Bucket> | undefined;
}

function buckets(): Map<string, Bucket> {
  if (!globalThis.__fitlyRateBuckets) globalThis.__fitlyRateBuckets = new Map();
  return globalThis.__fitlyRateBuckets;
}

/**
 * In-memory fixed-window rate limiter (single instance). Returns remaining quota.
 * For multi-instance deployments use a shared store (e.g. Upstash/Postgres).
 */
export function rateLimit(key: string, limit: number, windowMs: number): { remaining: number; resetAt: number } {
  if (process.env.RATE_LIMIT_DISABLED === "true") {
    return { remaining: limit, resetAt: Date.now() + windowMs };
  }
  const now = Date.now();
  const map = buckets();
  if (map.size > 5000) {
    for (const [k, v] of map) if (v.resetAt < now) map.delete(k);
  }
  let bucket = map.get(key);
  if (!bucket || bucket.resetAt <= now) {
    bucket = { count: 0, resetAt: now + windowMs };
    map.set(key, bucket);
  }
  bucket.count += 1;
  if (bucket.count > limit) {
    const seconds = Math.max(1, Math.ceil((bucket.resetAt - now) / 1000));
    const err = new ApiError(429, `Too many requests. Please wait ${seconds} seconds and try again.`, "rate_limited");
    (err as ApiError & { retryAfter?: number }).retryAfter = seconds;
    throw err;
  }
  return { remaining: Math.max(0, limit - bucket.count), resetAt: bucket.resetAt };
}

export function clientKey(req: Request): string {
  const fwd = req.headers.get("x-forwarded-for");
  if (fwd) return fwd.split(",")[0].trim();
  return req.headers.get("x-real-ip") || "local";
}
