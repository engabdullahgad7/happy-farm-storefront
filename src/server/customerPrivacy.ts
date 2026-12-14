/**
 * حقوق صاحب البيانات على بيانات العميل — البند ١٦ (أطوّر).
 *
 * المراجعة قالت إن الحكم القانوني سليم (تنفيذ عقد)، بس شرط الاستكمال
 * هو وجود مسار فعلي للاطلاع والتصحيح والحذف — مش بس ذكر في الشروط.
 * الملف ده هو المسار ده.
 *
 * مبدأ الشغل:
 *   ▸ «حذف» هنا معناه إخفاء هوية (pseudonymisation) للعميل في
 *     الطلبات: الاسم والموبايل بيتشالوا ويستبدلوا بعلامة، والطلبات
 *     نفسها بتفضل للدفاتر والمحاسبة والضمان.
 *   ▸ الحذف الكامل (delete) بيتعمل على جدول العملاء نفسه.
 *   ▸ كل عملية بتتسجّل في سجل الإدارة مع السبب — عشان لو حد سأل
 *     «متلا إيه اللي حصل» يبقى فيه جواب.
 */

import { query } from "@/lib/db";
import { recordActivity } from "./activityLog";

const REDACTED_NAME = "— بيانات محذوفة —";
const REDACTED_PHONE = "REDACTED";

export interface DeletionResult {
  phone: string;
  ordersAnonymised: number;
  customerDeleted: boolean;
}

/** بيصدّر كل حاجة محفوظة عن عميل — للاطلاع (حق الوصول). */
export async function exportCustomerData(phone: string): Promise<Record<string, unknown>> {
  const customers = await query<Record<string, unknown>>(
    `SELECT * FROM customers WHERE phone = $1`,
    [phone]
  );
  const orders = await query<Record<string, unknown>>(
    `SELECT * FROM orders WHERE phone = $1 ORDER BY created_at DESC`,
    [phone]
  );
  const events = await query<Record<string, unknown>>(
    `SELECT id, order_number, status, created_at
       FROM order_events
      WHERE order_number = ANY($1::text[])
      ORDER BY created_at DESC`,
    [orders.map((o) => o.order_number as string)]
  ).catch(() => [] as Record<string, unknown>[]);
  return {
    exported_at: new Date().toISOString(),
    phone,
    customer: customers[0] ?? null,
    orders,
    order_events: events,
  };
}

/**
 * بيمسح هوية العميل من الطلبات ويشيله من جدول العملاء.
 * بيتسجّل في سجل الإدارة مع السبب.
 */
export async function deleteCustomerData(
  phone: string,
  actor: string,
  reason?: string
): Promise<DeletionResult> {
  await query(
    `UPDATE customers
        SET deletion_requested_at = now(), deletion_note = $2
      WHERE phone = $1`,
    [phone, reason ?? null]
  );

  const anonymised = await query<{ order_number: string }>(
    `UPDATE orders
        SET customer_name = $2,
            phone         = $3,
            address       = NULL
      WHERE phone = $1
        AND phone <> $3
      RETURNING order_number`,
    [phone, REDACTED_NAME, REDACTED_PHONE]
  );

  const deleted = await query<{ id: string }>(
    `DELETE FROM customers WHERE phone = $1 RETURNING id`,
    [phone]
  );

  try {
    await recordActivity({
      actor,
      action: "customer.deletion",
      entity: "customer",
      entityId: phone.slice(-4),
      payload: {
        phone_hint: phone.slice(-4),
        orders_anonymised: anonymised.length,
        customer_deleted: deleted.length > 0,
        reason: reason ?? null,
      },
    });
  } catch {
    // السجل مش شرط لنجاح الحذف
  }

  return {
    phone,
    ordersAnonymised: anonymised.length,
    customerDeleted: deleted.length > 0,
  };
}
