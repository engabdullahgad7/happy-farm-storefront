import { NextRequest, NextResponse } from "next/server";
import { isAdmin } from "@/server/adminSession";
import { updateDailyPoultryBoard, updateProductPriceAndStock } from "@/services/admin";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const NO_STORE = { "Cache-Control": "no-store" } as const;

/**
 * Price / availability writes from the admin dashboard.
 *
 * These used to be called straight from the browser, which meant the browser
 * had to import the Postgres layer. It now posts here instead, so the
 * connection string never approaches the client and `pg` stays server-only.
 *
 * Body shapes:
 *   { kind: "poultry", updates: [{ id, priceEgp, inStock }] }
 *   { kind: "product", productId, priceEgp, inStock }
 */
export async function POST(request: NextRequest) {
  if (!isAdmin(request)) {
    return NextResponse.json({ error: "unauthorized" }, { status: 401, headers: NO_STORE });
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "bad_json" }, { status: 400, headers: NO_STORE });
  }

  const payload = body as Record<string, unknown>;

  try {
    if (payload?.kind === "poultry") {
      const updates = Array.isArray(payload.updates) ? payload.updates : [];
      const clean = updates
        .map((u) => u as Record<string, unknown>)
        .filter((u) => typeof u.id === "string")
        .map((u) => ({
          id: u.id as string,
          priceEgp: typeof u.priceEgp === "number" ? u.priceEgp : null,
          inStock: u.inStock === true,
        }));
      if (clean.length === 0) {
        return NextResponse.json({ error: "no_updates" }, { status: 400, headers: NO_STORE });
      }
      const result = await updateDailyPoultryBoard(clean);
      return NextResponse.json(result, { headers: NO_STORE });
    }

    if (payload?.kind === "product") {
      const productId = typeof payload.productId === "string" ? payload.productId : null;
      if (!productId) {
        return NextResponse.json({ error: "no_product" }, { status: 400, headers: NO_STORE });
      }
      const result = await updateProductPriceAndStock(
        productId,
        typeof payload.priceEgp === "number" ? payload.priceEgp : null,
        payload.inStock === true
      );
      return NextResponse.json(result, { headers: NO_STORE });
    }

    return NextResponse.json({ error: "unknown_kind" }, { status: 400, headers: NO_STORE });
  } catch (error) {
    const code = error instanceof Error ? error.message : "write_failed";
    if (code === "database_not_configured") {
      return NextResponse.json({ error: code }, { status: 503, headers: NO_STORE });
    }
    if (["unknown_product", "invalid_price", "invalid_stock"].includes(code)) {
      return NextResponse.json({ error: code }, { status: 400, headers: NO_STORE });
    }
    console.error("[api/admin/catalog] write failed", error);
    return NextResponse.json({ error: "write_failed" }, { status: 503, headers: NO_STORE });
  }
}
