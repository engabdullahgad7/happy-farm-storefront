/**
 * Postgres — the permanent home for orders (provider-agnostic).
 *
 * History: this file started on Neon (`@neondatabase/serverless`). That driver
 * posts every query to `https://<host>/sql`, which is a Neon-only endpoint.
 * Verified against the driver source: a Prisma Postgres host
 * (`pooled.db.prisma.io`) is rewritten to `https://api.db.prisma.io/sql`,
 * which does not exist. So the driver had to go before the database changed.
 *
 * This version talks TCP Postgres through `pg`, which works with any provider
 * that hands out a standard connection string: Prisma Postgres, Nile, Neon,
 * Supabase, Aiven, or a local Postgres. The public surface is unchanged
 * (`isDatabaseConfigured`, `ensureSchema`, `saveOrder`, `listOrders`,
 * `deleteOrder`, `clearOrders`, `updateOrderStatus`, `listProductOverrides`,
 * `saveProductOverride`), so no route handler or page needed to change.
 *
 * Connection source, in order:
 *   1. DATABASE_URL_POOLED / DATABASE_URL / POSTGRES_URL  (Prisma on Vercel
 *      sets DATABASE_URL to the *direct* host and DATABASE_URL_POOLED to the
 *      pooled one — application traffic should use the pooled string.)
 *   2. NEON_DATABASE_URL — legacy name, kept so an existing env keeps working.
 *
 * Orders are stored with the immutable facts as real columns (so the dashboard
 * can filter and sort) plus the full record as JSONB, which stays the source of
 * truth for the app: adding a field to OrderRecord needs no migration.
 */
import { Pool, type PoolClient } from "pg";
import type { OrderRecord, OrderStatus, ProductOverride } from "@/types/store";
import { runMigrations } from "./migrate";

/**
 * One pool per process. Vercel reuses a warm function instance, so creating a
 * pool at module scope lets concurrent requests on that instance share
 * connections instead of opening one each.
 */
let cachedPool: Pool | null = null;
let schemaReady: Promise<void> | null = null;

function connectionString(): string | null {
  const url =
    process.env.DATABASE_URL_POOLED ||
    process.env.POSTGRES_URL_POOLED ||
    process.env.DATABASE_URL ||
    process.env.POSTGRES_URL ||
    process.env.NEON_DATABASE_URL ||
    "";
  if (!url.startsWith("postgres")) return null;
  if (url.includes("your-") || url.includes("example") || url.includes("PLACEHOLDER")) {
    return null;
  }
  return url;
}

/** True only when a real Postgres connection string is present. */
export function isDatabaseConfigured(): boolean {
  return connectionString() !== null;
}

/** True when orders are being persisted outside the serverless /tmp scratch dir. */
export function isPersistentStorage(): boolean {
  return isDatabaseConfigured();
}

export function getDatabaseSslOptions(
  url: string,
  rejectUnauthorizedSetting = process.env.DB_SSL_REJECT_UNAUTHORIZED
): { rejectUnauthorized: boolean } | undefined {
  const isLocal = url.includes("localhost") || url.includes("127.0.0.1");
  if (isLocal) return undefined;
  return { rejectUnauthorized: rejectUnauthorizedSetting !== "false" };
}

/** Closes the process pool during orderly shutdown or integration-test teardown. */
export async function closeDatabasePool(): Promise<void> {
  if (!cachedPool) return;
  const activePool = cachedPool;
  cachedPool = null;
  schemaReady = null;
  await activePool.end();
}

function pool(): Pool {
  const url = connectionString();
  if (!url) throw new Error("database_not_configured");
  if (!cachedPool) {
    cachedPool = new Pool({
      connectionString: url,
      // Managed providers require TLS. Verify certificates by default; only use
      // the explicit opt-out temporarily for a provider with a private CA.
      ssl: getDatabaseSslOptions(url),
      max: 3,                  // free tiers cap pooled connections low
      idleTimeoutMillis: 20_000,
      connectionTimeoutMillis: 10_000,
    });
    // A pool error must never crash the lambda.
    cachedPool.on("error", (err) => {
      console.error("[db] idle client error", err.message);
    });
  }
  return cachedPool;
}

/**
 * Exported so feature modules (activity log, analytics) can read and write
 * their own tables without duplicating the pool logic or reaching into
 * private state.
 */
export async function query<T>(text: string, params: unknown[] = []): Promise<T[]> {
  const client: PoolClient = await pool().connect();
  try {
    const res = await client.query(text, params);
    return res.rows as T[];
  } finally {
    client.release();
  }
}

