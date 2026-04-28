/**
 * Simple token-bucket rate limiter for IPC channels.
 *
 * Each channel gets its own bucket. Tokens refill to the configured maximum
 * at the start of each new window. Callers that exceed the limit receive an
 * error rather than a silent drop — this is deliberate: in a desktop app the
 * renderer should never hit these limits organically, so a breach is a signal
 * of runaway code or a compromised renderer.
 */

interface Bucket {
  tokens: number;
  windowStart: number;
}

const buckets = new Map<string, Bucket>();

export interface RateLimitConfig {
  /** Max requests per window. @default 60 */
  maxPerWindow?: number;
  /** Window duration in ms. @default 10_000 */
  windowMs?: number;
}

const DEFAULT_MAX = 60;
const DEFAULT_WINDOW_MS = 10_000;

export function checkRateLimit(
  channel: string,
  config?: RateLimitConfig,
): boolean {
  const max = config?.maxPerWindow ?? DEFAULT_MAX;
  const windowMs = config?.windowMs ?? DEFAULT_WINDOW_MS;
  const now = Date.now();

  let bucket = buckets.get(channel);
  if (!bucket || now - bucket.windowStart >= windowMs) {
    bucket = { tokens: max, windowStart: now };
    buckets.set(channel, bucket);
  }

  if (bucket.tokens <= 0) return false;
  bucket.tokens--;
  return true;
}

/** Reset all buckets — useful for tests. */
export function resetRateLimits(): void {
  buckets.clear();
}
