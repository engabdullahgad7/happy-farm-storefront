import crypto from "node:crypto";
import { NextRequest, NextResponse } from "next/server";

const ALLOWED_META_EVENTS = new Set([
  "PageView",
  "ViewContent",
  "AddToCart",
  "InitiateCheckout",
  "Purchase",
  "Lead",
  "Search",
]);

/**
 * Production-ready Meta Conversions API (CAPI) endpoint with event_id deduplication.
 * Automatically activates when NEXT_PUBLIC_META_PIXEL_ID & META_CAPI_ACCESS_TOKEN
 * are configured in Vercel / .env.local. Gracefully no-ops before ad launch.
 */
export async function POST(req: NextRequest) {
  const pixelId = process.env.NEXT_PUBLIC_META_PIXEL_ID;
  const accessToken = process.env.META_CAPI_ACCESS_TOKEN;

  if (!pixelId || !accessToken) {
    return NextResponse.json({ ok: true, skipped: true });
  }

  try {
    const body = (await req.json()) as {
      eventName?: string;
      eventId?: string;
      eventSourceUrl?: string;
      customData?: Record<string, unknown>;
      phone?: string;
    };

    if (!body.eventName || !ALLOWED_META_EVENTS.has(body.eventName)) {
      return NextResponse.json(
        { error: "Invalid or unsupported eventName" },
        { status: 400 }
      );
    }

    const clientIp =
      req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() || undefined;
    const userAgent = req.headers.get("user-agent") || undefined;

    const userData: Record<string, unknown> = {
      client_ip_address: clientIp,
      client_user_agent: userAgent,
    };

    if (body.phone) {
      const normalized = body.phone.replace(/\D/g, "");
      if (normalized) {
        userData.ph = [
          crypto.createHash("sha256").update(normalized).digest("hex"),
        ];
      }
    }

    const payload = {
      data: [
        {
          event_name: body.eventName,
          event_time: Math.floor(Date.now() / 1000),
          event_id: body.eventId,
          action_source: "website",
          event_source_url: body.eventSourceUrl,
          user_data: userData,
          custom_data: {
            currency: "EGP",
            ...(body.customData || {}),
          },
        },
      ],
    };

    const fbRes = await fetch(
      `https://graph.facebook.com/v20.0/${pixelId}/events?access_token=${encodeURIComponent(
        accessToken
      )}`,
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
        signal: AbortSignal.timeout(5000),
      }
    );

    if (!fbRes.ok) {
      return NextResponse.json(
        { ok: false, status: fbRes.status },
        { status: 202 }
      );
    }

    return NextResponse.json({ ok: true, sent: true });
  } catch {
    return NextResponse.json({ ok: false }, { status: 202 });
  }
}
