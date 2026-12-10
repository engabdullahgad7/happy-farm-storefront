import type { OrderRecord } from "@/types/store";
import { formatEGP } from "@/lib/format";

/**
 * WhatsApp Cloud API delivery for order details as text.
 *
 * Required env vars (Vercel → Project → Settings → Environment Variables):
 *   WHATSAPP_TOKEN            Permanent System User token from Meta
 *   WHATSAPP_PHONE_NUMBER_ID  The farm's WhatsApp Business phone number ID
 *   WHATSAPP_RECIPIENT        Farm number in international format, e.g. 201153079081
 *   WHATSAPP_GRAPH_VERSION    Graph API version, defaults to v21.0
 */
const GRAPH_VERSION = process.env.WHATSAPP_GRAPH_VERSION || "v21.0";

export function isWhatsAppConfigured(): boolean {
  return Boolean(
    process.env.WHATSAPP_TOKEN &&
      process.env.WHATSAPP_PHONE_NUMBER_ID &&
      process.env.WHATSAPP_RECIPIENT
  );
}

function endpoints() {
  const base = `https://graph.facebook.com/${GRAPH_VERSION}`;
  return {
    upload: `${base}/${process.env.WHATSAPP_PHONE_NUMBER_ID}/media`,
    messages: `${base}/${process.env.WHATSAPP_PHONE_NUMBER_ID}/messages`,
  };
}

function orderCaption(order: OrderRecord): string {
  // The butcher prepares from this message: every line must carry the weight
  // (or pack count) and the cutting note, exactly as the customer chose it.
  const items = order.items
    .map((item) => {
      const weight =
        typeof item.weightKg === "number"
          ? `${item.weightKg} كجم`
          : `${item.quantity} ${item.kind === "bundle" ? "بوكس" : "عبوة"}`;
      const cutting = item.variantSummaryAr.replace(/^[^•]*•\s*/, "").trim();
      const net = item.unitPriceEgp !== null ? formatEGP(item.unitPriceEgp * item.quantity) : "بسعر اليوم";
      return `• ${item.nameAr} — ${weight}${cutting ? ` • ${cutting}` : ""} — ${net}`;
    })
    .join("\n");
  const delivery =
    order.deliveryFeeEgp === 0
      ? "شحن مبرد مجاني"
      : `التوصيل المبرد: ${formatEGP(order.deliveryFeeEgp)}`;
  return [
    `طلب جديد — HAPPY FARM`,
    `رقم الطلب: ${order.orderNumber}`,
    `العميل: ${order.customerName} — ${order.phone}`,
    `المنطقة: ${order.zoneNameAr}`,
    `العنوان: ${order.address}`,
    order.locationUrl ? `الموقع: ${order.locationUrl}` : "",
    `الدفع: ${order.paymentLabelAr}`,
    ``,
    items,
    ``,
    `المجموع الفرعي: ${formatEGP(order.subtotalEgp)}`,
    delivery,
    `الإجمالي: ${formatEGP(order.totalEgp)}`,
    order.notes ? `ملاحظات: ${order.notes}` : "",
  ]
    .filter((line) => line !== "")
    .join("\n");
}

async function postMessage(payload: Record<string, unknown>) {
  const { messages } = endpoints();
  const res = await fetch(messages, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${process.env.WHATSAPP_TOKEN}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify(payload),
  });
  const json = (await res.json()) as {
    messages?: Array<{ id: string }>;
    error?: unknown;
  };
  if (!res.ok || json.error) {
    console.error("[whatsapp] send failed", json.error ?? json);
    return null;
  }
  return json.messages?.[0]?.id ?? null;
}

export interface WhatsAppPushResult {
  channel: "text" | "skipped" | "failed";
  messageId?: string;
  detail?: string;
}

/** Send order details as text. Meta must permit the message in this conversation. */
export async function pushOrderToWhatsApp(order: OrderRecord): Promise<WhatsAppPushResult> {
  if (!isWhatsAppConfigured()) {
    return { channel: "skipped", detail: "WhatsApp Cloud API is not configured" };
  }

  const id = await postMessage({
    messaging_product: "whatsapp",
    recipient_type: "individual",
    to: process.env.WHATSAPP_RECIPIENT as string,
    type: "text",
    text: { preview_url: false, body: orderCaption(order) },
  });
  return id ? { channel: "text", messageId: id } : { channel: "failed", detail: "Meta rejected the text message" };
}
