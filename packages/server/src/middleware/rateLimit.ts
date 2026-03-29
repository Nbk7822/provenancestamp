import type { Context, Next } from 'hono';

interface RateLimitEntry {
  count: number;
  resetAt: number;
}

const stampLimits = new Map<string, RateLimitEntry>();
const verifyLimits = new Map<string, RateLimitEntry>();

function checkLimit(map: Map<string, RateLimitEntry>, key: string, maxPerMin: number): boolean {
  const now = Date.now();
  const entry = map.get(key);

  if (!entry || now > entry.resetAt) {
    map.set(key, { count: 1, resetAt: now + 60_000 });
    return true;
  }
  if (entry.count >= maxPerMin) return false;
  entry.count++;
  return true;
}

// Purge stale entries every 5 minutes
setInterval(() => {
  const now = Date.now();
  for (const [key, entry] of stampLimits) {
    if (now > entry.resetAt) stampLimits.delete(key);
  }
  for (const [key, entry] of verifyLimits) {
    if (now > entry.resetAt) verifyLimits.delete(key);
  }
}, 5 * 60_000).unref?.();

export function stampRateLimit(c: Context, next: Next) {
  const apiKeyId = c.get('apiKeyId') as string;
  if (!checkLimit(stampLimits, apiKeyId, 100)) {
    return c.json(
      { error: 'Rate limit exceeded: 100 stamp creations per minute', code: 'RATE_LIMIT_EXCEEDED' },
      429,
    );
  }
  return next();
}

export function verifyRateLimit(c: Context, next: Next) {
  const ip =
    c.req.header('x-forwarded-for')?.split(',')[0].trim() ??
    c.req.header('x-real-ip') ??
    'unknown';
  if (!checkLimit(verifyLimits, ip, 1000)) {
    return c.json(
      { error: 'Rate limit exceeded: 1000 verifications per minute', code: 'RATE_LIMIT_EXCEEDED' },
      429,
    );
  }
  return next();
}
