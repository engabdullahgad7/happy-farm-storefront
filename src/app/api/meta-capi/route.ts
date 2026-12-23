import { NextRequest, NextResponse } from "next/server";
import { POLICY_VERSION } from "@/components/analytics/consent";
import { hasValidAnalyticsConsent, isSameOriginRequest } from "@/server/consentToken";
import { checkRateLimitShared, getClientIp } from "@/server/rateLimit";

const ALLOWED_META_EVENTS = new Set([
  "PageView",
  "ViewContent",
  "AddToCart",
  "InitiateCheckout",
  "Purchase",
  "Lead",
  "Search",
]);
const MAX_BODY_BYTES = 32 * 1024;
const NO_STORE = { "Cache-Control": "no-store", "X-Robots-Tag": "noindex, nofollow" };

async function readLimitedText(request: Request): Promise<string | null> {
  const declared = Number(request.headers.get("content-length"));
  if (Number.isFinite(declared) && declared > MAX_BODY_BYTES) return null;
  const reader = request.body?.getReader();
  if (!reader) return "";
  const chunks: Uint8Array[] = [];
  let total = 0;
  try {
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      total += value.byteLength;
      if (total > MAX_BODY_BYTES) {
        await reader.cancel();
        return null;
      }
      chunks.push(value);
    }
  } finally {
    reader.releaseLock();
  }
  const bytes = new Uint8Array(total);
  let offset = 0;
  for (const chunk of chunks) {
    bytes.set(chunk, offset);
    offset += chunk.byteLength;
  }
  return new TextDecoder().decode(bytes);
}

/** Meta CAPI is disabled unless both configuration and a signed consent receipt exist. */
export async function POST(req: NextRequest) {
  if (!isSameOriginRequest(req)) {
    return NextResponse.json({ error: "forbidden_origin" }, { status: 403, headers: NO_STORE });
  }
  if (!hasValidAnalyticsConsent(req, POLICY_VERSION)) {
    return NextResponse.json({ error: "consent_required" }, { status: 403, headers: NO_STORE });
  }

  const pixelId = process.env.NEXT_PUBLIC_META_PIXEL_ID;
  const accessToken = process.env.META_CAPI_ACCESS_TOKEN;
  if (!pixelId || !accessToken) {
    return NextResponse.json({ ok: true, skipped: true }, { headers: NO_STORE });
  }
  const limit = await checkRateLimitShared(getClientIp(req.headers), {
    limit: 120,
    windowMs: 10 * 60 * 1000,
    namespace: "meta-capi-ip",
  });
  if (!limit.allowed) {
    return NextResponse.json(
      { error: "too_many_requests" },
      { status: 429, headers: { ...NO_STORE, "Retry-After": String(limit.retryAfterSec) } }
    );
  }

  let body: {
    eventName?: unknown;
    eventId?: unknown;
    eventSourceUrl?: unknown;
    customData?: unknown;
  };
  try {
    const raw = await readLimitedText(req);
    if (raw === null) {
      return NextResponse.json({ error: "payload_too_large" }, { status: 413, headers: NO_STORE });
    }
    body = JSON.parse(raw) as typeof body;
  } catch {
    return NextResponse.json({ error: "invalid_body" }, { status: 400, headers: NO_STORE });
  }

  if (typeof body.eventName !== "string" || !ALLOWED_META_EVENTS.has(body.eventName)) {
    return NextResponse.json({ error: "invalid_event" }, { status: 400, headers: NO_STORE });
  }
  const eventId = typeof body.eventId === "string" ? body.eventId.slice(0, 128) : undefined;
  const inputCustom = body.customData && typeof body.customData === "object" && !Array.isArray(body.customData)
    ? body.customData as Record<string, unknown>
    : {};
  const customData: Record<string, unknown> = {};
  if (typeof inputCustom.content_name === "string") customData.content_name = inputCustom.content_name.slice(0, 120);
  if (Array.isArray(inputCustom.content_ids)) {
    customData.content_ids = inputCustom.content_ids
      .filter((value): value is string => typeof value === "string")
      .slice(0, 20)
      .map((value) => value.slice(0, 100));
  }
  if (inputCustom.content_type === "product" || inputCustom.content_type === "product_group") {
    customData.content_type = inputCustom.content_type;
  }
  if (typeof inputCustom.value === "number" && Number.isFinite(inputCustom.value) && inputCustom.value >= 0 && inputCustom.value <= 10_000_000) {
    customData.value = inputCustom.value;
  }
  if (inputCustom.currency === "EGP") customData.currency = "EGP";
  if (typeof inputCustom.num_items === "number" && Number.isInteger(inputCustom.num_items) && inputCustom.num_items >= 0 && inputCustom.num_items <= 500) {
    customData.num_items = inputCustom.num_items;
  }
  const eventSourceUrl = typeof body.eventSourceUrl === "string" ? body.eventSourceUrl : req.nextUrl.origin;
  let sourceUrl: URL;
  try {
    sourceUrl = new URL(eventSourceUrl);
  } catch {
    return NextResponse.json({ error: "invalid_source_url" }, { status: 400, headers: NO_STORE });
  }
  if (sourceUrl.origin !== req.nextUrl.origin) {
    return NextResponse.json({ error: "invalid_source_url" }, { status: 400, headers: NO_STORE });
  }

  const clientIp = req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() || undefined;
  const userAgent = req.headers.get("user-agent") || undefined;
  const payload = {
    data: [{
      event_name: body.eventName,
      event_time: Math.floor(Date.now() / 1000),
      ...(eventId ? { event_id: eventId } : {}),
      action_source: "website",
      event_source_url: sourceUrl.toString(),
      user_data: {
        client_ip_address: clientIp,
        client_user_agent: userAgent,
      },
      custom_data: { currency: "EGP", ...customData },
    }],
  };

  try {
    const fbRes = await fetch(
      `https://graph.facebook.com/v20.0/${pixelId}/events?access_token=${encodeURIComponent(accessToken)}`,
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
        signal: AbortSignal.timeout(5000),
      }
    );
    if (!fbRes.ok) return NextResponse.json({ ok: false, status: fbRes.status }, { status: 202, headers: NO_STORE });
    return NextResponse.json({ ok: true, sent: true }, { headers: NO_STORE });
  } catch {
    return NextResponse.json({ ok: false }, { status: 202, headers: NO_STORE });
  }
}
