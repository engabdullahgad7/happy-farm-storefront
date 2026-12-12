/**
 * سجل النشاط وأحداث الزيارة.
 *
 * الغرض: كل حاجة بتحصل على السيرفر تتسجل في مكان واحد، بشكل يقدر
 * يتقرأ بعد شهور. الترتيب في الجداول مقصود: كل جدول مسؤول عن سؤال
 * واحد، واللي بيزيد بعدين بيتضاف كـmigration مش بتعديل.
 */
import { query } from "@/lib/db";

export type VisitorEventKind =
  | "page_view"
  | "product_view"
  | "add_to_cart"
  | "checkout_start"
  | "search";

export interface VisitorEventInput {
  event: VisitorEventKind;
  path: string;
  referrer: string | null;
  device: string;
  sessionHash: string | null;
}

export async function recordVisitorEvent(input: VisitorEventInput): Promise<void> {
  await query(
    `INSERT INTO visitor_events (event, path, referrer, device, session_hash)
     VALUES ($1, $2, $3, $4, $5)`,
    [input.event, input.path, input.referrer, input.device, input.sessionHash]
  );
}

export interface ActivityInput {
  actor: string;
  action: string;
  entity?: string | null;
  entityId?: string | null;
  payload?: unknown;
}

/**
 * سجل الإجراءات: مين عمل إيه وامتى.
 *
 * ملاحظة على الأمان: الـpayload بيتبعت زي ما هو. ممنوع نحط فيه أسرار
 * (توكنات، باسكود) — سجل بيتقرأ في التقارير لازم ميكونش تسريب.
 */
export async function recordActivity(input: ActivityInput): Promise<void> {
  try {
    await query(
      `INSERT INTO activity_log (actor, action, entity, entity_id, payload)
       VALUES ($1, $2, $3, $4, $5::jsonb)`,
      [
        input.actor,
        input.action,
        input.entity ?? null,
        input.entityId ?? null,
        input.payload === undefined ? null : JSON.stringify(input.payload),
      ]
    );
  } catch (error) {
    // السجل مفيد جدًا، بس مش سبب لسقوط العملية اللي بيتسجلها.
    console.error("[activity] write failed", (error as Error).message);
  }
}
