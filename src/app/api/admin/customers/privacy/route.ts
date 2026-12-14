import { NextRequest, NextResponse } from "next/server";
import { isAdmin, sameOrigin } from "@/server/adminSession";
import { isDatabaseConfigured } from "@/lib/db";
import { exportCustomerData, deleteCustomerData } from "@/server/customerPrivacy";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/**
 * حقوق صاحب البيانات — البند ١٦ (أطوّر).
 *
 * GET  ?phone=...   → تصدير كل حاجة محفوظة عن العميل (حق الوصول)
 * POST { phone, reason } → حذف الهوية من الطلبات وحذف العميل (حق الحذف)
 *
 * محمي بجلسة أدمن + نفس المصدر، ومبيسجّلش رقم الموبايل كامل في السجل.
 */

const NO_STORE = { "X-Robots-Tag": "noindex, nofollow", "Cache-Control": "no-store" };

export async function GET(request: NextRequest) {
  if (!isAdmin(request)) {
    return NextResponse.json({ error: "unauthorized" }, { status: 401, headers: NO_STORE });
  }
  if (!isDatabaseConfigured()) {
    return NextResponse.json({ error: "no_database" }, { status: 503, headers: NO_STORE });
  }
  const phone = request.nextUrl.searchParams.get("phone")?.trim();
  if (!phone) {
    return NextResponse.json({ error: "phone_required" }, { status: 400, headers: NO_STORE });
  }
  const data = await exportCustomerData(phone);
  return NextResponse.json(data, { headers: NO_STORE });
}

export async function POST(request: NextRequest) {
  if (!isAdmin(request)) {
    return NextResponse.json({ error: "unauthorized" }, { status: 401, headers: NO_STORE });
  }
  if (!sameOrigin(request)) {
    return NextResponse.json({ error: "bad_origin" }, { status: 403, headers: NO_STORE });
  }
  if (!isDatabaseConfigured()) {
    return NextResponse.json({ error: "no_database" }, { status: 503, headers: NO_STORE });
  }

  const body = (await request.json().catch(() => null)) as
    | { phone?: string; reason?: string }
    | null;
  const phone = body?.phone?.trim();
  if (!phone) {
    return NextResponse.json({ error: "phone_required" }, { status: 400, headers: NO_STORE });
  }

  const result = await deleteCustomerData(phone, "admin", body?.reason?.trim());
  return NextResponse.json(result, { headers: NO_STORE });
}
