import { apiError } from "@/lib/api/response";
import { NO_STORE_HEADERS } from "@/features/auth/service";

interface RateLimitOptions {
  keyPrefix: string;
  maxRequests: number;
  windowMs: number;
}

type RateLimitResult =
  | { allowed: true }
  | { allowed: false; response: Response };

const store = new Map<string, number[]>();

function getClientIp(request: Request): string {
  const vercelIp = request.headers.get("x-vercel-forwarded-for")?.split(",")[0]?.trim();
  if (vercelIp) return vercelIp;
  const realIp = request.headers.get("x-real-ip")?.trim();
  if (realIp) return realIp;
  const forwarded = request.headers.get("x-forwarded-for");
  if (forwarded) {
    const first = forwarded.split(",")[0]?.trim();
    if (first) return first;
  }
  return "unknown";
}

function pruneExpired(now: number, windowMs: number) {
  if (store.size <= 5000) return;
  for (const [key, timestamps] of store.entries()) {
    const recent = timestamps.filter((t) => now - t < windowMs);
    if (recent.length === 0) {
      store.delete(key);
    } else {
      store.set(key, recent);
    }
  }
}

/**
 * Enforces an in-memory sliding-window rate limit per client IP and endpoint prefix.
 */
export function checkRateLimit(
  request: Request,
  { keyPrefix, maxRequests, windowMs }: RateLimitOptions,
): RateLimitResult {
  const now = Date.now();
  pruneExpired(now, windowMs);

  const key = `${keyPrefix}:${getClientIp(request)}`;
  const recent = (store.get(key) ?? []).filter((t) => now - t < windowMs);

  if (recent.length >= maxRequests) {
    const oldest = recent[0] ?? now;
    const retryAfterSec = Math.max(1, Math.ceil((windowMs - (now - oldest)) / 1000));
    store.set(key, recent);
    return {
      allowed: false,
      response: apiError(
        "TOO_MANY_REQUESTS",
        "Too many requests. Please try again shortly.",
        429,
        {
          ...NO_STORE_HEADERS,
          "Retry-After": String(retryAfterSec),
        },
      ),
    };
  }

  recent.push(now);
  store.set(key, recent);
  return { allowed: true };
}

export function resetRateLimitStore() {
  store.clear();
}
