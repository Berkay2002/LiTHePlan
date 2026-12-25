/**
 * Limits on calls per IP address and minute, counted in this server instance's own memory.
 *
 * shortcut: each instance counts on its own and forgets when it stops, and a fixed window lets
 * up to twice the limit through around its edge. This slows down abuse but doesn't stop someone
 * determined, who can also call Supabase Auth directly with the public key. The limits that hold
 * for sign-in are the ones set in Supabase (Authentication, Rate Limits).
 */

const WINDOW_MS = 60_000;

export interface RateLimitResult {
  limit: number;
  remaining: number;
  reset: number;
  success: boolean;
}

export function createLimiter(maxRequests: number) {
  const counts = new Map<string, number>();
  let windowEndsAt = 0;

  return {
    limit(identifier: string): RateLimitResult {
      const now = Date.now();
      if (now >= windowEndsAt) {
        counts.clear();
        windowEndsAt = now + WINDOW_MS;
      }
      const count = (counts.get(identifier) ?? 0) + 1;
      counts.set(identifier, count);

      return {
        success: count <= maxRequests,
        limit: maxRequests,
        remaining: Math.max(0, maxRequests - count),
        reset: windowEndsAt,
      };
    },
  };
}

// Rate limiters for different endpoint types
export const coursesLimiter = createLimiter(100);
export const profileReadLimiter = createLimiter(50);
export const profileWriteLimiter = createLimiter(10);
export const authLimiter = createLimiter(30);

/**
 * Get client IP address from request headers
 * Handles proxied requests (Vercel, Cloudflare, etc.)
 */
export function getClientIP(headers: Headers): string {
  // Check common proxy headers in order of reliability
  const forwardedFor = headers.get("x-forwarded-for");
  if (forwardedFor) {
    return forwardedFor.split(",")[0].trim();
  }

  const realIP = headers.get("x-real-ip");
  if (realIP) {
    return realIP;
  }

  // Fallback to a default if no IP found (shouldn't happen in production)
  return "unknown";
}