/**
 * Runs several statements on ONE connection, inside a transaction.
 *
 * This exists because `query()` above checks a client out of the pool for
 * every single call. Calling `query("BEGIN")`, then `query(sql)`, then
 * `query("COMMIT")` would send those three statements on up to three
 * different connections — so `BEGIN` would open a transaction on a connection
 * that nobody else is using, and the `COMMIT` would commit nothing. The
 * failure is silent: every statement succeeds, and the rollback guarantee is
 * simply gone.
 *
 * A real transaction needs the same client throughout, which is what this
 * helper guarantees.
 */
export async function withTransaction<T>(
  fn: (run: <R>(text: string, params?: unknown[]) => Promise<R[]>) => Promise<T>
): Promise<T> {
  const client: PoolClient = await pool().connect();
  try {
    await client.query("BEGIN");
    const run = async <R>(text: string, params: unknown[] = []): Promise<R[]> => {
      const res = await client.query(text, params);
      return res.rows as R[];
    };
    const result = await fn(run);
    await client.query("COMMIT");
    return result;
  } catch (error) {
    try {
      await client.query("ROLLBACK");
    } catch {
      // The connection may already be dead; nothing left to roll back.
    }
    throw error;
  } finally {
    client.release();
  }
}

/**
 * Brings the database up to date by running any migrations that have not been
 * applied yet. Memoised per process: a warm serverless instance pays this once.
 *
 * The migration list lives in `src/lib/schema.ts` and the runner in
 * `src/lib/migrate.ts` — this function only supplies the connection, because
 * the runner needs a real transaction, and a transaction needs one client.
 */
export async function ensureSchema(): Promise<void> {
  if (!schemaReady) {
    schemaReady = (async () => {
      const results = await withTransaction((run) =>
        runMigrations(
          async <R>(text: string, params?: unknown[]) => run<R>(text, params),
          { verbose: false }
        )
      );
      const applied = results.filter((r) => r.applied).length;
      if (applied > 0) {
        console.log(`[db] applied ${applied} migration(s)`);
      }
    })().catch((err) => {
      // Let the next call retry instead of caching the failure forever.
      schemaReady = null;
      throw err;
    });
  }
  return schemaReady;
}

function rowToOrder(row: { data: unknown }): OrderRecord {
  return row.data as OrderRecord;
}

/** Inserts or replaces one order (the order number is the idempotency key). */
export async function saveOrder(order: OrderRecord): Promise<void> {
  await ensureSchema();
  await query(
    `
    INSERT INTO orders (
      order_number, created_at, status, customer_name, phone, zone_name, total_egp, data
    ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8::jsonb)
    ON CONFLICT (order_number) DO UPDATE SET
      status        = EXCLUDED.status,
      customer_name = EXCLUDED.customer_name,
      phone         = EXCLUDED.phone,
      zone_name     = EXCLUDED.zone_name,
      total_egp     = EXCLUDED.total_egp,
      data          = EXCLUDED.data
    `,
    [
      order.orderNumber,
      order.createdAt,
      order.status,
      order.customerName,
      order.phone,
      order.zoneNameAr ?? null,
      order.totalEgp ?? null,
      JSON.stringify(order),
    ]
  );
}

/**
 * Newest first, capped for the dashboard.
 *
 * The `order_number` tiebreaker is not decoration: two orders placed in the
 * same second share a `created_at`, and without a second sort key Postgres is
 * free to return them in either order — so a refresh could show the same page
 * twice or skip a row. Deterministic order matters more than the microseconds.
 */
export async function listOrders(limit = 200): Promise<OrderRecord[]> {
  await ensureSchema();
  const rows = await query<{ data: unknown }>(
    `SELECT data FROM orders
      ORDER BY created_at DESC, order_number DESC
      LIMIT $1`,
    [limit]
  );
  return rows.map(rowToOrder);
}

/** Paginated order feed for the authenticated admin dashboard. */
export async function getOrderByNumber(orderNumber: string): Promise<OrderRecord | null> {
  await ensureSchema();
  const rows = await query<{
    data: unknown;
    order_number: string;
    created_at: Date | string;
    status: OrderStatus;
    customer_name: string;
    phone: string;
    total_egp: string | number | null;
  }>(
    `SELECT data, order_number, created_at, status, customer_name, phone, total_egp
       FROM orders
      WHERE order_number = $1
      LIMIT 1`,
    [orderNumber]
  );
  if (!rows.length) return null;
  const row = rows[0];
  const data = row.data as OrderRecord;
  return {
    ...data,
    customerName: data.customerName || row.customer_name,
    phone: data.phone || row.phone,
    totalEgp: typeof data.totalEgp === "number" ? data.totalEgp : Number(row.total_egp ?? 0),
    orderNumber: row.order_number,
    createdAt: new Date(row.created_at).toISOString(),
    status: row.status,
  };
}

