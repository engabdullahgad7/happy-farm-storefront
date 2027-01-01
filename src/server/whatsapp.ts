import type { OrderRecord } from "@/types/store";
import { formatEGP } from "@/lib/format";

/**
 * WhatsApp Cloud API delivery (text-only Utility template with 8 variables).
 *
 * Required env vars (Vercel -> Project -> Settings -> Environment Variables):
 *   WHATSAPP_TOKEN            Permanent System User token from Meta
 *   WHATSAPP_PHONE_NUMBER_ID  Sender phone number ID (e.g. 1451864214681561)
 *   WHATSAPP_RECIPIENT        Farm number in international format, e.g. 201153079081
 *
 * Optional env vars:
 *   WHATSAPP_TEMPLATE_NAME    Approved Utility template name (defaults to "happy_farm_new_order")
 *   WHATSAPP_TEMPLATE_LANG    Template language code (defaults to "ar")
 *   WHATSAPP_GRAPH_VERSION    Graph API version (defaults to "v23.0"; v21.0 retires Jan 21, 2027)
 */
const GRAPH_VERSION = process.env.WHATSAPP_GRAPH_VERSION || "v23.0";
const DEFAULT_TEMPLATE_NAME = "happy_farm_new_order";
const DEFAULT_TEMPLATE_LANG = "ar";
const MAX_PARAM_LENGTH = 900;

function getRecipient(): string {
  const raw =
    process.env.WHATSAPP_RECIPIENT || process.env.HAPPY_FARM_RECEIVER_PHONE || "";
  const digits = raw.replace(/\D/g, "");
  // Convert Egyptian local format (01XXXXXXXXX) to international (201XXXXXXXXX)
  if (digits.length === 11 && digits.startsWith("01")) {
    return `2${digits}`;
  }
  return digits;
}

export function isWhatsAppConfigured(): boolean {
  return Boolean(
    process.env.WHATSAPP_TOKEN &&
      process.env.WHATSAPP_PHONE_NUMBER_ID &&
      getRecipient()
  );
}

function messagesEndpoint(): string {
  return `https://graph.facebook.com/${GRAPH_VERSION}/${process.env.WHATSAPP_PHONE_NUMBER_ID}/messages`;
}

/**
 * Meta rejects template parameters containing newlines, tabs, 4+ consecutive
 * spaces, empty values, or oversized strings (Errors 132012 / 132018 / 131009).
 */
function sanitizeTemplateParam(
  value: unknown,
  fallback = "لا يوجد",
  maxLen = MAX_PARAM_LENGTH
): string {
  const cleaned = String(value ?? "")
    .replace(/[\r\n\t]+/g, " - ")
    .replace(/\s{2,}/g, " ")
    .trim();

  if (!cleaned) return fallback;
  if (cleaned.length <= maxLen) return cleaned;
  return `${cleaned.slice(0, maxLen - 3).trim()}...`;
}

function formatItemsList(order: OrderRecord, separator: string): string {
  const items = order.items ?? [];
  if (!items.length) return "لا توجد أصناف";

  return items
    .map((item) => {
      const weight =
        typeof item.weightKg === "number"
          ? `${item.weightKg} كجم`
          : `${item.quantity} ${item.kind === "bundle" ? "باقة" : "عبوة"}`;
      const cutting = (item.variantSummaryAr ?? "")
        .replace(/^[^•]*•\s*/, "")
        .trim();
      const net =
        typeof item.unitPriceEgp === "number"
          ? formatEGP(item.unitPriceEgp * item.quantity)
          : "بسعر اليوم";
      return `${item.nameAr} — ${weight}${cutting ? ` (${cutting})` : ""} — ${net}`;
    })
    .join(separator);
}

function formatTotalSummary(order: OrderRecord): string {
  const delivery = !order.deliveryFeeEgp
    ? "شحن مجاني"
    : `شحن: ${formatEGP(order.deliveryFeeEgp)}`;
  return `${formatEGP(order.totalEgp)} (فرعي: ${formatEGP(order.subtotalEgp)} | ${delivery})`;
}

function buildPlainTextCaption(order: OrderRecord): string {
  const phoneLine = order.secondaryPhone
    ? `${order.phone} / ${order.secondaryPhone}`
    : order.phone;
  const delivery = !order.deliveryFeeEgp
    ? "شحن مبرد مجاني"
    : `التوصيل المبرد: ${formatEGP(order.deliveryFeeEgp)}`;

  return [
    `طلب جديد — HAPPY FARM`,
    `رقم الطلب: ${order.orderNumber}`,
    `العميل: ${order.customerName} — ${phoneLine}`,
    `المنطقة: ${order.zoneNameAr ?? "—"}`,
    `العنوان: ${order.address ?? "—"}`,
    order.locationUrl ? `الموقع: ${order.locationUrl}` : "",
    `الدفع: ${order.paymentLabelAr ?? "—"}`,
    ``,
    formatItemsList(order, "\n• ").replace(/^/, "• "),
    ``,
    `المجموع الفرعي: ${formatEGP(order.subtotalEgp)}`,
    delivery,
    `الإجمالي: ${formatEGP(order.totalEgp)}`,
    order.notes ? `ملاحظات: ${order.notes}` : "",
  ]
    .filter((line) => line !== "")
    .join("\n");
}

