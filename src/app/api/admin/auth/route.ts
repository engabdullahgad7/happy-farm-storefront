import crypto from "node:crypto";
import { NextRequest, NextResponse } from "next/server";

const COOKIE_NAME = "hf_admin_session";
const SESSION_MAX_AGE_SECONDS = 60 * 60 * 8; // 8 hours
const MAX_FAILED_ATTEMPTS = 5;
const LOCKOUT_MS = 5 * 60 * 1000; // 5 minutes

// Server-only brute-force guard (in-memory per runtime instance)
const attemptTracker = new Map<string, { count: number; lockedUntil: number }>();

function getExpectedPasscode(): string {
  // Server-only env var (NEVER prefixed with NEXT_PUBLIC_ so never leaked to client JS)
  return process.env.ADMIN_PASSCODE || "HF#Farm@2026!Secure";
}

function getSigningSecret(): string {
  return (
    process.env.ADMIN_SESSION_SECRET ||
    crypto
      .createHash("sha256")
      .update(`happy-farm-session:${getExpectedPasscode()}`)
      .digest("hex")
  );
}

function signToken(issuedAt: number): string {
  const payload = String(issuedAt);
  const sig = crypto
    .createHmac("sha256", getSigningSecret())
    .update(payload)
    .digest("hex");
  return `${payload}.${sig}`;
}

function verifyToken(token: string | undefined): boolean {
  if (!token || !token.includes(".")) return false;
  const [payload, providedSig] = token.split(".");
  if (!payload || !providedSig) return false;
  const issuedAt = Number(payload);
  if (!Number.isFinite(issuedAt)) return false;
  if (Date.now() - issuedAt > SESSION_MAX_AGE_SECONDS * 1000) return false;

  const expectedSig = crypto
    .createHmac("sha256", getSigningSecret())
    .update(payload)
    .digest("hex");

  const a = Buffer.from(providedSig, "utf8");
  const b = Buffer.from(expectedSig, "utf8");
  if (a.length !== b.length) return false;
  return crypto.timingSafeEqual(a, b);
}

function getClientIp(req: NextRequest): string {
  const forwarded = req.headers.get("x-forwarded-for");
  if (forwarded) return forwarded.split(",")[0].trim();
  return req.headers.get("x-real-ip") || "unknown";
}

function isSecureRequest(req: NextRequest): boolean {
  const forwardedProto = req.headers.get("x-forwarded-proto");
  if (forwardedProto) {
    return forwardedProto.split(",")[0].trim() === "https";
  }
  return req.nextUrl.protocol === "https:";
}

function pruneExpiredAttempts(now: number) {
  if (attemptTracker.size < 200) return;
  for (const [key, entry] of attemptTracker.entries()) {
    if (entry.lockedUntil > 0 && entry.lockedUntil <= now) {
      attemptTracker.delete(key);
    }
  }
}

export async function GET(req: NextRequest) {
  const token = req.cookies.get(COOKIE_NAME)?.value;
  return NextResponse.json(
    { authenticated: verifyToken(token) },
    { headers: { "X-Robots-Tag": "noindex, nofollow" } }
  );
}

export async function POST(req: NextRequest) {
  const ip = getClientIp(req);
  const now = Date.now();
  pruneExpiredAttempts(now);
  const record = attemptTracker.get(ip);

  if (record && record.lockedUntil > now) {
    const remainingSec = Math.ceil((record.lockedUntil - now) / 1000);
    return NextResponse.json(
      {
        error: `تم إيقاف المحاولات مؤقتاً لأسباب أمنية. حاول مرة أخرى بعد ${remainingSec} ثانية.`,
      },
      { status: 429, headers: { "X-Robots-Tag": "noindex, nofollow" } }
    );
  }

  let body: { password?: unknown };
  try {
    body = (await req.json()) as { password?: unknown };
  } catch {
    return NextResponse.json(
      { error: "طلب غير صالح." },
      { status: 400, headers: { "X-Robots-Tag": "noindex, nofollow" } }
    );
  }

  const submitted = typeof body.password === "string" ? body.password.trim() : "";
  const expected = getExpectedPasscode();

  const submittedHash = crypto.createHash("sha256").update(submitted).digest();
  const expectedHash = crypto.createHash("sha256").update(expected).digest();
  const isValid =
    submitted.length > 0 && crypto.timingSafeEqual(submittedHash, expectedHash);

  if (!isValid) {
    const nextCount = (record?.count ?? 0) + 1;
    attemptTracker.set(ip, {
      count: nextCount,
      lockedUntil: nextCount >= MAX_FAILED_ATTEMPTS ? now + LOCKOUT_MS : 0,
    });
    return NextResponse.json(
      { error: "بيانات الدخول غير صحيحة." },
      { status: 401, headers: { "X-Robots-Tag": "noindex, nofollow" } }
    );
  }

  // Reset failed counter on success
  attemptTracker.delete(ip);

  const secureCookie = isSecureRequest(req);
  const response = NextResponse.json(
    { authenticated: true },
    { headers: { "X-Robots-Tag": "noindex, nofollow" } }
  );
  response.cookies.set({
    name: COOKIE_NAME,
    value: signToken(now),
    httpOnly: true,
    sameSite: "strict",
    secure: secureCookie,
    path: "/",
    maxAge: SESSION_MAX_AGE_SECONDS,
  });
  return response;
}

export async function DELETE(req: NextRequest) {
  const secureCookie = isSecureRequest(req);
  const response = NextResponse.json(
    { authenticated: false },
    { headers: { "X-Robots-Tag": "noindex, nofollow" } }
  );
  response.cookies.set({
    name: COOKIE_NAME,
    value: "",
    httpOnly: true,
    sameSite: "strict",
    secure: secureCookie,
    path: "/",
    maxAge: 0,
  });
  return response;
}
