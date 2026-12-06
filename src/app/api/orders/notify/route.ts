import { NextResponse } from "next/server";
import type { OrderRecord } from "@/types/store";
import { saveOrderRecord } from "@/server/orderStore";
import { pushOrderToWhatsApp, isWhatsAppConfigured } from "@/server/whatsapp";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/**
 * Receives a confirmed order from the storefront, logs it server-side and — when
 * the WhatsApp Cloud API is configured — pushes the invoice to the farm's
 * WhatsApp automatically so preparation can start without the customer sending
 * anything.
 */
export async function POST(request: Request) {
  let order: OrderRecord;

  try {
    const body = (await request.json()) as {
      order?: OrderRecord;
      invoiceDataUrl?: string;
    };
    if (!body?.order?.orderNumber || !Array.isArray(body.order.items)) {
      return NextResponse.json({ error: "invalid_order" }, { status: 400 });
    }
    order = body.order;

    await saveOrderRecord(order);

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
    console.error("[orders/notify] failed", error);
    return NextResponse.json({ error: "notify_failed" }, { status: 500 });
  }
}
