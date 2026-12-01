import { Ratelimit } from "@upstash/ratelimit";
import { Redis } from "@upstash/redis";
import { config } from "./config";

export interface RateLimitResult {
  success: boolean;
  limit: number;
  remaining: number;
  reset: number; // Unix timestamp in ms
}

let upstashLimiter: Ratelimit | null = null;
let warnedInMemory = false;
const inMemoryHits = new Map<string, number[]>();

function getUpstashLimiter(): Ratelimit | null {
  if (!config.UPSTASH_REDIS_REST_URL || !config.UPSTASH_REDIS_REST_TOKEN) {
    return null;
  }

  if (!upstashLimiter) {
    const redis = new Redis({
      url: config.UPSTASH_REDIS_REST_URL,
      token: config.UPSTASH_REDIS_REST_TOKEN,
    });

    upstashLimiter = new Ratelimit({
      redis,
      limiter: Ratelimit.slidingWindow(
        config.RATE_LIMIT_MAX_REQUESTS,
        `${config.RATE_LIMIT_WINDOW_SECONDS} s`
      ),
      prefix: "gifsnap:rl",
    });
  }

  return upstashLimiter;
}

export function extractClientIp(headers: Headers): string {
  const forwarded = headers.get("x-forwarded-for");
  if (forwarded) {
    const first = forwarded.split(",")[0]?.trim();
    if (first) return first;
  }
  const realIp = headers.get("x-real-ip")?.trim();
  if (realIp) return realIp;
  return "127.0.0.1";
}

export async function checkRateLimit(
  identifier: string
): Promise<RateLimitResult> {
  const limit = config.RATE_LIMIT_MAX_REQUESTS;
  const windowMs = config.RATE_LIMIT_WINDOW_SECONDS * 1000;
  const now = Date.now();

  const limiter = getUpstashLimiter();
  if (limiter) {
    const res = await limiter.limit(identifier);
    return {
      success: res.success,
      limit: res.limit,
      remaining: res.remaining,
      reset: res.reset,
    };
  }

  if (config.NODE_ENV === "test") {
    return {
      success: true,
      limit,
      remaining: limit - 1,
      reset: now + windowMs,
    };
  }

  if (!warnedInMemory) {
    warnedInMemory = true;
    console.warn(
      "[rate-limit] Upstash Redis is not configured; using in-memory fallback limiter."
    );
  }

  const timestamps = (inMemoryHits.get(identifier) ?? []).filter(
    (ts) => now - ts < windowMs
  );

  if (timestamps.length >= limit) {
    const oldest = timestamps[0] ?? now;
    inMemoryHits.set(identifier, timestamps);
    return {
      success: false,
      limit,
      remaining: 0,
      reset: oldest + windowMs,
    };
  }

  timestamps.push(now);
  inMemoryHits.set(identifier, timestamps);

  return {
    success: true,
    limit,
    remaining: Math.max(0, limit - timestamps.length),
    reset: now + windowMs,
  };
}

export function buildRateLimitHeaders(
  result: RateLimitResult
): Record<string, string> {
  const headers: Record<string, string> = {
    "X-RateLimit-Limit": String(result.limit),
    "X-RateLimit-Remaining": String(result.remaining),
    "X-RateLimit-Reset": String(Math.ceil(result.reset / 1000)),
  };

  if (!result.success) {
    const retryAfterSec = Math.max(
      1,
      Math.ceil((result.reset - Date.now()) / 1000)
    );
    headers["Retry-After"] = String(retryAfterSec);
  }

  return headers;
}
