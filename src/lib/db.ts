/**
 * Neon Postgres — the permanent home for orders.
 *
 * Neon replaced Supabase at the owner's request. The public surface stays the
 * same shape the rest of the app already used (`isDatabaseConfigured`,
 * `saveOrder`, `listOrders`, `deleteOrder`, `clearOrders`, `updateOrderStatus`
 * and `saveProductOverride`), so route handlers and pages did not need to change.
 *
 * Driver choice: `@neondatabase/serverless` over HTTP. Each query is one fetch,
 * with no TCP pool to leak between function invocations — the failure mode that
 * bites `pg` behind Vercel's serverless functions. For a handful of queries per
 * order that cost is irrelevant and the reliability is worth more.
 *
 * Orders are stored with the immutable facts as real columns (so the dashboard
 * can filter and sort them) plus the full record as JSONB. The JSONB copy is the
 * source of truth for the app: adding a field to OrderRecord needs no migration.
 */
import { neon } from "@neondatabase/serverless";
import type { OrderRecord, OrderStatus, ProductOverride } from "@/types/store";

let cachedSql: ReturnType<typeof neon> | null = null;

function connectionString(): string | null {
  const url =
    process.env.DATABASE_URL ||
    process.env.POSTGRES_URL ||
    process.env.NEON_DATABASE_URL ||
    "";
  if (!url.startsWith("postgres")) return null;
  if (url.includes("your-") || url.includes("example")) return null;
  return url;
}

/** True only when a real Neon connection string is present. */
export function isDatabaseConfigured(): boolean {
  return connectionString() !== null;
}

/** True when orders are being persisted outside the serverless /tmp scratch dir. */
export function isPersistentStorage(): boolean {
  return isDatabaseConfigured();
}

function sql() {
  const url = connectionString();
  if (!url) throw new Error("database_not_configured");
  if (!cachedSql) cachedSql = neon(url);
  return cachedSql;
}

/** Creates the tables the dashboard needs. Safe to run on every boot. */
export async function ensureSchema(): Promise<void> {
  const db = sql();
  await db`
    CREATE TABLE IF NOT EXISTS orders (
      order_number   text PRIMARY KEY,
      created_at     timestamptz NOT NULL DEFAULT now(),
      status         text NOT NULL DEFAULT 'pending_confirmation',
      customer_name  text NOT NULL,
      phone          text NOT NULL,
      zone_name      text,
      total_egp      numeric,
      data           jsonb NOT NULL
    )
  `;
  await db`
    CREATE INDEX IF NOT EXISTS orders_created_at_idx
      ON orders (created_at DESC)
  `;
  await db`
    CREATE TABLE IF NOT EXISTS product_overrides (
      product_id text PRIMARY KEY,
      payload    jsonb NOT NULL,
      updated_at timestamptz NOT NULL DEFAULT now()
    )
  `;
}

function rowToOrder(row: { data: unknown }): OrderRecord {
  return row.data as OrderRecord;
}

/** Inserts or replaces one order (the order number is the idempotency key). */
export async function saveOrder(order: OrderRecord): Promise<void> {
  const db = sql();
  await db`
    INSERT INTO orders (
      order_number, created_at, status, customer_name, phone, zone_name, total_egp, data
    ) VALUES (
      ${order.orderNumber},
      ${order.createdAt},
      ${order.status},
      ${order.customerName},
      ${order.phone},
      ${order.zoneNameAr ?? null},
      ${order.totalEgp ?? null},
      ${JSON.stringify(order)}::jsonb
    )
    ON CONFLICT (order_number) DO UPDATE SET
      status        = EXCLUDED.status,
      customer_name = EXCLUDED.customer_name,
      phone         = EXCLUDED.phone,
      zone_name     = EXCLUDED.zone_name,
      total_egp     = EXCLUDED.total_egp,
      data          = EXCLUDED.data
  `;
}

/** Newest first, capped for the dashboard. */
export async function listOrders(limit = 200): Promise<OrderRecord[]> {
  const db = sql();
  const rows = await db`
    SELECT data FROM orders ORDER BY created_at DESC LIMIT ${limit}
  `;
  return (rows as { data: unknown }[]).map(rowToOrder);
}

export async function deleteOrder(orderNumber: string): Promise<boolean> {
  const db = sql();
  const rows = await db`
    DELETE FROM orders WHERE order_number = ${orderNumber} RETURNING order_number
  `;
  return (rows as unknown[]).length > 0;
}

export async function clearOrders(): Promise<number> {
  const db = sql();
  const rows = await db`DELETE FROM orders RETURNING order_number`;
  return (rows as unknown[]).length;
}

export async function updateOrderStatus(
  orderNumber: string,
  status: OrderStatus
): Promise<boolean> {
  const db = sql();
  const rows = await db`
    UPDATE orders
       SET status = ${status},
           data = jsonb_set(data, '{status}', to_jsonb(${status}::text))
     WHERE order_number = ${orderNumber}
    RETURNING order_number
  `;
  return (rows as unknown[]).length > 0;
}

/* ---------------------------------------------------------------- catalog --- */

export async function listProductOverrides(): Promise<
  Record<string, ProductOverride>
> {
  const db = sql();
  const rows = await db`SELECT product_id, payload FROM product_overrides`;
  const out: Record<string, ProductOverride> = {};
  for (const row of rows as { product_id: string; payload: ProductOverride }[]) {
    out[row.product_id] = row.payload;
  }
  return out;
}

export async function saveProductOverride(
  productId: string,
  override: ProductOverride
): Promise<void> {
  const db = sql();
  await db`
    INSERT INTO product_overrides (product_id, payload, updated_at)
    VALUES (${productId}, ${JSON.stringify(override)}::jsonb, now())
    ON CONFLICT (product_id) DO UPDATE SET
      payload    = EXCLUDED.payload,
      updated_at = now()
  `;
}
