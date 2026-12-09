import { createHash, timingSafeEqual } from "node:crypto";
import { NextRequest, NextResponse } from "next/server";
import { ADMIN_COOKIE, SESSION_SECONDS, isAdmin, makeAdminSession, sameOrigin } from "@/server/adminSession";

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
  let password: unknown;
  try { ({ password } = await req.json()); } catch { return NextResponse.json({ error: "invalid_body" }, { status: 400, headers: NO_STORE }); }
  if (typeof password !== "string" || password.length > 256 || !timingSafeEqual(createHash("sha256").update(password).digest(), createHash("sha256").update(expected).digest())) {
    return NextResponse.json({ error: "كلمة المرور غير صحيحة." }, { status: 401, headers: NO_STORE });
  }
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
