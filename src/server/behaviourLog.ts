/**
 * تتبّع السلوك الكامل.
 *
 * ⚠ وضع التشغيل: تجارب واختبارات — مش إطلاق تجاري.
 *
 * الجداول دي بتحتفظ بهوية الزائر (IP، جلسة ثابتة، مسار التمرير،
 * ونص كل حقل اتكتب في نموذج الطلب). ده مقصود في مرحلة القياس، ومرفوض
 * في مرحلة البيع. قبل أي إطلاق حقيقي لازم واحد من اتنين:
 *   1. الجداول تتقفل والكود ده يتشال، أو
 *   2. يبقى فيه إشعار وموافقة، ويتمسح كل اللي اتجمع قبلها.
 * الكود مكتوب بحيث الخطوة دي تبقى ممكنة: كل الكتابة بتعدّي من هنا.
 */
import { query } from "@/lib/db";

export interface SessionInput {
  sessionKey: string;
  ip: string | null;
  userAgent: string | null;
  device: string | null;
  os: string | null;
  browser: string | null;
  language: string | null;
  timezone: string | null;
  screen: string | null;
  viewport: string | null;
  referrer: string | null;
  landingPath: string | null;
  utmSource: string | null;
  utmMedium: string | null;
  utmCampaign: string | null;
}

/**
 * بيسجّل الجلسة أول مرة، وبيحدّث آخر نشاط بعد كده.
 *
 * `ON CONFLICT` على `session_key` عشان نداءين متزامنين في أول تحميل
 * للصفحة ميخلقوش جلستين لنفس الزائر.
 */
export async function upsertSession(input: SessionInput): Promise<void> {
  await query(
    `
    INSERT INTO visitor_sessions (
      session_key, ip, user_agent, device, os, browser, language, timezone,
      screen, viewport, referrer, landing_path, utm_source, utm_medium, utm_campaign
    ) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15)
    ON CONFLICT (session_key) DO UPDATE SET
      last_seen_at = now(),
      ip           = coalesce(visitor_sessions.ip, EXCLUDED.ip),
      referrer     = coalesce(visitor_sessions.referrer, EXCLUDED.referrer)
    `,
    [
      input.sessionKey, input.ip, input.userAgent, input.device, input.os,
      input.browser, input.language, input.timezone, input.screen,
      input.viewport, input.referrer, input.landingPath, input.utmSource,
      input.utmMedium, input.utmCampaign,
    ]
  );
}

export interface EventInput {
  sessionKey: string;
  event: string;
  path: string | null;
  label?: string | null;
  valueNum?: number | null;
  valueText?: string | null;
  x?: number | null;
  y?: number | null;
  scrollPct?: number | null;
  durationMs?: number | null;
  meta?: unknown;
}

/** أطول نص بنخزّنه في حدث واحد. حماية من حمولات ضخمة. */
const MAX_TEXT = 2000;

export async function recordEvent(input: EventInput): Promise<void> {
  await query(
    `
    INSERT INTO visitor_event_log (
      session_key, event, path, label, value_num, value_text,
      x, y, scroll_pct, duration_ms, meta
    ) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11::jsonb)
    `,
    [
      input.sessionKey,
      input.event,
      input.path?.slice(0, MAX_TEXT) ?? null,
      input.label?.slice(0, MAX_TEXT) ?? null,
      input.valueNum ?? null,
      input.valueText?.slice(0, MAX_TEXT) ?? null,
      input.x ?? null,
      input.y ?? null,
      input.scrollPct ?? null,
      input.durationMs ?? null,
      input.meta === undefined ? null : JSON.stringify(input.meta).slice(0, MAX_TEXT * 4),
    ]
  );

  // عدّادات الجلسة بتتحدّث مع كل حدث — بتمنع احتياج COUNT على الجدول
  // الكبير في أي شاشة تلخيص.
  await query(
    `UPDATE visitor_sessions
        SET event_count  = event_count + 1,
            last_seen_at = now(),
            page_views   = page_views + CASE WHEN $2 = 'page_view' THEN 1 ELSE 0 END
      WHERE session_key = $1`,
    [input.sessionKey, input.event]
  );
}

