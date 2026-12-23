/**
 * يثبت إن طبقة البيانات الجديدة بتعمل شغلها — الترحيلات والـtriggers.
 *
 * الفكرة: الجداول دي بتتكتب من triggers، مش من كود التطبيق. لو حد شال
 * trigger أو غيّر شرطه، التطبيق هيكمل يشتغل عادي — والبيانات هتبقى ناقصة
 * بصمت. الاختبار ده بيدخل طلب من برّه الكود (SQL مباشر) وبيتأكد إن
 * العملاء والسطور والأحداث اتكتبوا لوحدهم.
 *
 * Run:  npx tsx scripts/test-data-layer.ts
 */
import { PGlite } from "@electric-sql/pglite";
import { PGLiteSocketServer } from "@electric-sql/pglite-socket";
import assert from "node:assert/strict";
import { MIGRATIONS } from "../src/lib/schema";

let passed = 0;
let failed = 0;

async function ok(name: string, fn: () => Promise<void>) {
  try {
    await fn();
    console.log(`PASS  ${name}`);
    passed++;
  } catch (error) {
    console.log(`FAIL  ${name}`);
    console.log(`      ${(error as Error).message.split("\n")[0]}`);
    failed++;
  }
}

async function main() {
  const db = await PGlite.create();
  const server = new PGLiteSocketServer({ db, port: 0, host: "127.0.0.1" });
  await server.start();
  const conn = server.getServerConn();
  const port = conn.slice(conn.lastIndexOf(":") + 1);

  process.env.DATABASE_URL_POOLED = `postgres://postgres:postgres@127.0.0.1:${port}/postgres`;
  delete process.env.DATABASE_URL;
  delete process.env.POSTGRES_URL;

  const { ensureSchema } = await import("../src/lib/db");
  const q = async <T,>(sql: string, params?: unknown[]): Promise<T[]> =>
    (await db.query<T>(sql, params as never[])).rows;

  await ensureSchema();

  await ok("كل الترحيلات اتسجلت", async () => {
    const rows = await q<{ n: string }>(`SELECT count(*)::text AS n FROM schema_migrations`);
    assert.equal(rows[0].n, String(MIGRATIONS.length));
  });

  await ok("إعادة التشغيل مش بتكرر الترحيلات", async () => {
    const { runMigrations } = await import("../src/lib/migrate");
    const results = await runMigrations(async <T,>(sql: string, p?: unknown[]) =>
      (await db.query<T>(sql, p as never[])).rows
    );
    assert.equal(results.filter((r) => r.applied).length, 0);
  });

  await ok("الطلب بيسجّل العميل تلقائي", async () => {
    await q(`INSERT INTO orders (order_number, customer_name, phone, total_egp, status, data)
             VALUES ('T-1', 'أحمد', '01153079081', 1000, 'pending_confirmation', $1::jsonb)`,
      [JSON.stringify({ items: [
        { kind: "product", refId: "p-a", nameAr: "منتج أ", quantity: 2, unitPriceEgp: 460 },
        { kind: "bundle", refId: "b-1", nameAr: "باقة", quantity: 1, lineTotalEgp: 80 },
      ] })]);
    const rows = await q<{ phone: string; orders_count: number; lifetime_egp: string }>(
      `SELECT phone, orders_count, lifetime_egp FROM customers`
    );
    assert.equal(rows.length, 1);
    assert.equal(rows[0].phone, "01153079081");
    assert.equal(rows[0].orders_count, 1);
    assert.equal(Number(rows[0].lifetime_egp), 1000);
  });

  await ok("السطور اتفكّت من الـJSON بحساب صحيح", async () => {
    const rows = await q<{ ref_id: string; quantity: string; line_total_egp: string }>(
      `SELECT ref_id, quantity, line_total_egp FROM order_lines ORDER BY id`
    );
    assert.equal(rows.length, 2);
    assert.equal(rows[0].ref_id, "p-a");
    assert.equal(rows[0].quantity, "2");
    // 460 × 2 = 920 — محسوبة من unitPriceEgp × quantity
    assert.equal(Number(rows[0].line_total_egp), 920);
    assert.equal(Number(rows[1].line_total_egp), 80);
  });

  await ok("الإنشاء بيسجّل حدث حالة", async () => {
    const rows = await q<{ from_status: string | null; to_status: string; actor: string }>(
      `SELECT from_status, to_status, actor FROM order_events`
    );
    assert.equal(rows.length, 1);
    assert.equal(rows[0].from_status, null);
    assert.equal(rows[0].to_status, "pending_confirmation");
    assert.equal(rows[0].actor, "order_created");
  });

  await ok("تغيير الحالة بيضيف حدث ومش بيعدّل القديم", async () => {
    await q(`UPDATE orders SET status = 'confirmed' WHERE order_number = 'T-1'`);
    const rows = await q<{ from_status: string; to_status: string }>(
      `SELECT from_status, to_status FROM order_events ORDER BY id`
    );
    assert.equal(rows.length, 2);
    assert.equal(rows[1].from_status, "pending_confirmation");
    assert.equal(rows[1].to_status, "confirmed");
  });

  await ok("طلب تاني لنفس العميل بيراكم مش بيكرر", async () => {
    await q(`INSERT INTO orders (order_number, customer_name, phone, total_egp, status, data)
             VALUES ('T-2', 'أحمد', '01153079081', 500, 'pending_confirmation', '{"items":[]}'::jsonb)`);
    const rows = await q<{ n: string; orders_count: number; lifetime_egp: string }>(
      `SELECT count(*)::text AS n, max(orders_count) AS orders_count, max(lifetime_egp) AS lifetime_egp
         FROM customers`
    );
    assert.equal(rows[0].n, "1", "عميل واحد مش اتنين");
    assert.equal(rows[0].orders_count, 2);
    assert.equal(Number(rows[0].lifetime_egp), 1500);
  });

  await ok("تعديل طلب بيمسح سطوره القديمة", async () => {
    await q(`UPDATE orders SET data = '{"items":[{"refId":"p-b","quantity":1}]}'::jsonb
              WHERE order_number = 'T-1'`);
    const rows = await q<{ ref_id: string }>(
      `SELECT ref_id FROM order_lines WHERE order_number = 'T-1'`
    );
    assert.equal(rows.length, 1, "سطر واحد مش تلاتة");
    assert.equal(rows[0].ref_id, "p-b");
  });

  await ok("حذف الطلب بيمسح سطوره وأحداثه معاه", async () => {
    await q(`DELETE FROM orders WHERE order_number = 'T-1'`);
    const lines = await q<{ n: string }>(
      `SELECT count(*)::text AS n FROM order_lines WHERE order_number = 'T-1'`
    );
    const events = await q<{ n: string }>(
      `SELECT count(*)::text AS n FROM order_events WHERE order_number = 'T-1'`
    );
    assert.equal(lines[0].n, "0");
    assert.equal(events[0].n, "0");
  });

  await ok("المتاح = الموجود − المحجوز", async () => {
    await q(`INSERT INTO inventory (product_id, on_hand) VALUES ('p-x', 10)`);
    await q(`INSERT INTO stock_reservations (product_id, quantity, status)
             VALUES ('p-x', 3, 'held')`);
    const rows = await q<{ available: string }>(`
      SELECT i.on_hand - coalesce(sum(r.quantity) FILTER (
        WHERE r.status = 'held' AND r.expires_at > now()
      ), 0) AS available
      FROM inventory i
      LEFT JOIN stock_reservations r ON r.product_id = i.product_id
      WHERE i.product_id = 'p-x'
      GROUP BY i.on_hand`);
    assert.equal(Number(rows[0].available), 7);
  });

  await ok("الحجز المنتهي مش بيحجز", async () => {
    await q(`UPDATE stock_reservations SET expires_at = now() - interval '1 minute'
             WHERE product_id = 'p-x'`);
    const rows = await q<{ available: string }>(`
      SELECT i.on_hand - coalesce(sum(r.quantity) FILTER (
        WHERE r.status = 'held' AND r.expires_at > now()
      ), 0) AS available
      FROM inventory i
      LEFT JOIN stock_reservations r ON r.product_id = i.product_id
      WHERE i.product_id = 'p-x'
      GROUP BY i.on_hand`);
    assert.equal(Number(rows[0].available), 10);
  });

  await ok("المخزون السالب مرفوض", async () => {
    await assert.rejects(
      q(`INSERT INTO inventory (product_id, on_hand) VALUES ('p-neg', -1)`)
    );
  });

  await ok("الحجز بكمية سالبة مرفوض", async () => {
    await assert.rejects(
      q(`INSERT INTO stock_reservations (product_id, quantity, status)
         VALUES ('p-x', -2, 'held')`)
    );
  });

  await ok("حالة الحجز محصورة في أربع قيم", async () => {
    await assert.rejects(
      q(`INSERT INTO stock_reservations (product_id, quantity, status)
         VALUES ('p-x', 1, 'حالة وهمية')`)
    );
  });

  await ok("أحداث الزيارة محصورة في الأنواع المعروفة", async () => {
    await assert.rejects(
      q(`INSERT INTO visitor_events (event, path) VALUES ('spyware', '/')`)
    );
    await q(`INSERT INTO visitor_events (event, path) VALUES ('page_view', '/shop')`);
    const rows = await q<{ n: string }>(`SELECT count(*)::text AS n FROM visitor_events`);
    assertive(rows[0].n);
  });

  /* قرار البند ٠٢: جدول البصمة اتقفل. الاختبار بيتأكد إن الكود مبيستخدمهوش. */
  await ok("البصمة الرقمية اتشالت من الكود", async () => {
    const src = await import("node:fs/promises").then((fs) =>
      fs.readFile("src/server/behaviourLog.ts", "utf8")
    );
    assert.equal(src.includes("INSERT INTO visitor_fingerprints"), false);
    const client = await import("node:fs/promises").then((fs) =>
      fs.readFile("src/components/analytics/collectors.ts", "utf8")
    );
    assert.equal(/canvasFingerprint|audioFingerprint|webglStats|detectedFonts/.test(client), false);
  });

  await ok("إيقاع الكتابة بيتسجل من غير أي حرف", async () => {
    await q(`INSERT INTO keystroke_log (session_key, event_type, delta_ms, backspaces)
             VALUES ('k-1','rhythm',120,0), ('k-1','rhythm',90,1)`);
    const rows = await q<{ n: string; gaps: string }>(
      `SELECT count(*)::text AS n, string_agg(delta_ms::text, ',' ORDER BY id) AS gaps
         FROM keystroke_log WHERE session_key = 'k-1'`
    );
    assert.equal(rows[0].n, "2");
    assert.equal(rows[0].gaps, "120,90");
  });

  await ok("الداتابيز بترفض تخزين حرف (قيد)", async () => {
    let rejected = false;
    try {
      await q(`INSERT INTO keystroke_log (session_key, key_char, event_type)
               VALUES ('k-2','م','down')`);
    } catch {
      rejected = true;
    }
    assert.equal(rejected, true);
  });

  await ok("الداتابيز بترفض تخزين قيمة حقل (قيد)", async () => {
    let rejected = false;
    try {
      await q(`INSERT INTO form_events (session_key, form_id, field_name, value)
               VALUES ('f-1','checkout','phone','01000000000')`);
    } catch {
      rejected = true;
    }
    assert.equal(rejected, true);
  });

  await ok("حركة الماوس بتتخزن كدفعة", async () => {
    await q(`INSERT INTO mouse_track (session_key, path, points, point_count)
             VALUES ('m-1','/shop','[{"x":1,"y":2,"t":1}]'::jsonb, 1)`);
    const rows = await q<{ n: string }>(
      `SELECT jsonb_array_length(points)::text AS n FROM mouse_track WHERE session_key='m-1'`
    );
    assert.equal(rows[0].n, "1");
  });

  await ok("أنواع التفاعل محصورة في القائمة المعروفة", async () => {
    await q(`INSERT INTO interaction_log (session_key, kind) VALUES ('i-1','copy')`);
    await assert.rejects(
      q(`INSERT INTO interaction_log (session_key, kind) VALUES ('i-1','keylogger')`)
    );
  });

  await ok("الموقع الجغرافي بيتسجل بالإذن", async () => {
    await q(`INSERT INTO visitor_location (session_key, latitude, longitude, accuracy_m, source)
             VALUES ('l-1', 30.0131, 31.2089, 25, 'browser_permission')`);
    const rows = await q<{ lat: string }>(
      `SELECT latitude::text AS lat FROM visitor_location WHERE session_key='l-1'`
    );
    assert.equal(Number(rows[0].lat).toFixed(4), "30.0131");
  });

  await ok("الظهور في الشاشة مبيتكررش لنفس العنصر", async () => {
    await q(`INSERT INTO element_visibility (session_key, path, selector, visible_ms, visible_pct)
             VALUES ('v-1','/shop','h1',1000,100)
             ON CONFLICT (session_key, path, selector) DO UPDATE SET visible_ms = 2000`);
    await q(`INSERT INTO element_visibility (session_key, path, selector, visible_ms, visible_pct)
             VALUES ('v-1','/shop','h1',2000,100)
             ON CONFLICT (session_key, path, selector) DO UPDATE SET
               visible_ms = greatest(element_visibility.visible_ms, 2000)`);
    const rows = await q<{ n: string; ms: string }>(
      `SELECT count(*)::text AS n, max(visible_ms)::text AS ms
         FROM element_visibility WHERE session_key='v-1'`
    );
    assert.equal(rows[0].n, "1", "سطر واحد بس");
    assert.equal(rows[0].ms, "2000");
  });

  await server.stop();
  await db.close();

  console.log("");
  console.log(`${passed}/${passed + failed} PASS`);
  if (failed > 0) process.exit(1);
}

function assertive(v: string) {
  assert.equal(v, "1");
}

main();