export async function listOrdersForDemand(filters: {
  status: string;
  startDate: string | null;
  endDate: string | null;
}): Promise<OrderRecord[]> {
  await ensureSchema();
  const conditions: string[] = [];
  const values: unknown[] = [];
  if (filters.status === "open") {
    conditions.push("status <> 'delivered'");
  } else if (filters.status !== "all") {
    values.push(filters.status);
    conditions.push(`status = $${values.length}`);
  }
  if (filters.startDate) {
    values.push(filters.startDate);
    conditions.push(`(created_at AT TIME ZONE 'Africa/Cairo')::date >= $${values.length}::date`);
  }
  if (filters.endDate) {
    values.push(filters.endDate);
    conditions.push(`(created_at AT TIME ZONE 'Africa/Cairo')::date <= $${values.length}::date`);
  }
  const where = conditions.length ? `WHERE ${conditions.join(" AND ")}` : "";
  const rows = await query<{
    data: unknown;
    order_number: string;
    created_at: Date | string;
    status: OrderStatus;
  }>(
    `SELECT data, order_number, created_at, status
       FROM orders ${where}
      ORDER BY created_at DESC, order_number DESC`,
    values
  );
  return rows.map((row) => ({
    ...(row.data as OrderRecord),
    orderNumber: row.order_number,
    createdAt: new Date(row.created_at).toISOString(),
    status: row.status,
  }));
}

export async function listOrderPage(
  limit = 50,
  offset = 0
): Promise<{ orders: OrderRecord[]; total: number; totalRevenueEgp: number }> {
  await ensureSchema();
  const safeLimit = Math.max(1, Math.min(100, Math.floor(limit)));
  const safeOffset = Math.max(0, Math.floor(offset));
  const rows = await query<{ data: unknown }>(
    `SELECT data FROM orders
      ORDER BY created_at DESC, order_number DESC
      LIMIT $1 OFFSET $2`,
    [safeLimit, safeOffset]
  );
  const totals = await query<{ total: string | number; total_revenue_egp: string | number }>(
    `SELECT count(*) AS total, coalesce(sum(total_egp), 0) AS total_revenue_egp
       FROM orders`
  );
  return {
    orders: rows.map(rowToOrder),
    total: Number(totals[0]?.total ?? 0),
    totalRevenueEgp: Number(totals[0]?.total_revenue_egp ?? 0),
  };
}

export async function deleteOrder(orderNumber: string): Promise<boolean> {
  await ensureSchema();
  const rows = await query<{ order_number: string }>(
    `DELETE FROM orders WHERE order_number = $1 RETURNING order_number`,
    [orderNumber]
  );
  return rows.length > 0;
}

export async function clearOrders(): Promise<number> {
  await ensureSchema();
  const rows = await query<{ order_number: string }>(
    `DELETE FROM orders RETURNING order_number`
  );
  return rows.length;
}

export async function updateOrderStatus(
  orderNumber: string,
  status: OrderStatus
): Promise<boolean> {
  await ensureSchema();
  const rows = await query<{ order_number: string }>(
    `UPDATE orders
        SET status = $1,
            data   = jsonb_set(data, '{status}', to_jsonb($1::text))
      WHERE order_number = $2
      RETURNING order_number`,
    [status, orderNumber]
  );
  return rows.length > 0;
}

/* ---------------------------------------------------------------- catalog --- */

export async function listProductOverrides(): Promise<
  Record<string, ProductOverride>
> {
  await ensureSchema();
  const rows = await query<{ product_id: string; payload: ProductOverride }>(
    `SELECT product_id, payload FROM product_overrides`
  );
  const out: Record<string, ProductOverride> = {};
  for (const row of rows) out[row.product_id] = row.payload;
  return out;
}

export async function saveProductOverride(
  productId: string,
  override: ProductOverride
): Promise<void> {
  await ensureSchema();
  await query(
    `
    INSERT INTO product_overrides (product_id, payload, updated_at)
    VALUES ($1, $2::jsonb, now())
    ON CONFLICT (product_id) DO UPDATE SET
      payload    = EXCLUDED.payload,
      updated_at = now()
    `,
    [productId, JSON.stringify(override)]
  );
}

export async function saveProductOverrides(
  updates: Array<{ productId: string; override: ProductOverride }>
): Promise<void> {
  await ensureSchema();
  await withTransaction(async (run) => {
    for (const { productId, override } of updates) {
      await run(
        `
        INSERT INTO product_overrides (product_id, payload, updated_at)
        VALUES ($1, $2::jsonb, now())
        ON CONFLICT (product_id) DO UPDATE SET
          payload    = EXCLUDED.payload,
          updated_at = now()
        `,
        [productId, JSON.stringify(override)]
      );
    }
  });
}
