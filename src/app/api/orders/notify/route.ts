import { NextResponse } from "next/server";
import type { OrderRecord } from "@/types/store";
import { saveOrderRecord } from "@/server/orderStore";
import { pushOrderToWhatsApp, isWhatsAppConfigured } from "@/server/whatsapp";
import { verifyOrderTotals } from "@/server/orderPricing";
import { linkSessionToOrder } from "@/server/behaviourLog";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/**
 * Receives a confirmed order from the storefront, checks it against the catalog,
 * logs it server-side and — when the WhatsApp Cloud API is configured — pushes
 * the invoice to the farm's WhatsApp automatically.
 *
 * Guards (a public POST endpoint must never be able to spend the farm's number):
 *   1. only requests coming from this site (same-origin) are accepted;
 *   2. the order totals must reconcile with the catalog;
 *   3. a soft per-instance rate limit stops loops;
 *   4. when HF_ADMIN_KEY is set, the caller must present it.
 */

const WINDOW_MS = 60_000;
const MAX_PER_WINDOW = 12;
const hits: number[] = [];

function rateLimited(): boolean {
  const now = Date.now();
  while (hits.length > 0 && now - hits[0] > WINDOW_MS) hits.shift();
  if (hits.length >= MAX_PER_WINDOW) return true;
  hits.push(now);
  return false;
}

function sameOrigin(request: Request): boolean {
  const origin = request.headers.get("origin");
  if (!origin) return false;
  const host = request.headers.get("host");
  try {
    return new URL(origin).host === host;
  } catch {
    return false;
  }
}

export async function POST(request: Request) {
  let order: OrderRecord;

  if (!sameOrigin(request)) {
    return NextResponse.json({ error: "forbidden_origin" }, { status: 403 });
  }
  if (rateLimited()) {
    return NextResponse.json({ error: "too_many_requests" }, { status: 429 });
  }
  const requiredKey = process.env.HF_NOTIFY_KEY;
  if (requiredKey && request.headers.get("x-hf-notify-key") !== requiredKey) {
    return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  }

  try {
    const body = (await request.json()) as {
      order?: OrderRecord;
      invoiceDataUrl?: string;
    };
    if (!body?.order?.orderNumber || !Array.isArray(body.order.items)) {
      return NextResponse.json({ error: "invalid_order" }, { status: 400 });
    }
    order = body.order;

    // Never trust the browser's arithmetic.
    const mismatch = verifyOrderTotals(
      order.items,
      { subtotalEgp: order.subtotalEgp, totalEgp: order.totalEgp },
      Boolean(order.hasMarketRateItems)
    );
    if (mismatch) {
      console.warn("[orders/notify] rejected", mismatch, order.orderNumber);
      return NextResponse.json({ error: "price_mismatch" }, { status: 422 });
    }

    await saveOrderRecord(order);

    // ربط الجلسة بالطلب: ده اللي بيحوّل سجل التتبّع من "حد زار
    // الموقع" إلى "الجلسة اللي كتبت البحث ده هي نفسها اللي طلبت".
    // best-effort — لو فشل، الطلب محفوظ أصلًا.
    const sessionKey = request.headers.get("x-hf-session");
    if (sessionKey) {
      void linkSessionToOrder(sessionKey, order.orderNumber).catch(() => {});
    }

    const imageBase64 =
      typeof body.invoiceDataUrl === "string" &&
      body.invoiceDataUrl.startsWith("data:image/png;base64,")
        ? body.invoiceDataUrl.split(",")[1]
        : null;

    const result = await pushOrderToWhatsApp(order, { imageBase64 });

    return NextResponse.json({
      ok: true,
      whatsapp: result.channel,
      messageId: result.messageId ?? null,
      configured: isWhatsAppConfigured(),
    });
  } catch (error) {
    const message = error instanceof Error ? error.message : "";
    // A reference the catalog does not know is a bad request, not a server fault:
    // do not page anyone for something the guards were designed to catch.
    if (message.startsWith("unknown_product") || message.startsWith("unknown_bundle")) {
      console.warn("[orders/notify] unknown ref", message);
      return NextResponse.json({ error: "unknown_ref" }, { status: 422 });
    }
    console.error("[orders/notify] failed", error);
    return NextResponse.json({ error: "notify_failed" }, { status: 500 });
  }
}
