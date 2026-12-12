/**
 * Admin login throttle.
 *
 * Policy agreed with the owner (escalating, per client IP):
 *   1) 5 failed attempts            -> locked for 30 seconds
 *   2) then 3 further failures      -> locked for 15 minutes
 *   3) after that lock expires      -> the counter starts over at step 1
 *
 * A successful login wipes the record for that IP immediately.
 *
 * Storage is in-process memory. On Vercel a warm lambda keeps the state, and a
 * cold start clears it, so a determined attacker who lands on a fresh instance
 * can buy a few extra attempts. That trade-off is deliberate: it needs no extra
 * service, no schema, and no network round-trip on the login path. Passwords are
 * compared with a constant-time hash, so even the extra attempts stay expensive
 * to brute-force.
 */

/** Failures allowed in each stage before the lock is applied. */
const STAGES = [
  { maxFailures: 5, lockMs: 30_000 },
  { maxFailures: 3, lockMs: 15 * 60_000 },
] as const;

/** Forget an IP that has been quiet this long (keeps the Map from growing). */
const IDLE_FORGET_MS = 60 * 60_000;

type Bucket = {
  stage: number;
  failures: number;
  lockedUntil: number;
  seenAt: number;
};

const buckets = new Map<string, Bucket>();

function prune(now: number) {
  if (buckets.size < 500) return;
  for (const [key, bucket] of buckets) {
    const lockOver = bucket.lockedUntil <= now;
    if (lockOver && now - bucket.seenAt > IDLE_FORGET_MS) buckets.delete(key);
  }
}

export type ThrottleVerdict =
  | { allowed: true }
  | { allowed: false; retryAfterSeconds: number };

/** Called before checking a password: is this IP currently locked out? */
export function checkThrottle(ip: string): ThrottleVerdict {
  const now = Date.now();
  const bucket = buckets.get(ip);
  if (!bucket) return { allowed: true };

  bucket.seenAt = now;
  if (bucket.lockedUntil > now) {
    return {
      allowed: false,
      retryAfterSeconds: Math.max(1, Math.ceil((bucket.lockedUntil - now) / 1000)),
    };
  }

  // A lock just expired. Once the harshest stage has been served, the whole
  // escalation starts over from stage 1 for the next round.
  if (bucket.lockedUntil !== 0) {
    bucket.lockedUntil = 0;
    bucket.failures = 0;
    if (bucket.stage >= STAGES.length) bucket.stage = 0;
  }
  return { allowed: true };
}

/** Records a wrong password and returns the lock the client has just earned. */
export function registerFailure(ip: string): ThrottleVerdict {
  const now = Date.now();
  prune(now);

  const bucket = buckets.get(ip) ?? {
    stage: 0,
    failures: 0,
    lockedUntil: 0,
    seenAt: now,
  };
  bucket.seenAt = now;
  bucket.failures += 1;

  const { maxFailures, lockMs } = STAGES[Math.min(bucket.stage, STAGES.length - 1)];

  if (bucket.failures >= maxFailures) {
    // Advance to the next, harsher stage. Reaching STAGES.length means the
    // harshest lock was just served, so the next expiry resets to stage 1.
    bucket.stage += 1;
    bucket.failures = 0;
    bucket.lockedUntil = now + lockMs;
    buckets.set(ip, bucket);
    return { allowed: false, retryAfterSeconds: Math.ceil(lockMs / 1000) };
  }

  buckets.set(ip, bucket);
  return { allowed: false, retryAfterSeconds: 0 };
}

/** Clears the record after a correct password. */
export function clearThrottle(ip: string) {
  buckets.delete(ip);
}

/** How many attempts are left in the current stage. */
export function attemptsLeft(ip: string): number {
  const bucket = buckets.get(ip);
  if (!bucket) return STAGES[0].maxFailures;
  const { maxFailures } = STAGES[Math.min(bucket.stage, STAGES.length - 1)];
  return Math.max(0, maxFailures - bucket.failures);
}

/** Best-effort client IP behind Vercel's proxy. */
export function clientIp(req: Request): string {
  const forwarded = req.headers.get("x-forwarded-for");
  if (forwarded) {
    const first = forwarded.split(",")[0]?.trim();
    if (first) return first;
  }
  return req.headers.get("x-real-ip")?.trim() || "unknown";
}

/**
 * True while the client is serving the harshest lock (the 15-minute one).
 * The admin page uses this to close itself and hand control to the engineer
 * instead of offering another password box.
 */
export function isTerminalLock(ip: string): boolean {
  const bucket = buckets.get(ip);
  if (!bucket) return false;
  return bucket.lockedUntil > Date.now() && bucket.stage >= STAGES.length;
}
