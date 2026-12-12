import { createHash, timingSafeEqual } from "node:crypto";
import { NextRequest, NextResponse } from "next/server";
import { ADMIN_COOKIE, SESSION_SECONDS, isAdmin, makeAdminSession, sameOrigin } from "@/server/adminSession";
import {
  clearThrottle,
  checkThrottle,
  clientIp,
  registerFailure,
} from "@/server/loginThrottle";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
const NO_STORE = { "X-Robots-Tag": "noindex, nofollow", "Cache-Control": "no-store" };

export async function GET(req: NextRequest) {
  return NextResponse.json({ authenticated: isAdmin(req) }, { headers: NO_STORE });
}

export async function POST(req: NextRequest) {
  if (!sameOrigin(req)) return NextResponse.json({ error: "forbidden_origin" }, { status: 403, headers: NO_STORE });
  const expected = process.env.ADMIN_PASSCODE;
  const session = makeAdminSession();
  if (!expected || !session) return NextResponse.json({ error: "تسجيل الدخول غير مهيأ على الخادم." }, { status: 503, headers: NO_STORE });

  // Escalating lockout: 5 tries -> 30s, then 3 tries -> 15min.
  const ip = clientIp(req);
  const verdict = checkThrottle(ip);
  if (!verdict.allowed) {
    const minutes = Math.ceil(verdict.retryAfterSeconds / 60);
    const wait = minutes >= 2 ? `${minutes} دقيقة` : `${verdict.retryAfterSeconds} ثانية`;
    return NextResponse.json(
      { error: `محاولات كثيرة. انتظر ${wait} قبل المحاولة مرة أخرى.`, retryAfterSeconds: verdict.retryAfterSeconds },
      { status: 429, headers: { ...NO_STORE, "Retry-After": String(verdict.retryAfterSeconds) } }
    );
  }

  let password: unknown;
  try { ({ password } = await req.json()); } catch { return NextResponse.json({ error: "invalid_body" }, { status: 400, headers: NO_STORE }); }
  if (typeof password !== "string" || password.length > 256 || !timingSafeEqual(createHash("sha256").update(password).digest(), createHash("sha256").update(expected).digest())) {
    const punished = registerFailure(ip);
    if (!punished.allowed && punished.retryAfterSeconds > 0) {
      const minutes = Math.ceil(punished.retryAfterSeconds / 60);
      const wait = minutes >= 2 ? `${minutes} دقيقة` : `${punished.retryAfterSeconds} ثانية`;
      return NextResponse.json(
        { error: `محاولات كثيرة. انتظر ${wait} قبل المحاولة مرة أخرى.`, retryAfterSeconds: punished.retryAfterSeconds },
        { status: 429, headers: { ...NO_STORE, "Retry-After": String(punished.retryAfterSeconds) } }
      );
    }
    return NextResponse.json({ error: "كلمة المرور غير صحيحة." }, { status: 401, headers: NO_STORE });
  }
  clearThrottle(ip);
  const res = NextResponse.json({ authenticated: true }, { headers: NO_STORE });
  res.cookies.set(ADMIN_COOKIE, session, { httpOnly: true, sameSite: "strict", secure: process.env.NODE_ENV === "production", path: "/", maxAge: SESSION_SECONDS });
  return res;
}

export async function DELETE(req: NextRequest) {
  if (!sameOrigin(req)) return NextResponse.json({ error: "forbidden_origin" }, { status: 403, headers: NO_STORE });
  const res = NextResponse.json({ authenticated: false }, { headers: NO_STORE });
  res.cookies.set(ADMIN_COOKIE, "", { httpOnly: true, sameSite: "strict", secure: process.env.NODE_ENV === "production", path: "/", maxAge: 0 });
  return res;
}
