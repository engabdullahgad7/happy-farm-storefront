import { NextResponse } from "next/server";
import type { OrderRecord } from "@/types/store";
import { saveOrderRecord } from "@/server/orderStore";
import { pushOrderToWhatsApp, isWhatsAppConfigured } from "@/server/whatsapp";
import { verifyOrderTotals } from "@/server/orderPricing";
import { linkSessionToOrder } from "@/server/behaviourLog";
import { guardOrderSubmission } from "@/server/orderGuard";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
// Bound the whole notify invocation (DB save + up to two Graph API calls).
// Hobby default is higher, but an explicit cap prevents runaway requests.
export const maxDuration = 60;

/**
 * Receives a confirmed order from the storefront, checks it against the catalog,
 * logs it server-side and — when the WhatsApp Cloud API is configured — pushes
 * the invoice to the farm's WhatsApp automatically.
 *
 * Guards (a public POST endpoint must never be able to spend the farm's number):
 *   1. only requests coming from this site (same-origin) are accepted;
 *   2. an overall request cap protects JSON parsing; the order itself is capped at 16 KB;
 *   3. the anti-bot guard validates honeypot, form time, Egyptian phone and rate limits;
 *   4. the order totals must reconcile with the catalog;
 *   5. a soft per-instance rate limit stops loops.
 *
 * Note: a browser-facing endpoint cannot keep a shared secret, so the previous
 * optional HF_NOTIFY_KEY header check was removed. Same-origin + anti-bot +
 * catalog price guards are the public checkout protection. Server-to-server
 * callers should use a separate authenticated route if needed.
 */

const WINDOW_MS = 60_000;
const MAX_PER_WINDOW = 12;
const MAX_NOTIFY_BODY_BYTES = 2 * 1024 * 1024;
const hits: number[] = [];

type NotifyBody = {
  order?: OrderRecord;
  website?: string | null;
  formStartedAt?: number | string | null;
  turnstileToken?: string | null;
};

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

/** Reads the request body with an actual byte cap, including chunked requests. */
async function readLimitedBody(request: Request): Promise<string | null> {
  const declaredLength = Number(request.headers.get("content-length"));
  if (Number.isFinite(declaredLength) && declaredLength > MAX_NOTIFY_BODY_BYTES) {
    return null;
  }

  const reader = request.body?.getReader();
  if (!reader) return "";

  const chunks: Uint8Array[] = [];
  let totalBytes = 0;
  try {
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      totalBytes += value.byteLength;
      if (totalBytes > MAX_NOTIFY_BODY_BYTES) {
        await reader.cancel();
        return null;
      }
      chunks.push(value);
    }
  } finally {
    reader.releaseLock();
  }

  const body = new Uint8Array(totalBytes);
  let offset = 0;
  for (const chunk of chunks) {
    body.set(chunk, offset);
    offset += chunk.byteLength;
  }
  return new TextDecoder().decode(body);
}

export async function POST(request: Request) {
  if (!sameOrigin(request)) {
    return NextResponse.json({ error: "forbidden_origin" }, { status: 403 });
  }
  if (rateLimited()) {
    return NextResponse.json({ error: "too_many_requests" }, { status: 429 });
  }
  let body: NotifyBody;
  try {
    const rawBody = await readLimitedBody(request);
    if (rawBody === null) {
      return NextResponse.json({ error: "payload_too_large" }, { status: 413 });
    }
    body = JSON.parse(rawBody) as NotifyBody;
  } catch {
    return NextResponse.json({ error: "invalid_json" }, { status: 400 });
  }

  if (!body?.order?.orderNumber || !Array.isArray(body.order.items)) {
    return NextResponse.json({ error: "invalid_order" }, { status: 400 });
  }

  const orderSizeBytes = new TextEncoder().encode(JSON.stringify(body.order)).byteLength;
  const guard = await guardOrderSubmission({
    headers: request.headers,
    payloadSizeBytes: orderSizeBytes,
    phone: body.order.phone,
    honeypot: body.website,
    formStartedAt: body.formStartedAt,
    turnstileToken: body.turnstileToken,
  });
  if (!guard.ok) {
    return NextResponse.json(
      { error: guard.message, code: guard.code },
      {
        status: guard.status,
        headers: guard.retryAfterSec
          ? { "Retry-After": String(guard.retryAfterSec) }
          : undefined,
      }
    );
  }

  const order: OrderRecord = {
    ...body.order,
    phone: guard.normalizedPhone ?? body.order.phone,
  };

  try {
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

    // The current WhatsApp flow is text-only. Do not accept or forward an
    // invoice image payload here; the browser still renders a manual invoice
    // image for the customer-facing WhatsApp button.
    const result = await pushOrderToWhatsApp(order);
    const notificationAccepted =
      (result.channel === "template" || result.channel === "text") &&
      Boolean(result.messageId);

    console.log("[orders/notify] notification result", {
      orderNumber: order.orderNumber,
      channel: result.channel,
      accepted: notificationAccepted,
      messageId: result.messageId ?? null,
      attempts: (result.attempts ?? []).map((attempt) => ({
        channel: attempt.channel,
        ok: attempt.ok,
        httpStatus: attempt.httpStatus,
        code: attempt.error?.code,
        details: attempt.error?.error_data?.details,
      })),
    });

    return NextResponse.json({
      // `ok` now means the WhatsApp notification was accepted by Meta.
      // `orderSaved` is the authoritative signal that the order was persisted.
      ok: notificationAccepted,
      orderSaved: true,
      whatsapp: result.channel,
      messageId: result.messageId ?? null,
      configured: isWhatsAppConfigured(),
      notificationErrors: (result.attempts ?? [])
        .filter((attempt) => !attempt.ok)
        .map((attempt) => ({
          channel: attempt.channel,
          httpStatus: attempt.httpStatus,
          code: attempt.error?.code,
          message: attempt.error?.message,
          details: attempt.error?.error_data?.details,
        })),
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