export interface SearchInput {
  sessionKey: string | null;
  query: string;
  results: number;
  clickedRef?: string | null;
  path?: string | null;
}

export async function recordSearch(input: SearchInput): Promise<void> {
  await query(
    `INSERT INTO search_queries (session_key, query, results, clicked_ref, path)
     VALUES ($1,$2,$3,$4,$5)`,
    [
      input.sessionKey,
      input.query.slice(0, MAX_TEXT),
      input.results,
      input.clickedRef ?? null,
      input.path ?? null,
    ]
  );
}

export interface FormFieldInput {
  sessionKey: string | null;
  formId: string;
  fieldName: string;
  value: string | null;
  edits?: number;
  path?: string | null;
}

/**
 * بيسجّل حقل نموذج.
 *
 * سطر واحد لكل (جلسة، نموذج، حقل) — مش سطر لكل ضغطة. الحقل اللي
 * بيتكتب فيه ٢٠ حرف مش محتاج ٢٠ سطر عشان نعرف إنه اتكتب؛ محتاجين
 * القيمة النهائية وعدد التعديلات.
 */
export async function recordFormField(input: FormFieldInput): Promise<void> {
  const value = input.value?.slice(0, MAX_TEXT) ?? null;
  await query(
    `
    INSERT INTO form_events (session_key, form_id, field_name, value, value_len, edits, path)
    VALUES ($1,$2,$3,$4,$5,$6,$7)
    ON CONFLICT (session_key, form_id, field_name) DO UPDATE SET
      value      = EXCLUDED.value,
      value_len  = EXCLUDED.value_len,
      edits      = form_events.edits + 1,
      updated_at = now()
    `,
    [
      input.sessionKey,
      input.formId,
      input.fieldName,
      value,
      value?.length ?? 0,
      input.edits ?? 0,
      input.path ?? null,
    ]
  );
}

/** بيعلّم كل حقول نموذج إنه اتساب من غير ما يتبعت. */
export async function markFormAbandoned(
  sessionKey: string | null,
  formId: string
): Promise<void> {
  if (!sessionKey) return;
  await query(
    `UPDATE form_events SET abandoned = true, updated_at = now()
      WHERE session_key = $1 AND form_id = $2 AND abandoned = false`,
    [sessionKey, formId]
  );
}

/** بيربط الجلسة بالعميل بعد ما الطلب يتسجّل — ده اللي بيقفل الحلقة. */
export async function linkSessionToOrder(
  sessionKey: string | null,
  orderNumber: string
): Promise<void> {
  if (!sessionKey) return;
  await query(
    `UPDATE visitor_sessions s
        SET order_number = $2,
            customer_id  = (SELECT id FROM customers WHERE phone = (
              SELECT phone FROM orders WHERE order_number = $2
            ))
      WHERE s.session_key = $1`,
    [sessionKey, orderNumber]
  );
}

/* ══════════════════════════ جمع موسّع (ترحيل ٧) ══════════════════════════ */
/*
 * كل حاجة ممكنة من المتصفح. مش كل حاجة مفيدة، بس كل حاجة متاحة.
 *
 * اللي مستحيل من غير إذن صريح:
 *   ▸ الموقع الجغرافي الدقيق — المتصفح بيعرض نافذة إذن، ومفيش طريق
 *     حوالينها. بيتسجّل بس لو المستخدم وافق.
 *   ▸ الكاميرا والميكروفون — نفس الحكاية.
 *   ▸ لوحة المفاتيح برّه الصفحة — ممنوع تمامًا.
 *
 * اللي بيتم تجميعه بصمت: البصمة، الأداء، كل ضغطة مفتاح، حركة الماوس،
 * النسخ واللصق، اللي اتشاف في الشاشة، والشبكة.
 */

