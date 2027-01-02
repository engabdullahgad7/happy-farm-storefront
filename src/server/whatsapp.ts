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
 *   WHATSAPP_GRAPH_VERSION    Graph API version (defaults to "v23.0")
 *
 * This module never logs the access token or the full message payload.
 */
const DEFAULT_GRAPH_VERSION = "v23.0";
const DEFAULT_TEMPLATE_NAME = "happy_farm_new_order";
const DEFAULT_TEMPLATE_LANG = "ar";
const MAX_PARAM_LENGTH = 900;
const GRAPH_TIMEOUT_MS = 10_000;

export interface GraphApiError {
  code?: number;
  error_subcode?: number;
  message?: string;
  type?: string;
  error_data?: {
    messaging_product?: string;
    details?: string;
  };
  fbtrace_id?: string;
}

export interface WhatsAppSendAttempt {
  channel: "template" | "text";
  ok: boolean;
  messageId?: string;
  httpStatus?: number;
  error?: GraphApiError;
}

export interface WhatsAppPushResult {
  channel: "media" | "template" | "text" | "skipped" | "failed";
  messageId?: string;
  detail?: string;
  attempts?: WhatsAppSendAttempt[];
}

function graphVersion(): string {
  const raw = (process.env.WHATSAPP_GRAPH_VERSION || DEFAULT_GRAPH_VERSION).trim();
  return /^v\d+\.\d+$/.test(raw) ? raw : DEFAULT_GRAPH_VERSION;
}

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
    process.env.WHATSAPP_TOKEN?.trim() &&
      process.env.WHATSAPP_PHONE_NUMBER_ID?.trim() &&
      getRecipient()
  );
}

function messagesEndpoint(): string {
  const phoneNumberId = (process.env.WHATSAPP_PHONE_NUMBER_ID || "").trim();
  return `https://graph.facebook.com/${graphVersion()}/${phoneNumberId}/messages`;
}

/**
 * Meta rejects template parameters containing newlines, tabs, repeated spaces,
 * empty values, or oversized strings (Errors 132012 / 132018 / 131009).
 * Truncation is code-point safe so Arabic text / emoji are not split mid-character.
 */
function sanitizeTemplateParam(
  value: unknown,
  fallback = "لا يوجد",
  maxLen = MAX_PARAM_LENGTH
): string {
  const clean = (input: string): string =>
    input
      .replace(/[\r\n\t]+/g, " - ")
      .replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g, "")
      .replace(/\s{2,}/g, " ")
      .trim();

  const cleaned = clean(String(value ?? "")) || clean(String(fallback)) || "لا يوجد";
  const chars = Array.from(cleaned);
  if (chars.length <= maxLen) return cleaned;
  const budget = Math.max(1, maxLen - 1);
  return `${chars.slice(0, budget).join("").trimEnd()}…`;
}

function formatItemsList(order: OrderRecord, separator: string): string {
  const items = order.items ?? [];
  if (!items.length) return "لا توجد أصناف";

  return items
    .map((item) => {
      const pack =
        typeof item.weightKg === "number" && item.weightKg > 0
          ? `${item.weightKg} كجم`
          : item.kind === "bundle"
            ? "باقة"
            : "عبوة";
      const quantity = `${item.quantity} × ${pack}`;
      const cutting = (item.variantSummaryAr ?? "")
        .replace(/^[^•]*•\s*/, "")
        .trim();
      const butcherNote = item.butcherNote?.trim()
        ? `ملاحظة: ${item.butcherNote.trim()}`
        : "";
      const net =
        typeof item.unitPriceEgp === "number"
          ? formatEGP(item.unitPriceEgp * item.quantity)
          : "بسعر اليوم";
      return [
        `${item.nameAr} — ${quantity}`,
        cutting ? `(${cutting})` : "",
        butcherNote,
        net,
      ]
        .filter(Boolean)
        .join(" — ");
    })
    .join(separator);
}

function formatTotalSummary(order: OrderRecord): string {
  const delivery = !order.deliveryFeeEgp
    ? "شحن مجاني"
    : `شحن: ${formatEGP(order.deliveryFeeEgp)}`;
  const totalLabel = order.hasMarketRateItems ? "إجمالي تقديري" : "الإجمالي";
  return `${totalLabel}: ${formatEGP(order.totalEgp)} (فرعي: ${formatEGP(order.subtotalEgp)} | ${delivery})`;
}

