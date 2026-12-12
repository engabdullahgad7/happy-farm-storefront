import { createHash, timingSafeEqual } from "node:crypto";
import { NextRequest, NextResponse } from "next/server";
import { ADMIN_COOKIE, SESSION_SECONDS, isAdmin, makeAdminSession, sameOrigin } from "@/server/adminSession";
import {
  clearThrottle,
  checkThrottle,
  clientIp,
  isTerminalLock,
  registerFailure,
} from "@/server/loginThrottle";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
const NO_STORE = { "X-Robots-Tag": "noindex, nofollow", "Cache-Control": "no-store" };

/** The engineer the page hands control back to once the hardened lock trips. */
const SUPPORT_DISPLAY = "01153079081";
const SUPPORT_WA = "201153079081";
const SUPPORT_NAME = "المهندس عبدالله جاد";

function lockedResponse(retryAfterSeconds: number, terminal: boolean) {
  const minutes = Math.ceil(retryAfterSeconds / 60);
  const wait = minutes >= 2 ? `${minutes} دقيقة` : `${retryAfterSeconds} ثانية`;
  const error = terminal
    ? `تم إغلاق الصفحة للأمان بعد محاولات دخول خاطئة متكررة. للفتح مرة أخرى تواصل مع ${SUPPORT_NAME} على ${SUPPORT_DISPLAY}.`
    : `محاولات كثيرة. انتظر ${wait} قبل المحاولة مرة أخرى.`;
  return NextResponse.json(
    {
      error,
      retryAfterSeconds,
      locked: true,
      terminal,
      support: terminal ? { name: SUPPORT_NAME, phone: SUPPORT_DISPLAY, whatsapp: SUPPORT_WA } : null,
    },
    { status: 429, headers: { ...NO_STORE, "Retry-After": String(retryAfterSeconds) } }
  );
}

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
    return lockedResponse(verdict.retryAfterSeconds, isTerminalLock(ip));
  }

  let password: unknown;
  try { ({ password } = await req.json()); } catch { return NextResponse.json({ error: "invalid_body" }, { status: 400, headers: NO_STORE }); }
  if (typeof password !== "string" || password.length > 256 || !timingSafeEqual(createHash("sha256").update(password).digest(), createHash("sha256").update(expected).digest())) {
    const punished = registerFailure(ip);
    if (!punished.allowed && punished.retryAfterSeconds > 0) {
      return lockedResponse(punished.retryAfterSeconds, isTerminalLock(ip));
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
