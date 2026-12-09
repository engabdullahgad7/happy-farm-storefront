import { NextRequest, NextResponse } from "next/server";
import { deleteOrderRecord, clearOrderRecords } from "@/server/orderStore";
import { getSupabaseAdminClient, isSupabaseConfigured } from "@/lib/supabase";
import { isAdmin, sameOrigin } from "@/server/adminSession";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/**
 * Dashboard order cleanup.
 *
 * Two doors, because the log lives in two places: the browser's local copy is
 * cleared by the dashboard itself, and this endpoint clears the server copy so
 * a deleted order can never come back on the next refresh.
 *
 * Requires a signed admin session and a same-origin request.
 */

const NO_STORE = { "X-Robots-Tag": "noindex, nofollow", "Cache-Control": "no-store" };

export async function GET(request: NextRequest) {
  if (!isAdmin(request)) return NextResponse.json({ error: "unauthorized" }, { status: 401, headers: NO_STORE });
  // Lets the dashboard label the button honestly: 0 means nothing was stored
  // centrally, so only this device holds the order.
  return NextResponse.json(
    {
      centralStore: Boolean(getSupabaseAdminClient()) || isSupabaseConfigured(),
      ...NO_STORE,
    },
    { headers: NO_STORE }
  );
}

export async function POST(request: NextRequest) {
  if (!sameOrigin(request)) {
    return NextResponse.json({ error: "forbidden_origin" }, { status: 403, headers: NO_STORE });
  }
  if (!isAdmin(request)) {
    return NextResponse.json({ error: "unauthorized" }, { status: 401, headers: NO_STORE });
  }

  let body: { orderNumber?: string; all?: boolean };
  try {
    body = (await request.json()) as { orderNumber?: string; all?: boolean };
  } catch {
    return NextResponse.json({ error: "invalid_body" }, { status: 400, headers: NO_STORE });
  }

  try {
    if (body.all === true) {
      const removed = await clearOrderRecords();
      return NextResponse.json({ ok: true, removed }, { headers: NO_STORE });
    }
    if (!body.orderNumber) {
      return NextResponse.json({ error: "invalid_body" }, { status: 400, headers: NO_STORE });
    }
    const removed = await deleteOrderRecord(body.orderNumber);
    return NextResponse.json({ ok: true, removed }, { headers: NO_STORE });
  } catch (error) {
    console.error("[admin/orders/delete] failed", error);
    return NextResponse.json({ error: "delete_failed" }, { status: 500, headers: NO_STORE });
  }
}