function buildTemplateParameters(order: OrderRecord) {
  const phone = order.secondaryPhone
    ? `${order.phone} / ${order.secondaryPhone}`
    : order.phone;

  const fullAddress = [
    order.zoneNameAr,
    order.address,
    order.locationUrl ? `رابط الموقع: ${order.locationUrl}` : "",
  ]
    .filter(Boolean)
    .join(" - ");

  return [
    { type: "text", text: sanitizeTemplateParam(order.orderNumber, "بدون رقم", 100) },
    { type: "text", text: sanitizeTemplateParam(order.customerName, "عميل", 150) },
    { type: "text", text: sanitizeTemplateParam(phone, "غير متاح", 100) },
    { type: "text", text: sanitizeTemplateParam(fullAddress, "غير محدد", 300) },
    { type: "text", text: sanitizeTemplateParam(order.paymentLabelAr, "الدفع عند الاستلام", 120) },
    { type: "text", text: sanitizeTemplateParam(formatItemsList(order, " | "), "لا توجد أصناف", 900) },
    { type: "text", text: sanitizeTemplateParam(formatTotalSummary(order), formatEGP(order.totalEgp), 200) },
    { type: "text", text: sanitizeTemplateParam(order.notes, "لا توجد ملاحظات", 300) },
  ];
}

/**
 * Sends one Cloud API message. Returns the message id, or null on any failure.
 * Never throws so a WhatsApp blip can never fail a saved customer order.
 */
async function postMessage(
  payload: Record<string, unknown>
): Promise<string | null> {
  try {
    const res = await fetch(messagesEndpoint(), {
      method: "POST",
      headers: {
        Authorization: `Bearer ${process.env.WHATSAPP_TOKEN}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify(payload),
    });

    const raw = await res.text();
    let json: { messages?: Array<{ id: string }>; error?: unknown } = {};
    try {
      json = raw ? (JSON.parse(raw) as typeof json) : {};
    } catch {
      console.error("[whatsapp] non-JSON response", res.status, raw.slice(0, 200));
      return null;
    }

    if (!res.ok || json.error) {
      console.error("[whatsapp] send failed", res.status, json.error ?? json);
      return null;
    }
    return json.messages?.[0]?.id ?? null;
  } catch (error) {
    console.error("[whatsapp] send threw", error);
    return null;
  }
}

export interface WhatsAppPushResult {
  channel: "media" | "template" | "text" | "skipped" | "failed";
  messageId?: string;
  detail?: string;
}

/**
 * Pushes the full written order invoice (text-only, no image upload) to the
 * farm's WhatsApp so preparation can start immediately.
 *
 * `options` is kept optional for backward compatibility with existing callers.
 */
export async function pushOrderToWhatsApp(
  order: OrderRecord,
  _options?: { imageLink?: string | null; imageBase64?: string | null }
): Promise<WhatsAppPushResult> {
  if (!isWhatsAppConfigured()) {
    return { channel: "skipped", detail: "WhatsApp Cloud API is not configured" };
  }

  try {
    return await pushOrderUnsafe(order);
  } catch (error) {
    console.error("[whatsapp] push threw, order still saved", error);
    return { channel: "failed", detail: "exception while notifying" };
  }
}

async function pushOrderUnsafe(order: OrderRecord): Promise<WhatsAppPushResult> {
  const to = getRecipient();
  const templateName = process.env.WHATSAPP_TEMPLATE_NAME || DEFAULT_TEMPLATE_NAME;
  const templateLang = process.env.WHATSAPP_TEMPLATE_LANG || DEFAULT_TEMPLATE_LANG;

  // 1) Approved text-only Utility template (8 variables) — works outside the 24h window.
  const templateId = await postMessage({
    messaging_product: "whatsapp",
    to,
    type: "template",
    template: {
      name: templateName,
      language: { code: templateLang },
      components: [
        {
          type: "body",
          parameters: buildTemplateParameters(order),
        },
      ],
    },
  });
  if (templateId) return { channel: "template", messageId: templateId };

  // 2) Fallback: plain text message (only succeeds inside an open 24h service window).
  const textId = await postMessage({
    messaging_product: "whatsapp",
    recipient_type: "individual",
    to,
    type: "text",
    text: { preview_url: true, body: buildPlainTextCaption(order) },
  });
  if (textId) return { channel: "text", messageId: textId };

  return { channel: "failed", detail: "Meta rejected template and text messages" };
}
