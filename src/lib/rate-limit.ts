/**
 * Simple in-memory rate limiter.
 * Works for single-instance deployments. For multi-instance, use Redis.
 */

interface RateLimitEntry {
  count: number;
  resetAt: number;
}

const store = new Map<string, RateLimitEntry>();

// Clean up expired entries every 5 minutes
if (typeof setInterval !== 'undefined') {
  setInterval(() => {
    const now = Date.now();
    for (const [key, entry] of store.entries()) {
      if (entry.resetAt < now) store.delete(key);
    }
  }, 5 * 60 * 1000);
}

/**
 * Check rate limit. Returns true if the request is allowed, false if it should be blocked.
 * @param key     Unique key (e.g. `register:${ip}` or `reset:${email}`)
 * @param max     Max requests allowed in the window
 * @param windowMs Window size in milliseconds
 */
export function checkRateLimit(key: string, max: number, windowMs: number): boolean {
  const now = Date.now();
  const entry = store.get(key);

  if (!entry || entry.resetAt < now) {
    store.set(key, { count: 1, resetAt: now + windowMs });
    return true;
  }

  if (entry.count >= max) return false;

  entry.count++;
  return true;
}

/** Extract the real IP from a Next.js request. */
export function getClientIP(request: Request): string {
  const forwarded = (request.headers as any).get('x-forwarded-for');
  if (forwarded) return forwarded.split(',')[0].trim();
  return (request.headers as any).get('x-real-ip') || 'unknown';
}