export interface FingerprintInput {
  sessionKey: string;
  canvasHash?: string | null;
  webglVendor?: string | null;
  webglRenderer?: string | null;
  audioHash?: string | null;
  fonts?: string[] | null;
  plugins?: string[] | null;
  hardwareConcurrency?: number | null;
  deviceMemoryGb?: number | null;
  maxTouchPoints?: number | null;
  colorDepth?: number | null;
  pixelRatio?: number | null;
  doNotTrack?: string | null;
  adBlocker?: boolean | null;
  cookiesEnabled?: boolean | null;
  storageQuotaMb?: number | null;
  connectionType?: string | null;
  connectionDownlink?: number | null;
  connectionRtt?: number | null;
  gpuArch?: string | null;
  userAgentFull?: string | null;
  languages?: string[] | null;
}

export async function saveFingerprint(input: FingerprintInput): Promise<void> {
  await query(
    `
    INSERT INTO visitor_fingerprints (
      session_key, canvas_hash, webgl_vendor, webgl_renderer, audio_hash,
      fonts, plugins, hardware_concurrency, device_memory_gb, max_touch_points,
      color_depth, pixel_ratio, do_not_track, ad_blocker, cookies_enabled,
      storage_quota_mb, connection_type, connection_downlink, connection_rtt,
      gpu_arch, user_agent_full, languages
    ) VALUES ($1,$2,$3,$4,$5,$6::jsonb,$7::jsonb,$8,$9,$10,$11,$12,$13,$14,$15,$16,$17,$18,$19,$20,$21,$22::jsonb)
    ON CONFLICT (session_key) DO UPDATE SET
      canvas_hash  = coalesce(EXCLUDED.canvas_hash, visitor_fingerprints.canvas_hash),
      audio_hash   = coalesce(EXCLUDED.audio_hash, visitor_fingerprints.audio_hash),
      fonts        = coalesce(EXCLUDED.fonts, visitor_fingerprints.fonts),
      ad_blocker   = coalesce(EXCLUDED.ad_blocker, visitor_fingerprints.ad_blocker)
    `,
    [
      input.sessionKey, input.canvasHash ?? null, input.webglVendor ?? null,
      input.webglRenderer ?? null, input.audioHash ?? null,
      input.fonts ? JSON.stringify(input.fonts) : null,
      input.plugins ? JSON.stringify(input.plugins) : null,
      input.hardwareConcurrency ?? null, input.deviceMemoryGb ?? null,
      input.maxTouchPoints ?? null, input.colorDepth ?? null,
      input.pixelRatio ?? null, input.doNotTrack ?? null,
      input.adBlocker ?? null, input.cookiesEnabled ?? null,
      input.storageQuotaMb ?? null, input.connectionType ?? null,
      input.connectionDownlink ?? null, input.connectionRtt ?? null,
      input.gpuArch ?? null, input.userAgentFull ?? null,
      input.languages ? JSON.stringify(input.languages) : null,
    ]
  );
}

export interface PerformanceInput {
  sessionKey: string;
  path: string;
  dnsMs?: number | null;
  tcpMs?: number | null;
  tlsMs?: number | null;
  ttfbMs?: number | null;
  domReadyMs?: number | null;
  loadMs?: number | null;
  lcpMs?: number | null;
  cls?: number | null;
  inpMs?: number | null;
  fcpMs?: number | null;
  resources?: number | null;
  transferKb?: number | null;
}

export async function savePerformance(input: PerformanceInput): Promise<void> {
  await query(
    `
    INSERT INTO page_performance (
      session_key, path, dns_ms, tcp_ms, tls_ms, ttfb_ms, dom_ready_ms,
      load_ms, lcp_ms, cls, inp_ms, fcp_ms, resources, transfer_kb
    ) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14)
    `,
    [
      input.sessionKey, input.path, input.dnsMs ?? null, input.tcpMs ?? null,
      input.tlsMs ?? null, input.ttfbMs ?? null, input.domReadyMs ?? null,
      input.loadMs ?? null, input.lcpMs ?? null, input.cls ?? null,
      input.inpMs ?? null, input.fcpMs ?? null, input.resources ?? null,
      input.transferKb ?? null,
    ]
  );
}

