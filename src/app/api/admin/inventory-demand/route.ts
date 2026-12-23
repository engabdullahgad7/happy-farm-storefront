import { NextRequest, NextResponse } from "next/server";
import { isAdmin } from "@/server/adminSession";
import { buildOrderDemand } from "@/server/orderDemand";
import { isDatabaseConfigured } from "@/lib/db";
import type { DemandStatusFilter } from "@/types/inventory";
import type { OrderStatus } from "@/types/store";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const NO_STORE = { "Cache-Control": "no-store", "X-Robots-Tag": "noindex, nofollow" };
const STATUSES = new Set<string>([
  "open",
  "all",
  "pending_confirmation",
  "confirmed",
  "preparing",
  "delivered",
]);

function validDate(value: string | null): value is string | null {
  if (value === null || value === "") return true;
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const parsed = new Date(`${value}T00:00:00.000Z`);
  return !Number.isNaN(parsed.getTime()) && parsed.toISOString().slice(0, 10) === value;
}

export async function GET(request: NextRequest) {
  if (!isAdmin(request)) {
    return NextResponse.json({ error: "unauthorized" }, { status: 401, headers: NO_STORE });
  }

  const params = request.nextUrl.searchParams;
  const rawStatus = params.get("status") ?? "open";
  const startDate = params.get("from");
  const endDate = params.get("to");
  if (!STATUSES.has(rawStatus) || !validDate(startDate) || !validDate(endDate)) {
    return NextResponse.json({ error: "invalid_filters" }, { status: 400, headers: NO_STORE });
  }
  if (startDate && endDate && startDate > endDate) {
    return NextResponse.json({ error: "invalid_date_range" }, { status: 400, headers: NO_STORE });
  }

  try {
    const report = await buildOrderDemand({
      status: rawStatus as DemandStatusFilter,
      startDate: startDate || null,
      endDate: endDate || null,
    });
    return NextResponse.json({ ...report, persistent: isDatabaseConfigured() }, { headers: NO_STORE });
  } catch (error) {
    console.error("[api/admin/inventory-demand] report failed", error);
    return NextResponse.json({ error: "inventory_report_unavailable" }, { status: 503, headers: NO_STORE });
  }
}
