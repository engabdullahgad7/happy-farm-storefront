import type { OrderRecord } from "@/types/store";
import { formatEGP } from "@/lib/format";

/**
 * WhatsApp Cloud API delivery for the order invoice image.
 *
 * Required env vars (Vercel → Project → Settings → Environment Variables):
 *   WHATSAPP_TOKEN            Permanent System User token from Meta
 *   WHATSAPP_PHONE_NUMBER_ID  The farm's WhatsApp Business phone number ID
 *   WHATSAPP_RECIPIENT        Farm number in international format, e.g. 201153079081
 *   WHATSAPP_TEMPLATE_NAME    Approved Utility template (optional)
 *   WHATSAPP_TEMPLATE_LANG    Template language, defaults to "ar"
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
  const items = (order.items ?? [])
    .map((item) => {
      const weight =
        typeof item.weightKg === "number"
          ? `${item.weightKg} كجم`
          : `${item.quantity} ${item.kind === "bundle" ? "بوكس" : "عبوة"}`;
      // `variantSummaryAr` is optional on older records; a missing field here
      // used to throw before the message was even built.
      const cutting = (item.variantSummaryAr ?? "").replace(/^[^•]*•\s*/, "").trim();
      const net =
        typeof item.unitPriceEgp === "number"
          ? formatEGP(item.unitPriceEgp * item.quantity)
          : "بسعر اليوم";
      return `• ${item.nameAr} — ${weight}${cutting ? ` • ${cutting}` : ""} — ${net}`;
    })
    .join("\n");
  const delivery =
    !order.deliveryFeeEgp
      ? "شحن مبرد مجاني"
      : `التوصيل المبرد: ${formatEGP(order.deliveryFeeEgp)}`;
  return [
    `طلب جديد — HAPPY FARM`,
    `رقم الطلب: ${order.orderNumber}`,
    `العميل: ${order.customerName} — ${order.phone}`,
    `المنطقة: ${order.zoneNameAr ?? "—"}`,
    `العنوان: ${order.address ?? "—"}`,
    order.locationUrl ? `الموقع: ${order.locationUrl}` : "",
    `الدفع: ${order.paymentLabelAr ?? "—"}`,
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

async function uploadInvoiceImage(pngBase64: string): Promise<string | null> {
  const { upload } = endpoints();
  try {
    const form = new FormData();
    form.append("messaging_product", "whatsapp");
    form.append("type", "image/png");
    const bytes = Buffer.from(pngBase64, "base64");
    form.append(
      "file",
      new Blob([new Uint8Array(bytes)], { type: "image/png" }),
      "happy-farm-invoice.png"
    );

    const res = await fetch(upload, {
      method: "POST",
      headers: { Authorization: `Bearer ${process.env.WHATSAPP_TOKEN}` },
      body: form,
    });
    const json = (await res.json()) as { id?: string; error?: unknown };
    if (!res.ok || !json.id) {
      console.error("[whatsapp] media upload failed", json.error ?? json);
      return null;
    }
    return json.id;
  } catch (error) {
    console.error("[whatsapp] media upload threw", error);
    return null;
  }
}

/**
 * Sends one Cloud API message. Returns the message id, or null on any failure.
 *
 * This must never throw. It used to: `fetch` and `res.json()` were awaited
 * without a guard, so a network blip — or a non-JSON error body from Meta,
 * which happens on 5xx and on retired Graph API versions — threw out of
 * `pushOrderToWhatsApp` and straight into the order route's catch block. The
 * order was already saved by then, but the shopper got a 500 and reasonably
 * concluded the order had failed. A notification can fail; the order must not.
 */
async function postMessage(payload: Record<string, unknown>) {
  try {
    const { messages } = endpoints();
    const res = await fetch(messages, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${process.env.WHATSAPP_TOKEN}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify(payload),
    });

    // Read as text first: a retired Graph version answers with HTML or an empty
    // body, and res.json() would throw on both.
    const raw = await res.text();
    let json: { messages?: Array<{ id: string }>; error?: unknown } = {};
    try {
      json = raw ? (JSON.parse(raw) as typeof json) : {};
    } catch {
      console.error(
        "[whatsapp] non-JSON response",
        res.status,
        raw.slice(0, 200)
      );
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
 * Pushes the invoice to the farm's WhatsApp so preparation can start at once.
 *
 * `link` is a public URL for the invoice image (when we managed to store it).
 * Inside an open 24h customer service window we can send the raw image; outside
 * it Meta only accepts an approved template, so we fall back to that.
 */
export async function pushOrderToWhatsApp(
  order: OrderRecord,
  options: { imageLink?: string | null; imageBase64?: string | null }
): Promise<WhatsAppPushResult> {
  if (!isWhatsAppConfigured()) {
    return { channel: "skipped", detail: "WhatsApp Cloud API is not configured" };
  }

  // ONE last defence: nothing in a notification is worth losing an order over.
  // Every branch below should already fail softly; this makes it structural so
  // a future edit cannot reintroduce a thrown error on the order path.
  try {
    return await pushOrderUnsafe(order, options);
  } catch (error) {
    console.error("[whatsapp] push threw, order still saved", error);
    return { channel: "failed", detail: "exception while notifying" };
  }
}

async function pushOrderUnsafe(
  order: OrderRecord,
  options: { imageLink?: string | null; imageBase64?: string | null }
): Promise<WhatsAppPushResult> {
  const to = process.env.WHATSAPP_RECIPIENT as string;
  const caption = orderCaption(order);

  // 1) Public image link → plain image message (allowed inside the 24h window).
  if (options.imageLink) {
    const id = await postMessage({
      messaging_product: "whatsapp",
      recipient_type: "individual",
      to,
      type: "image",
      image: { link: options.imageLink, caption },
    });
    if (id) return { channel: "media", messageId: id };
  }

  // 2) Uploaded media id → same image message, no public URL needed.
  if (options.imageBase64) {
    const mediaId = await uploadInvoiceImage(options.imageBase64);
    if (mediaId) {
      const id = await postMessage({
        messaging_product: "whatsapp",
        recipient_type: "individual",
        to,
        type: "image",
        image: { id: mediaId, caption },
      });
      if (id) return { channel: "media", messageId: id };
    }
  }

  // 3) Approved Utility template (works outside the 24h window).
  //    With WHATSAPP_TEMPLATE_HEADER_IMAGE=1 the template must be created with
  //    an IMAGE header, and the invoice picture rides along with it.
  const templateName = process.env.WHATSAPP_TEMPLATE_NAME;
  if (templateName) {
    const uploadedId = options.imageBase64
      ? await uploadInvoiceImage(options.imageBase64)
      : null;
    const bodyParameters = [
      { type: "text", text: order.orderNumber },
      { type: "text", text: order.customerName },
      { type: "text", text: formatEGP(order.totalEgp) },
    ];
    const components: Array<Record<string, unknown>> = [];
    if (process.env.WHATSAPP_TEMPLATE_HEADER_IMAGE === "1" && uploadedId) {
      components.push({
        type: "header",
        parameters: [{ type: "image", image: { id: uploadedId } }],
      });
    }
    components.push({ type: "body", parameters: bodyParameters });

    const id = await postMessage({
      messaging_product: "whatsapp",
      to,
      type: "template",
      template: {
        name: templateName,
        language: { code: process.env.WHATSAPP_TEMPLATE_LANG || "ar" },
        components,
      },
    });
    if (id) return { channel: "template", messageId: id };
  }

  // 4) Plain text message (still fires a notification on the farm's phone).
  const id = await postMessage({
    messaging_product: "whatsapp",
    recipient_type: "individual",
    to,
    type: "text",
    text: { preview_url: true, body: caption },
  });
  if (id) return { channel: "text", messageId: id };

  return { channel: "failed", detail: "Meta rejected every message type" };
}