export interface KeystrokeInput {
  sessionKey: string;
  path?: string | null;
  formId?: string | null;
  fieldName?: string | null;
  keyChar: string | null;
  keyCode: string | null;
  eventType: string;
  deltaMs?: number | null;
  atMs?: number | null;
  valueAfter?: string | null;
}

/** سطر لكل ضغطة مفتاح. ده أغلى جدول في القاعدة حجمًا — بحسابه. */
export async function recordKeystroke(input: KeystrokeInput): Promise<void> {
  await query(
    `
    INSERT INTO keystroke_log (
      session_key, path, form_id, field_name, key_char, key_code,
      event_type, delta_ms, at_ms, value_after
    ) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10)
    `,
    [
      input.sessionKey, input.path ?? null, input.formId ?? null,
      input.fieldName ?? null, input.keyChar, input.keyCode,
      input.eventType, input.deltaMs ?? null, input.atMs ?? null,
      input.valueAfter?.slice(0, 2000) ?? null,
    ]
  );
}

export interface MouseInput {
  sessionKey: string;
  path: string;
  points: { x: number; y: number; t: number }[];
}

export async function recordMouseChunk(input: MouseInput): Promise<void> {
  if (input.points.length === 0) return;
  await query(
    `INSERT INTO mouse_track (session_key, path, points, point_count)
     VALUES ($1,$2,$3::jsonb,$4)`,
    [input.sessionKey, input.path, JSON.stringify(input.points), input.points.length]
  );
}

export interface InteractionInput {
  sessionKey: string;
  path?: string | null;
  kind: string;
  target?: string | null;
  detail?: unknown;
}

export async function recordInteraction(input: InteractionInput): Promise<void> {
  await query(
    `INSERT INTO interaction_log (session_key, path, kind, target, detail)
     VALUES ($1,$2,$3,$4,$5::jsonb)`,
    [
      input.sessionKey, input.path ?? null, input.kind,
      input.target?.slice(0, 500) ?? null,
      input.detail === undefined ? null : JSON.stringify(input.detail),
    ]
  );
}

export interface VisibilityInput {
  sessionKey: string;
  path: string;
  selector: string;
  visibleMs: number;
  visiblePct: number;
}

export async function recordVisibility(input: VisibilityInput): Promise<void> {
  await query(
    `
    INSERT INTO element_visibility (session_key, path, selector, visible_ms, visible_pct)
    VALUES ($1,$2,$3,$4,$5)
    ON CONFLICT (session_key, path, selector) DO UPDATE SET
      visible_ms  = greatest(element_visibility.visible_ms, EXCLUDED.visible_ms),
      visible_pct = greatest(element_visibility.visible_pct, EXCLUDED.visible_pct)
    `,
    [input.sessionKey, input.path, input.selector, input.visibleMs, input.visiblePct]
  );
}

export interface LocationInput {
  sessionKey: string;
  latitude: number;
  longitude: number;
  accuracyM?: number | null;
  source: string;
}

export async function saveLocation(input: LocationInput): Promise<void> {
  await query(
    `
    INSERT INTO visitor_location (session_key, latitude, longitude, accuracy_m, source)
    VALUES ($1,$2,$3,$4,$5)
    ON CONFLICT (session_key) DO UPDATE SET
      latitude   = EXCLUDED.latitude,
      longitude  = EXCLUDED.longitude,
      accuracy_m = EXCLUDED.accuracy_m,
      source     = EXCLUDED.source
    `,
    [input.sessionKey, input.latitude, input.longitude, input.accuracyM ?? null, input.source]
  );
}
