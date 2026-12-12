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
