import { NextRequest, NextResponse } from "next/server";
import type { OrderStatus } from "@/types/store";
import { isAdmin, sameOrigin } from "@/server/adminSession";
import { isPersistentStorage } from "@/lib/db";
import { getOrderRecord, setOrderStatus } from "@/server/orderStore";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const NO_STORE = { "Cache-Control": "no-store", "X-Robots-Tag": "noindex, nofollow" };
export async function GET(
  request: NextRequest,
  context: { params: Promise<{ orderNumber: string }> }
) {
  if (!isAdmin(request)) {
    return NextResponse.json({ error: "unauthorized" }, { status: 401, headers: NO_STORE });
  }
  const { orderNumber } = await context.params;
  try {
    const order = await getOrderRecord(orderNumber);
    if (!order) {
      return NextResponse.json({ error: "order_not_found" }, { status: 404, headers: NO_STORE });
    }
    return NextResponse.json({ order }, { headers: NO_STORE });
  } catch (error) {
    console.error("[api/admin/orders/detail] read failed", error);
    return NextResponse.json({ error: "order_unavailable" }, { status: 503, headers: NO_STORE });
  }
}

const VALID_STATUSES: OrderStatus[] = [
  "pending_confirmation",
  "confirmed",
  "preparing",
  "delivered",
];

export async function PATCH(
  request: NextRequest,
  context: { params: Promise<{ orderNumber: string }> }
) {
  if (!isAdmin(request)) {
    return NextResponse.json({ error: "unauthorized" }, { status: 401, headers: NO_STORE });
  }
  if (!sameOrigin(request)) {
    return NextResponse.json({ error: "bad_origin" }, { status: 403, headers: NO_STORE });
  }

  const { orderNumber } = await context.params;
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "bad_json" }, { status: 400, headers: NO_STORE });
  }
  const status = (body as { status?: unknown } | null)?.status;
  if (typeof status !== "string" || !VALID_STATUSES.includes(status as OrderStatus)) {
    return NextResponse.json({ error: "invalid_status" }, { status: 400, headers: NO_STORE });
  }

  try {
    const updated = await setOrderStatus(orderNumber, status as OrderStatus);
    if (!updated) {
      return NextResponse.json({ error: "order_not_found" }, { status: 404, headers: NO_STORE });
    }
    return NextResponse.json({ ok: true, persistent: isPersistentStorage() }, { headers: NO_STORE });
  } catch (error) {
    console.error("[api/admin/orders/status] update failed", error);
    return NextResponse.json({ error: "status_update_failed" }, { status: 503, headers: NO_STORE });
  }
}
