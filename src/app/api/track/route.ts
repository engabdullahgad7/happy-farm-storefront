import { NextRequest, NextResponse } from "next/server";
import { POLICY_VERSION } from "@/components/analytics/consent";
import { hasValidAnalyticsConsent, isSameOriginRequest } from "@/server/consentToken";
import { checkRateLimitShared, getClientIp } from "@/server/rateLimit";
import {
  markFormAbandoned,
  recordEvent,
  recordFormField,
  recordInteraction,
  recordKeystroke,
  recordMouseChunk,
  recordSearch,
  recordVisibility,
  saveFingerprint,
  saveLocation,
  savePerformance,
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

const NO_STORE = { "Cache-Control": "no-store", "X-Robots-Tag": "noindex, nofollow" };
const MAX_BATCH = 40;
const MAX_REQUEST_BYTES = 128 * 1024;

async function readLimitedText(request: Request): Promise<string | null> {
  const declared = Number(request.headers.get("content-length"));
  if (Number.isFinite(declared) && declared > MAX_REQUEST_BYTES) return null;
  const reader = request.body?.getReader();
  if (!reader) return "";
  const chunks: Uint8Array[] = [];
  let total = 0;
  try {
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      total += value.byteLength;
      if (total > MAX_REQUEST_BYTES) {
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
/** سقف الضغطات في الطلب الواحد — لصق نص طويل مايولّدش آلاف السطور. */
const MAX_KEYSTROKES = 300;

const str = (v: unknown): string | null =>
  typeof v === "string" ? v.slice(0, 2000) : null;
const num = (v: unknown): number | null =>
  typeof v === "number" && Number.isFinite(v) ? v : null;
const arr = (v: unknown): string[] | null =>
  Array.isArray(v) ? v.filter((x): x is string => typeof x === "string").slice(0, 60) : null;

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
  /** حقول النماذج: الطول والتعديلات بس — مفيش قيمة (قرار البند ٠٦). */
  formFields?: {
    formId: string;
    fieldName: string;
    valueLen?: number | null;
    edits?: number;
    path?: string;
  }[];
  formAbandoned?: string[];
  /** اتشال (بند ٠٢) — العميل مبيبعتهوش، والسيرفر بيقبله ويتجاهله */
  fingerprint?: Record<string, unknown> | null;
  visitor?: { visitorId: string | null; source: string } | null;
  /** دليل الموافقة: القرار + وقته + إصدار السياسة (بند ٢٣) */
  consent?: { granted: boolean; at: string; policyVersion: string } | null;
  performance?: Record<string, unknown>;
  /** إيقاع الكتابة بس: فجوة + مسحات. مفيش حروف ولا قيم (قرار البند ٠٧). */
  typingRhythm?: {
    gapMs?: number | null;
    backspaces?: number | null;
  }[];
  mouseChunks?: { path: string; points: { x: number; y: number; t: number }[] }[];
  interactions?: { kind: string; target?: string | null; detail?: unknown; path?: string | null }[];
  visibility?: { path: string; selector: string; visibleMs: number; visiblePct: number }[];
  location?: { latitude: number; longitude: number; accuracyM?: number; source: string };
}

/** IP الحقيقي من رؤوس Vercel — اللي جاي من المتصفح مش موثوق. */
function clientIp(request: NextRequest): string | null {
  const forwarded = request.headers.get("x-forwarded-for");
  if (forwarded) return forwarded.split(",")[0].trim().slice(0, 64);
  return request.headers.get("x-real-ip")?.slice(0, 64) ?? null;
}

export async function POST(request: NextRequest) {
  if (!isSameOriginRequest(request)) {
    return NextResponse.json({ ok: false, error: "forbidden_origin" }, { status: 403, headers: NO_STORE });
  }
  if (!hasValidAnalyticsConsent(request, POLICY_VERSION)) {
    return NextResponse.json({ ok: false, error: "consent_required" }, { status: 403, headers: NO_STORE });
  }

  const limit = await checkRateLimitShared(getClientIp(request.headers), {
    limit: 300,
    windowMs: 10 * 60 * 1000,
    namespace: "analytics-ip",
  });
  if (!limit.allowed) {
    return NextResponse.json(
      { ok: false, error: "too_many_requests" },
      { status: 429, headers: { ...NO_STORE, "Retry-After": String(limit.retryAfterSec) } }
    );
  }

  let body: TrackBody;
  try {
    const raw = await readLimitedText(request);
    if (raw === null) {
      return NextResponse.json({ ok: false, error: "payload_too_large" }, { status: 413, headers: NO_STORE });
    }
    body = JSON.parse(raw) as TrackBody;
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
        // الطول بس — القيمة نفسها مخرجتش من المتصفح أصلًا.
        valueLen: num(field.valueLen) ?? null,
        edits: Number(field.edits) || 0,
        path: field.path ?? null,
      });
    }

    for (const formId of (body.formAbandoned ?? []).slice(0, 20)) {
      await markFormAbandoned(sessionKey, String(formId).slice(0, 120));
    }

    /* ── الجمع الموسّع ── */
    if (body.fingerprint) {
      const f = body.fingerprint as Record<string, unknown>;
      await saveFingerprint({
        sessionKey,
        canvasHash: str(f.canvasHash),
        webglVendor: str(f.webglVendor),
        webglRenderer: str(f.webglRenderer),
        audioHash: str(f.audioHash),
        fonts: arr(f.fonts),
        plugins: arr(f.plugins),
        hardwareConcurrency: num(f.hardwareConcurrency),
        deviceMemoryGb: num(f.deviceMemoryGb),
        maxTouchPoints: num(f.maxTouchPoints),
        colorDepth: num(f.colorDepth),
        pixelRatio: num(f.pixelRatio),
        doNotTrack: str(f.doNotTrack),
        adBlocker: typeof f.adBlocker === "boolean" ? f.adBlocker : null,
        cookiesEnabled: typeof f.cookiesEnabled === "boolean" ? f.cookiesEnabled : null,
        storageQuotaMb: num(f.storageQuotaMb),
        connectionType: str(f.connectionType),
        connectionDownlink: num(f.connectionDownlink),
        connectionRtt: num(f.connectionRtt),
        gpuArch: str(f.gpuArch),
        userAgentFull: str(f.userAgentFull),
        languages: arr(f.languages),
      });
    }

    if (body.performance) {
      const p = body.performance as Record<string, unknown>;
      await savePerformance({
        sessionKey,
        path: str(p.path) ?? "/",
        dnsMs: num(p.dnsMs),
        tcpMs: num(p.tcpMs),
        tlsMs: num(p.tlsMs),
        ttfbMs: num(p.ttfbMs),
        domReadyMs: num(p.domReadyMs),
        loadMs: num(p.loadMs),
        lcpMs: num(p.lcpMs),
        cls: num(p.cls),
        inpMs: num(p.inpMs),
        fcpMs: num(p.fcpMs),
        resources: num(p.resources),
        transferKb: num(p.transferKb),
      });
    }

    // إيقاع الكتابة: بنخزّن الفجوة وعدد المسحات على مستوى الجلسة.
    // مفيش حرف واحد بيوصل هنا — حتى لو عميل قديم حاول يبعته، الحقل
    // نفسه مش موجود في العقد فبيتجاهل.
    for (const k of (body.typingRhythm ?? []).slice(0, MAX_KEYSTROKES)) {
      await recordKeystroke({
        sessionKey,
        path: null,
        formId: null,
        fieldName: null,
        keyChar: null,
        keyCode: null,
        eventType: "rhythm",
        deltaMs: num(k.gapMs) ?? null,
        atMs: null,
        valueAfter: null,
        backspaces: num(k.backspaces) ?? null,
      });
    }

    for (const chunk of (body.mouseChunks ?? []).slice(0, 10)) {
      if (!chunk?.points?.length) continue;
      await recordMouseChunk({
        sessionKey,
        path: chunk.path || "/",
        points: chunk.points.slice(0, 500),
      });
    }

    for (const i of (body.interactions ?? []).slice(0, 50)) {
      if (!i?.kind) continue;
      await recordInteraction({
        sessionKey,
        path: i.path ?? null,
        kind: i.kind,
        target: i.target ?? null,
        detail: i.detail,
      });
    }

    for (const v of (body.visibility ?? []).slice(0, 60)) {
      if (!v?.selector) continue;
      await recordVisibility({
        sessionKey,
        path: v.path || "/",
        selector: v.selector.slice(0, 300),
        visibleMs: Math.max(0, Math.round(v.visibleMs)),
        visiblePct: Math.min(100, Math.max(0, Math.round(v.visiblePct))),
      });
    }

    // الموقع بيوصل بس لو المستخدم وافق على نافذة الإذن. مفيش حالة
    // بيتسجّل فيها من غير موافقته.
    if (
      body.location &&
      Number.isFinite(body.location.latitude) &&
      Number.isFinite(body.location.longitude)
    ) {
      await saveLocation({
        sessionKey,
        latitude: body.location.latitude,
        longitude: body.location.longitude,
        accuracyM: body.location.accuracyM ?? null,
        source: body.location.source || "browser_permission",
      });
    }
  } catch (error) {
    // السجلات مش سبب لتعطيل الزيارة.
    console.error("[track] write failed", (error as Error).message);
    return NextResponse.json({ ok: false }, { status: 200, headers: NO_STORE });
  }

  return NextResponse.json({ ok: true }, { status: 200, headers: NO_STORE });
}
