import { NextRequest, NextResponse } from "next/server";
import { isAdmin } from "@/server/adminSession";
import { listOrderPageRecords } from "@/server/orderStore";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/** Server-side order log for the farm's admin dashboard. */
export async function GET(request: NextRequest) {
  const noStore = { "Cache-Control": "no-store", "X-Robots-Tag": "noindex, nofollow" };
  if (!isAdmin(request)) {
    return NextResponse.json({ error: "unauthorized" }, { status: 401, headers: noStore });
  }
  const rawPage = Number(request.nextUrl.searchParams.get("page"));
  const page = Number.isSafeInteger(rawPage) ? Math.max(1, Math.min(100_000, rawPage)) : 1;
  try {
    const result = await listOrderPageRecords(page, 50);
    return NextResponse.json({ ...result, page, pageSize: 50 }, { headers: noStore });
  } catch (error) {
    console.error("[api/orders] list failed", error);
    return NextResponse.json({ error: "orders_unavailable" }, { status: 503, headers: noStore });
  }
}
