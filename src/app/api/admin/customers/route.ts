import { NextRequest, NextResponse } from "next/server";
import { isAdmin } from "@/server/adminSession";
import { getCustomerProfile, listCustomers } from "@/server/customerDirectory";
import { isDatabaseConfigured } from "@/lib/db";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const NO_STORE = {
  "Cache-Control": "no-store",
  "X-Robots-Tag": "noindex, nofollow",
} as const;

/** Authenticated CRM directory; full order data is returned only for one selected phone. */
export async function GET(request: NextRequest) {
  if (!isAdmin(request)) {
    return NextResponse.json({ error: "unauthorized" }, { status: 401, headers: NO_STORE });
  }
  if (!isDatabaseConfigured()) {
    return NextResponse.json({ error: "database_required" }, { status: 503, headers: NO_STORE });
  }

  try {
    const phone = request.nextUrl.searchParams.get("phone")?.trim();
    if (phone) {
      const profile = await getCustomerProfile(phone);
      if (!profile) {
        return NextResponse.json({ error: "customer_not_found" }, { status: 404, headers: NO_STORE });
      }
      return NextResponse.json(profile, { headers: NO_STORE });
    }

    const parsedPage = Number(request.nextUrl.searchParams.get("page"));
    const page = Number.isSafeInteger(parsedPage)
      ? Math.max(1, Math.min(100_000, parsedPage))
      : 1;
    const search = request.nextUrl.searchParams.get("q") ?? "";
    const result = await listCustomers({
      search,
      limit: 50,
      offset: (page - 1) * 50,
    });
    return NextResponse.json({ ...result, page, pageSize: 50 }, { headers: NO_STORE });
  } catch (error) {
    console.error("[api/admin/customers] read failed", error);
    return NextResponse.json({ error: "customer_directory_unavailable" }, { status: 503, headers: NO_STORE });
  }
}
