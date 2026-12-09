import { NextRequest, NextResponse } from "next/server";
import { isAdmin } from "@/server/adminSession";
import { listOrderRecords } from "@/server/orderStore";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/** Server-side order log for the farm's admin dashboard. */
export async function GET(request: NextRequest) {
  if (!isAdmin(request)) {
    return NextResponse.json({ error: "unauthorized" }, { status: 401, headers: { "Cache-Control": "no-store" } });
  }
  const orders = await listOrderRecords();
  return NextResponse.json({ orders: orders.slice(0, 100) }, { headers: { "Cache-Control": "no-store" } });
}
