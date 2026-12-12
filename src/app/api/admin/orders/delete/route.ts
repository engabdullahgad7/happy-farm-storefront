import { NextRequest, NextResponse } from "next/server";
import {
  deleteOrderRecord,
  clearOrderRecords,
  listOrderRecords,
} from "@/server/orderStore";
import { isDatabaseConfigured } from "@/lib/db";
import { isAdmin, sameOrigin } from "@/server/adminSession";
import { recordActivity } from "@/server/activityLog";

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
      centralStore: isDatabaseConfigured(),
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

  let body: { orderNumber?: string; all?: boolean; confirm?: string };
  try {
    body = (await request.json()) as { orderNumber?: string; all?: boolean; confirm?: string };
  } catch {
    return NextResponse.json({ error: "invalid_body" }, { status: 400, headers: NO_STORE });
  }

  try {
    if (body.all === true) {
      // Wiping every order is the one action here that cannot be undone: the
      // free plan has no backups and no point-in-time restore. A signed admin
      // session and a same-origin check are not enough on their own — a stolen
      // session, or a stray request built with the right cookie, would empty
      // the shop's entire order log in one call.
      //
      // So it takes a typed confirmation the dashboard never sends by accident,
      // and the response says out loud how many rows were destroyed.
      if (body.confirm !== "DELETE ALL ORDERS") {
        const count = (await listOrderRecords()).length;
        return NextResponse.json(
          {
            error: "confirmation_required",
            detail: "Send { all: true, confirm: \"DELETE ALL ORDERS\" } to proceed.",
            wouldDelete: count,
          },
          { status: 428, headers: NO_STORE }
        );
      }
      const removed = await clearOrderRecords();
      console.warn(`[admin/orders/delete] wiped ${removed} orders on request`);
      // المسح الكلي أخطر فعل في اللوحة، فلازم يفضل له أثر بعد ما
      // البيانات نفسها تروح. السجل ده بيقول امتى وحصل إيه بالظبط.
      void recordActivity({
        actor: "admin",
        action: "orders.clear_all",
        entity: "orders",
        entityId: null,
        payload: { removed },
      });
      return NextResponse.json({ ok: true, removed }, { headers: NO_STORE });
    }
    if (!body.orderNumber) {
      return NextResponse.json({ error: "invalid_body" }, { status: 400, headers: NO_STORE });
    }
    const removed = await deleteOrderRecord(body.orderNumber);
    if (removed) {
      void recordActivity({
        actor: "admin",
        action: "order.deleted",
        entity: "orders",
        entityId: body.orderNumber,
      });
    }
    return NextResponse.json({ ok: true, removed }, { headers: NO_STORE });
  } catch (error) {
    console.error("[admin/orders/delete] failed", error);
    return NextResponse.json({ error: "delete_failed" }, { status: 500, headers: NO_STORE });
  }
}