function buildPlainTextCaption(order: OrderRecord): string {
  const phoneLine = order.secondaryPhone
    ? `${order.phone} / ${order.secondaryPhone}`
    : order.phone;
  const delivery = !order.deliveryFeeEgp
    ? "شحن مبرد مجاني"
    : `التوصيل المبرد: ${formatEGP(order.deliveryFeeEgp)}`;
  const totalLabel = order.hasMarketRateItems ? "الإجمالي التقديري" : "الإجمالي";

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
    `${totalLabel}: ${formatEGP(order.totalEgp)}`,
    order.hasMarketRateItems
      ? "ملاحظة: بعض الأصناف بسعر اليوم وسيتم تأكيد سعرها النهائي قبل التجهيز."
      : "",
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
 * Sends one Cloud API message with a bounded timeout. Returns a structured
 * attempt result instead of throwing so a WhatsApp blip can never fail a saved
 * customer order. Logs contain only order number, channel, HTTP status and Meta
 * error metadata — never the token or customer payload.
 */
async function postMessage(
  payload: Record<string, unknown>,
  orderNumber: string
): Promise<WhatsAppSendAttempt> {
  const channel = payload.type === "template" ? "template" : "text";
  try {
    const res = await fetch(messagesEndpoint(), {
      method: "POST",
      headers: {
        Authorization: `Bearer ${process.env.WHATSAPP_TOKEN}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify(payload),
      signal: AbortSignal.timeout(GRAPH_TIMEOUT_MS),
    });

    const raw = await res.text();
    let json: { messages?: Array<{ id?: string }>; error?: GraphApiError } = {};
    try {
      json = raw ? (JSON.parse(raw) as typeof json) : {};
    } catch {
      const error: GraphApiError = {
        message: "non_json_response",
        error_data: { details: raw.slice(0, 200) },
      };
      console.error("[whatsapp] send failed", {
        orderNumber,
        channel,
        httpStatus: res.status,
        error,
      });
      return { channel, ok: false, httpStatus: res.status, error };
    }

    if (!res.ok || json.error) {
      const error = json.error ?? { message: `http_${res.status}` };
      console.error("[whatsapp] send failed", {
        orderNumber,
        channel,
        httpStatus: res.status,
        code: error.code,
        details: error.error_data?.details,
        fbtrace_id: error.fbtrace_id,
      });
      return { channel, ok: false, httpStatus: res.status, error };
    }

    const messageId = json.messages?.[0]?.id;
    if (!messageId) {
      const error: GraphApiError = { message: "missing_message_id" };
      console.error("[whatsapp] send failed", { orderNumber, channel, error });
      return { channel, ok: false, httpStatus: res.status, error };
    }

    console.log("[whatsapp] send accepted", {
      orderNumber,
      channel,
      httpStatus: res.status,
      messageId,
    });
    return { channel, ok: true, messageId, httpStatus: res.status };
  } catch (error) {
    const graphError: GraphApiError = {
      message: error instanceof Error ? error.message : "network_error",
    };
    console.error("[whatsapp] send threw", {
      orderNumber,
      channel,
      error: graphError.message,
    });
    return { channel, ok: false, error: graphError };
  }
}

/**
 * Pushes the full written order invoice (text-only, no image upload) to the
 * farm's WhatsApp so preparation can start immediately.
 *
 * `options` is kept optional for backward compatibility with existing callers,
 * but image upload/link delivery is intentionally not used by the current
 * text-only Utility template flow.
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
    console.error("[whatsapp] push threw, order still saved", {
      orderNumber: order.orderNumber,
      error: error instanceof Error ? error.message : "unknown",
    });
    return { channel: "failed", detail: "exception while notifying" };
  }
}

async function pushOrderUnsafe(order: OrderRecord): Promise<WhatsAppPushResult> {
  const to = getRecipient();
  const templateName = (process.env.WHATSAPP_TEMPLATE_NAME || DEFAULT_TEMPLATE_NAME).trim();
  const templateLang = (process.env.WHATSAPP_TEMPLATE_LANG || DEFAULT_TEMPLATE_LANG).trim();

  if (!/^[a-z0-9_]+$/.test(templateName)) {
    return {
      channel: "failed",
      detail: "invalid_template_name",
      attempts: [],
    };
  }

  // 1) Approved text-only Utility template (8 variables) — works outside the 24h window.
  const templateAttempt = await postMessage(
    {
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
    },
    order.orderNumber
  );
  if (templateAttempt.ok && templateAttempt.messageId) {
    return {
      channel: "template",
      messageId: templateAttempt.messageId,
      attempts: [templateAttempt],
    };
  }

  // 2) Fallback: plain text message (only succeeds inside an open 24h service window).
  const textAttempt = await postMessage(
    {
      messaging_product: "whatsapp",
      recipient_type: "individual",
      to,
      type: "text",
      text: { preview_url: true, body: buildPlainTextCaption(order) },
    },
    order.orderNumber
  );
  if (textAttempt.ok && textAttempt.messageId) {
    return {
      channel: "text",
      messageId: textAttempt.messageId,
      attempts: [templateAttempt, textAttempt],
    };
  }

  return {
    channel: "failed",
    detail: "Meta rejected template and text messages",
    attempts: [templateAttempt, textAttempt],
  };
}
