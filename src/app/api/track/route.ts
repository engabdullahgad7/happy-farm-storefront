import { NextRequest, NextResponse } from "next/server";
import {
  markFormAbandoned,
  recordEvent,
  recordFormField,
  recordSearch,
  upsertSession,
} from "@/server/behaviourLog";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/**
 * نقطة الاستقبال الواحدة لكل التتبّع.
 *
 * مسار واحد بدل عشرة: البنية بتفضل مفهومة، ولو الإرسال بيتقفل يوم من
 * الأيام بيتقفل في مكان واحد.
 *
 * ⚠ تجارب — مش إطلاق تجاري. راجع `src/server/behaviourLog.ts`.
 *
 * مبدأ التصميم: التتبّع مايوقفش الموقع. أي فشل هنا بيرجع 200 ومعاه
 * `ok:false` — المستخدم مش مسؤول عن مشاكل السجلات.
 */

const NO_STORE = { "Cache-Control": "no-store" };
const MAX_BATCH = 40;

const EVENTS = new Set([
  "page_view",
  "page_leave",
  "product_view",
  "add_to_cart",
  "remove_from_cart",
  "cart_view",
  "checkout_start",
  "checkout_submit",
  "order_created",
  "search",
  "search_click",
  "click",
  "scroll",
  "form_field",
  "form_abandon",
  "rage_click",
  "outbound_link",
  "error",
  "session_start",
  "visibility",
]);

interface TrackEvent {
  event: string;
  path?: string;
  label?: string;
  valueNum?: number;
  valueText?: string;
  x?: number;
  y?: number;
  scrollPct?: number;
  durationMs?: number;
  meta?: unknown;
}

interface TrackBody {
  sessionKey?: string;
  session?: {
    device?: string;
    os?: string;
    browser?: string;
    language?: string;
    timezone?: string;
    screen?: string;
    viewport?: string;
    referrer?: string;
    landingPath?: string;
    utmSource?: string;
    utmMedium?: string;
    utmCampaign?: string;
  };
  events?: TrackEvent[];
  searches?: { query: string; results: number; clickedRef?: string; path?: string }[];
  formFields?: {
    formId: string;
    fieldName: string;
    value: string | null;
    edits?: number;
    path?: string;
  }[];
  formAbandoned?: string[];
}

/** IP الحقيقي من رؤوس Vercel — اللي جاي من المتصفح مش موثوق. */
function clientIp(request: NextRequest): string | null {
  const forwarded = request.headers.get("x-forwarded-for");
  if (forwarded) return forwarded.split(",")[0].trim().slice(0, 64);
  return request.headers.get("x-real-ip")?.slice(0, 64) ?? null;
}

export async function POST(request: NextRequest) {
  let body: TrackBody;
  try {
    body = (await request.json()) as TrackBody;
  } catch {
    return NextResponse.json({ ok: false, error: "invalid_body" }, { status: 400, headers: NO_STORE });
  }

  const sessionKey = body.sessionKey?.slice(0, 64) || null;
  if (!sessionKey) {
    return NextResponse.json({ ok: false, error: "missing_session" }, { status: 400, headers: NO_STORE });
  }

  try {
    if (body.session) {
      await upsertSession({
        sessionKey,
        ip: clientIp(request),
        userAgent: request.headers.get("user-agent")?.slice(0, 500) ?? null,
        device: body.session.device ?? null,
        os: body.session.os ?? null,
        browser: body.session.browser ?? null,
        language: body.session.language ?? null,
        timezone: body.session.timezone ?? null,
        screen: body.session.screen ?? null,
        viewport: body.session.viewport ?? null,
        referrer: body.session.referrer?.slice(0, 1000) ?? null,
        landingPath: body.session.landingPath?.slice(0, 300) ?? null,
        utmSource: body.session.utmSource?.slice(0, 120) ?? null,
        utmMedium: body.session.utmMedium?.slice(0, 120) ?? null,
        utmCampaign: body.session.utmCampaign?.slice(0, 120) ?? null,
      });
    }

    const events = (body.events ?? []).slice(0, MAX_BATCH);
    for (const event of events) {
      if (!event?.event || !EVENTS.has(event.event)) continue;
      await recordEvent({
        sessionKey,
        event: event.event,
        path: event.path ?? null,
        label: event.label ?? null,
        valueNum: event.valueNum ?? null,
        valueText: event.valueText ?? null,
        x: event.x ?? null,
        y: event.y ?? null,
        scrollPct: event.scrollPct ?? null,
        durationMs: event.durationMs ?? null,
        meta: event.meta,
      });
    }

    for (const search of (body.searches ?? []).slice(0, 10)) {
      if (!search?.query || typeof search.query !== "string") continue;
      await recordSearch({
        sessionKey,
        query: search.query,
        results: Number(search.results) || 0,
        clickedRef: search.clickedRef ?? null,
        path: search.path ?? null,
      });
    }

    for (const field of (body.formFields ?? []).slice(0, MAX_BATCH)) {
      if (!field?.formId || !field?.fieldName) continue;
      await recordFormField({
        sessionKey,
        formId: field.formId.slice(0, 120),
        fieldName: field.fieldName.slice(0, 120),
        value: field.value ?? null,
        edits: Number(field.edits) || 0,
        path: field.path ?? null,
      });
    }

    for (const formId of (body.formAbandoned ?? []).slice(0, 20)) {
      await markFormAbandoned(sessionKey, String(formId).slice(0, 120));
    }
  } catch (error) {
    // السجلات مش سبب لتعطيل الزيارة.
    console.error("[track] write failed", (error as Error).message);
    return NextResponse.json({ ok: false }, { status: 200, headers: NO_STORE });
  }

  return NextResponse.json({ ok: true }, { status: 200, headers: NO_STORE });
}
