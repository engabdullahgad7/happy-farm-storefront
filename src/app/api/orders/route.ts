import { NextResponse } from "next/server";
import { listOrderRecords } from "@/server/orderStore";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/** Server-side order log for the farm's admin dashboard. */
export async function GET(request: Request) {
  const supplied = request.headers.get("x-hf-admin-key") || "";
  const expected = process.env.HF_ADMIN_KEY;
  // When no key is configured the local dashboard feed stays open.
  if (expected && supplied !== expected) {
    return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  }
  const orders = await listOrderRecords();
  return NextResponse.json({ orders: orders.slice(0, 100) });
}
