import { createHash } from 'crypto';
import { ensureSchema, isDatabaseConfigured, query } from '@/lib/db';

export interface RateLimitResult {
  allowed: boolean;
  remaining: number;
  resetAt: number;
  retryAfterSec: number;
}

interface Bucket {
  timestamps: number[];
}

const buckets = new Map<string, Bucket>();
const MAX_BUCKETS = 10_000;

/**
 * Hashes identifiers (IP, phone, email) with SHA-256 + optional server salt
 * so raw PII is never held in rate-limiter memory or logs.
 */
export function hashIdentifier(value: string, namespace = 'rl'): string {
  const salt = process.env.RATE_LIMIT_SALT || 'happy-farm-rl-v1';
  return createHash('sha256')
    .update(`${namespace}:${salt}:${value.trim().toLowerCase()}`)
    .digest('hex')
    .slice(0, 32);
}

/**
 * Extracts client IP from standard proxy/Vercel headers.
 */
export function getClientIp(headers: Headers): string {
  const forwarded = headers.get('x-forwarded-for');
  if (forwarded) {
    const first = forwarded.split(',')[0]?.trim();
    if (first) return first;
  }
  return headers.get('x-real-ip')?.trim() || 'unknown';
}

/**
 * Checks whether the request Content-Length exceeds a strict byte limit.
 */
export function isPayloadTooLarge(headers: Headers, maxBytes: number): boolean {
  const raw = headers.get('content-length');
  if (!raw) return false;
  const len = Number.parseInt(raw, 10);
  if (!Number.isFinite(len) || len < 0) return false;
  return len > maxBytes;
}

function pruneBuckets(now: number, maxWindowMs: number): void {
  if (buckets.size < MAX_BUCKETS) return;
  for (const [key, bucket] of buckets) {
    const active = bucket.timestamps.filter((t) => now - t < maxWindowMs);
    if (active.length === 0) {
      buckets.delete(key);
    } else {
      bucket.timestamps = active;
    }
  }
}

/**
 * Zero-dependency in-memory sliding-window rate limiter.
 * Note: Per-instance on serverless platforms (Vercel). For cross-region
 * strict enforcement, swap the Map backend with Upstash Redis / Vercel KV.
 */
export function checkRateLimit(
  rawKey: string,
  options: { limit: number; windowMs: number; namespace?: string }
): RateLimitResult {
  const now = Date.now();
  const { limit, windowMs, namespace = 'rl' } = options;
  const key = hashIdentifier(rawKey, namespace);

  pruneBuckets(now, windowMs);

  const bucket = buckets.get(key) ?? { timestamps: [] };
  bucket.timestamps = bucket.timestamps.filter((t) => now - t < windowMs);

  if (bucket.timestamps.length >= limit) {
    const oldest = bucket.timestamps[0] ?? now;
    const resetAt = oldest + windowMs;
    const retryAfterSec = Math.max(1, Math.ceil((resetAt - now) / 1000));
    buckets.set(key, bucket);
    return { allowed: false, remaining: 0, resetAt, retryAfterSec };
  }

  bucket.timestamps.push(now);
  buckets.set(key, bucket);

  const oldest = bucket.timestamps[0] ?? now;
  return {
    allowed: true,
    remaining: Math.max(0, limit - bucket.timestamps.length),
    resetAt: oldest + windowMs,
    retryAfterSec: 0,
  };
}

let cleanupCounter = 0;

/**
 * Shared rolling-window limiter for serverless deployments. PostgreSQL serializes
 * each hashed key's counter update; the memory limiter remains a fail-open
 * fallback when there is no configured database or the DB is temporarily down.
 */
export async function checkRateLimitShared(
  rawKey: string,
  options: { limit: number; windowMs: number; namespace?: string }
): Promise<RateLimitResult> {
  if (!isDatabaseConfigured()) return checkRateLimit(rawKey, options);

  const { limit, windowMs, namespace = 'rl' } = options;
  const keyHash = hashIdentifier(rawKey, `shared:${namespace}:${windowMs}`);
  try {
    await ensureSchema();
    const rows = await query<{ hits: number; window_started_at: string }>(
      `INSERT INTO rate_limit_buckets (key_hash, window_started_at, hits, updated_at)
       VALUES ($1, now(), 1, now())
       ON CONFLICT (key_hash) DO UPDATE SET
         window_started_at = CASE
           WHEN rate_limit_buckets.window_started_at <= now() - ($2::bigint * interval '1 millisecond')
             THEN now()
           ELSE rate_limit_buckets.window_started_at
         END,
         hits = CASE
           WHEN rate_limit_buckets.window_started_at <= now() - ($2::bigint * interval '1 millisecond')
             THEN 1
           ELSE LEAST(rate_limit_buckets.hits + 1, $3::integer)
         END,
         updated_at = now()
       RETURNING hits, window_started_at`,
      [keyHash, windowMs, limit + 1]
    );
    const row = rows[0];
    if (!row) throw new Error('rate_limit_no_result');

    cleanupCounter += 1;
    if (cleanupCounter >= 250) {
      cleanupCounter = 0;
      void query(`DELETE FROM rate_limit_buckets WHERE updated_at < now() - interval '2 days'`).catch(() => {});
    }

    const hits = Number(row.hits);
    const resetAt = new Date(row.window_started_at).getTime() + windowMs;
    const allowed = hits <= limit;
    return {
      allowed,
      remaining: Math.max(0, limit - hits),
      resetAt,
      retryAfterSec: allowed ? 0 : Math.max(1, Math.ceil((resetAt - Date.now()) / 1000)),
    };
  } catch (error) {
    // Do not log identifiers or block checkout solely because the shared store is unavailable.
    console.error('[rate-limit] shared backend unavailable; using per-instance fallback',
      error instanceof Error ? error.message : 'unknown');
    return checkRateLimit(rawKey, options);
  }
}
