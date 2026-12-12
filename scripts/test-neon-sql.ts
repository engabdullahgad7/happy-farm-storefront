/**
 * Runs the exact SQL that `src/lib/db.ts` sends to Neon through a real Postgres
 * engine (PGlite = Postgres compiled to WASM). This catches schema, type and
 * JSONB mistakes locally instead of discovering them on the first live order.
 *
 * The `sql` shim below mirrors @neondatabase/serverless: a tagged template whose
 * interpolated values become bound parameters.
 */
import { PGlite } from "@electric-sql/pglite";

const db = new PGlite();

/** Tagged-template shim with the same shape as Neon's HTTP driver. */
function makeSql() {
  return async (strings: TemplateStringsArray, ...values: unknown[]) => {
    let text = strings[0];
    for (let i = 0; i < values.length; i += 1) {
      text += `$${i + 1}${strings[i + 1]}`;
    }
    const result = await db.query(text, values);
    return result.rows;
  };
}
const sql = makeSql();

let failed = false;
function check(label: string, ok: boolean, extra = "") {
  console.log(`${ok ? "PASS" : "FAIL"} - ${label}${extra ? " :: " + extra : ""}`);
  if (!ok) failed = true;
}

const SCHEMA = `
  CREATE TABLE IF NOT EXISTS orders (
    order_number   text PRIMARY KEY,
    created_at     timestamptz NOT NULL DEFAULT now(),
    status         text NOT NULL DEFAULT 'pending_confirmation',
    customer_name  text NOT NULL,
    phone          text NOT NULL,
    zone_name      text,
    total_egp      numeric,
    data           jsonb NOT NULL
  );
  CREATE INDEX IF NOT EXISTS orders_created_at_idx ON orders (created_at DESC);
  CREATE TABLE IF NOT EXISTS product_overrides (
    product_id text PRIMARY KEY,
    payload    jsonb NOT NULL,
    updated_at timestamptz NOT NULL DEFAULT now()
  );
`;

const order = {
  orderNumber: "HF-2026-0001",
  createdAt: new Date().toISOString(),
  status: "pending_confirmation",
  customerName: "أحمد محمد",
  phone: "01000000000",
  zoneId: "giza",
  zoneNameAr: "الجيزة",
  address: "شارع الهرم 12",
  deliverySlotAr: "اليوم 6-9 م",
  paymentMethod: "cod",
  paymentLabelAr: "الدفع عند الاستلام",
  items: [{ id: "fillet-solo", nameAr: "عرق فلتو صولو", qty: 2, weightKg: 1.5 }],
  subtotalEgp: 900,
  deliveryFeeEgp: 50,
  totalEgp: 950,
  hasMarketRateItems: false,
  requiresVipDeposit: false,
};

async function insertOrder(o: typeof order) {
  return sql`
    INSERT INTO orders (
      order_number, created_at, status, customer_name, phone, zone_name, total_egp, data
    ) VALUES (
      ${o.orderNumber}, ${o.createdAt}, ${o.status}, ${o.customerName}, ${o.phone},
      ${o.zoneNameAr ?? null}, ${o.totalEgp ?? null}, ${JSON.stringify(o)}::jsonb
    )
    ON CONFLICT (order_number) DO UPDATE SET
      status = EXCLUDED.status,
      customer_name = EXCLUDED.customer_name,
      phone = EXCLUDED.phone,
      zone_name = EXCLUDED.zone_name,
      total_egp = EXCLUDED.total_egp,
      data = EXCLUDED.data
  `;
}

const run = async () => {
  await db.exec(SCHEMA);
  check("schema creates (orders + index + product_overrides)", true);

  // --- insert & read back ---
  await insertOrder(order);
  const rows = (await sql`
    SELECT data FROM orders ORDER BY created_at DESC LIMIT ${200}
  `) as { data: any }[];
  check("insert then list returns 1 row", rows.length === 1, `got ${rows.length}`);
  check("Arabic text survives the round-trip", rows[0]?.data.customerName === "أحمد محمد",
    rows[0]?.data.customerName);
  check("items array kept intact", Array.isArray(rows[0]?.data.items) && rows[0].data.items.length === 1);
  check("numbers stay numbers", rows[0]?.data.totalEgp === 950, String(rows[0]?.data.totalEgp));

  // --- idempotent upsert on the same order number ---
  await insertOrder({ ...order, customerName: "أحمد محمد علي", totalEgp: 1000 });
  const after = (await sql`SELECT count(*)::int AS n FROM orders`) as { n: number }[];
  check("re-insert same orderNumber does not duplicate", after[0].n === 1, `rows=${after[0].n}`);
  const updated = (await sql`SELECT customer_name, total_egp FROM orders`) as any[];
  check("upsert updated the row", updated[0].customer_name === "أحمد محمد علي");

  // --- status change touches column + JSONB together ---
  await sql`
    UPDATE orders
       SET status = ${"confirmed"},
           data = jsonb_set(data, '{status}', to_jsonb(${"confirmed"}::text))
     WHERE order_number = ${"HF-2026-0001"}
  `;
  const st = (await sql`SELECT status, data->>'status' AS ds FROM orders`) as any[];
  check("status column updated", st[0].status === "confirmed");
  check("status inside JSONB updated too", st[0].ds === "confirmed", st[0].ds);

  // --- catalog overrides ---
  await sql`
    INSERT INTO product_overrides (product_id, payload, updated_at)
    VALUES (${"fillet-solo"}, ${JSON.stringify({ priceEgp: 720, inStock: true, updatedAt: new Date().toISOString() })}::jsonb, now())
    ON CONFLICT (product_id) DO UPDATE SET payload = EXCLUDED.payload, updated_at = now()
  `;
  const ov = (await sql`SELECT product_id, payload FROM product_overrides`) as any[];
  check("override saved", ov.length === 1 && ov[0].payload.priceEgp === 720);

  // --- delete one, then clear all ---
  const del = (await sql`
    DELETE FROM orders WHERE order_number = ${"HF-2026-0001"} RETURNING order_number
  `) as unknown[];
  check("delete returns the removed row", del.length === 1);

  await insertOrder({ ...order, orderNumber: "HF-2026-0002" });
  const cleared = (await sql`DELETE FROM orders RETURNING order_number`) as unknown[];
  check("clear all returns count", cleared.length === 1);

  console.log(failed ? "\nRESULT: FAILED" : "\nRESULT: ALL PASS");
  await db.close();
  process.exit(failed ? 1 : 0);
};

run().catch((error) => {
  console.error("CRASH", error);
  process.exit(1);
});
