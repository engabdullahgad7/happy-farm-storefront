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

function pool(): Pool {
  const url = connectionString();
  if (!url) throw new Error("database_not_configured");
  if (!cachedPool) {
    const isLocal = url.includes("localhost") || url.includes("127.0.0.1");
    cachedPool = new Pool({
      connectionString: url,
      // Managed providers require TLS. Local Postgres usually has none.
      ssl: isLocal ? undefined : { rejectUnauthorized: false },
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

async function query<T>(text: string, params: unknown[] = []): Promise<T[]> {
  const client: PoolClient = await pool().connect();
  try {
    const res = await client.query(text, params);
    return res.rows as T[];
  } finally {
    client.release();
  }
}

/**
 * Creates the tables the dashboard needs. Safe to run on every boot.
 * Memoised per process so concurrent first requests run it once, not N times.
 */
export async function ensureSchema(): Promise<void> {
  if (!schemaReady) {
    schemaReady = (async () => {
      await query(`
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
      `);
      await query(`
        CREATE INDEX IF NOT EXISTS orders_created_at_idx
          ON orders (created_at DESC)
      `);
      await query(`
        CREATE TABLE IF NOT EXISTS product_overrides (
          product_id text PRIMARY KEY,
          payload    jsonb NOT NULL,
          updated_at timestamptz NOT NULL DEFAULT now()
        )
      `);

      // ── Constraints ──────────────────────────────────────────────────────
      // The TypeScript types already say status is one of four strings, but the
      // database accepted anything: a typo, a half-finished migration or a hand
      // -written INSERT could leave a status the dashboard cannot render, and
      // ORDER_STATUS_META[order.status] would come back undefined.
      //
      // Added with NOT VALID so an existing bad row cannot block the deploy;
      // it still applies to every new write, so the table gets stricter from
      // now on without a rewrite.
      await query(`
        DO $$
        BEGIN
          IF NOT EXISTS (
            SELECT 1 FROM pg_constraint WHERE conname = 'orders_status_check'
          ) THEN
            ALTER TABLE orders
              ADD CONSTRAINT orders_status_check
              CHECK (status IN (
                'pending_confirmation','confirmed','preparing','delivered'
              )) NOT VALID;
          END IF;
        END $$;
      `);

      // A phone number is how the farm reaches the customer. An empty or junk
      // value is a lost order, so refuse it at write time rather than find out
      // when the driver cannot call.
      await query(`
        DO $$
        BEGIN
          IF NOT EXISTS (
            SELECT 1 FROM pg_constraint WHERE conname = 'orders_phone_check'
          ) THEN
            ALTER TABLE orders
              ADD CONSTRAINT orders_phone_check
              CHECK (length(btrim(phone)) BETWEEN 8 AND 20) NOT VALID;
          END IF;
        END $$;
      `);

      // Money must never be negative. total_egp is nullable on purpose (a
      // market-rate basket is quoted by the farm), so the check has to allow
      // NULL explicitly.
      await query(`
        DO $$
        BEGIN
          IF NOT EXISTS (
            SELECT 1 FROM pg_constraint WHERE conname = 'orders_total_check'
          ) THEN
            ALTER TABLE orders
              ADD CONSTRAINT orders_total_check
              CHECK (total_egp IS NULL OR total_egp >= 0) NOT VALID;
          END IF;
        END $$;
      `);

      // ── Undo history for product edits ───────────────────────────────────
      // A price change is a one-row UPDATE. Without history, typing 4600
      // instead of 460 overwrites the old price and there is nothing to
      // compare against afterwards — the database has no memory of what it
      // used to say.
      //
      // The trigger records every version BEFORE it is overwritten, so the
      // previous payload is always recoverable. On INSERT there is no previous
      // version yet (NEW/OLD is NULL), and those rows are skipped.
      await query(`
        CREATE TABLE IF NOT EXISTS product_override_history (
          id         bigserial PRIMARY KEY,
          product_id text        NOT NULL,
          payload    jsonb       NOT NULL,
          saved_at   timestamptz NOT NULL DEFAULT now()
        )
      `);

      await query(`
        CREATE INDEX IF NOT EXISTS product_override_history_product_idx
          ON product_override_history (product_id, saved_at DESC)
      `);

      await query(`
        CREATE OR REPLACE FUNCTION record_product_override_history()
        RETURNS trigger AS $body$
        BEGIN
          IF TG_OP = 'UPDATE' AND OLD.payload IS DISTINCT FROM NEW.payload THEN
            INSERT INTO product_override_history (product_id, payload, saved_at)
            VALUES (OLD.product_id, OLD.payload, now());
          ELSIF TG_OP = 'DELETE' THEN
            INSERT INTO product_override_history (product_id, payload, saved_at)
            VALUES (OLD.product_id, OLD.payload, now());
          END IF;
          RETURN NULL;
        END;
        $body$ LANGUAGE plpgsql
      `);

      await query(`
        DO $do$
        BEGIN
          IF NOT EXISTS (
            SELECT 1 FROM pg_trigger WHERE tgname = 'product_override_history_trg'
          ) THEN
            CREATE TRIGGER product_override_history_trg
              AFTER UPDATE OR DELETE ON product_overrides
              FOR EACH ROW EXECUTE FUNCTION record_product_override_history();
          END IF;
        END $do$;
      `);

      // ── Indexes ──────────────────────────────────────────────────────────
      // The dashboard filters by status and sorts by date; without this the
      // planner falls back to a sequential scan once the log grows.
      await query(`
        CREATE INDEX IF NOT EXISTS orders_status_created_idx
          ON orders (status, created_at DESC)
      `);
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
