/**
 * Proves the database itself refuses bad rows.
 *
 * Everything the app writes is already validated in TypeScript, but the
 * database is the last line of defence: a migration, a SQL console, a future
 * worker job or a typo can bypass the app completely. These tests connect
 * straight to the DB — no app code — and try to insert rows that must fail.
 *
 * Runs against a real Postgres socket server (PGlite) so it needs no network
 * and no credentials, and it calls `ensureSchema()`, which is the same code that
 * provisions the production tables. If a constraint is ever dropped from
 * `src/lib/db.ts`, this test goes red.
 *
 * Run:  npx tsx scripts/test-schema-guards.ts
 */
import { PGlite } from "@electric-sql/pglite";
import { PGLiteSocketServer } from "@electric-sql/pglite-socket";
import assert from "node:assert/strict";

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
  delete process.env.NEON_DATABASE_URL;

  const { ensureSchema } = await import("../src/lib/db");

  // The app's own connection pool is still open, so this file talks to the very
  // same PGlite instance in-process instead of opening a second socket to it.
  // Same database, same constraints — just no connection churn.
  const query = async <T,>(sql: string, params?: unknown[]): Promise<T[]> =>
    (await db.query<T>(sql, params as never[])).rows;

  // Same entry point production uses — constraints are created here.
  await ensureSchema();

  const insert = (values: string) =>
    query(
      `INSERT INTO orders (order_number, customer_name, phone, data)
       VALUES ('T-' || floor(random() * 100000)::text, ${values})`
    );

  await ok("schema creates the status constraint", async () => {
    const rows = await query<{ conname: string }>(
      `SELECT conname FROM pg_constraint WHERE conname = 'orders_status_check'`
    );
    assert.equal(rows.length, 1);
  });

  await ok("schema creates the phone constraint", async () => {
    const rows = await query<{ conname: string }>(
      `SELECT conname FROM pg_constraint WHERE conname = 'orders_phone_check'`
    );
    assert.equal(rows.length, 1);
  });

  await ok("schema creates the total constraint", async () => {
    const rows = await query<{ conname: string }>(
      `SELECT conname FROM pg_constraint WHERE conname = 'orders_total_check'`
    );
    assert.equal(rows.length, 1);
  });

  await ok("schema creates the status+date index", async () => {
    const rows = await query<{ indexname: string }>(
      `SELECT indexname FROM pg_indexes
        WHERE schemaname = 'public' AND indexname = 'orders_status_created_idx'`
    );
    assert.equal(rows.length, 1);
  });

  for (const bad of ["حالة وهمية", "delivered ", "DELIVERED", ""]) {
    await ok(`rejects unknown status ${JSON.stringify(bad)}`, async () => {
      await assert.rejects(
        query(
          `INSERT INTO orders (order_number, customer_name, phone, status, data)
           VALUES ('T-BAD-' || floor(random() * 100000)::text, 'x', '01153079081', $1, '{}')`,
          [bad]
        )
      );
    });
  }

  await ok("rejects a phone shorter than 8 characters", async () => {
    await assert.rejects(insert(`'x', '12', '{}'`));
  });

  await ok("rejects a blank phone", async () => {
    await assert.rejects(insert(`'x', '   ', '{}'`));
  });

  await ok("rejects a negative total", async () => {
    await assert.rejects(
      query(
        `INSERT INTO orders (order_number, customer_name, phone, total_egp, data)
         VALUES ('T-3', 'x', '01153079081', -1, '{}')`
      )
    );
  });

  await ok("allows a NULL total (price quoted later)", async () => {
    await insert(`'x', '01153079081', '{}'`);
    const rows = await query<{ total_egp: string | null }>(
      `SELECT total_egp FROM orders WHERE total_egp IS NULL`
    );
    assert.ok(rows.length >= 1);
  });

  await ok("accepts all four real statuses", async () => {
    const statuses = ["pending_confirmation", "confirmed", "preparing", "delivered"];
    for (const [index, status] of statuses.entries()) {
      await query(
        `INSERT INTO orders (order_number, customer_name, phone, status, data)
         VALUES ($1, 'x', '01153079081', $2, '{}')`,
        [`T-OK-${index}`, status]
      );
    }
    const rows = await query<{ n: string }>(
      `SELECT count(*)::text AS n FROM orders
        WHERE order_number LIKE 'T-OK-%' AND status = ANY($1::text[])`,
      [statuses]
    );
    assert.equal(rows[0].n, "4");
  });

  await ok("records the old payload before a price is overwritten", async () => {
    await query(
      `INSERT INTO product_overrides (product_id, payload) VALUES ('p1', '{"priceEgp":460}'::jsonb)`
    );
    await query(
      `UPDATE product_overrides SET payload = '{"priceEgp":4600}'::jsonb WHERE product_id = 'p1'`
    );
    const rows = await query<{ payload: { priceEgp: number } }>(
      `SELECT payload FROM product_override_history WHERE product_id = 'p1'`
    );
    assert.equal(rows.length, 1, "نسخة واحدة للقيمة القديمة");
    assert.equal(rows[0].payload.priceEgp, 460, "السعر القديم محفوظ");
  });

  await ok("does not log history for the first insert", async () => {
    const rows = await query<{ n: string }>(
      `SELECT count(*)::text AS n FROM product_override_history WHERE product_id = 'p2'`
    );
    await query(
      `INSERT INTO product_overrides (product_id, payload) VALUES ('p2', '{"priceEgp":100}'::jsonb)`
    );
    const after = await query<{ n: string }>(
      `SELECT count(*)::text AS n FROM product_override_history WHERE product_id = 'p2'`
    );
    assert.equal(after[0].n, "0", "مفيش قيمة قديمة في أول كتابة");
    assert.equal(rows[0].n, "0");
  });

  await ok("keeps the payload of a deleted override", async () => {
    await query(`DELETE FROM product_overrides WHERE product_id = 'p2'`);
    const rows = await query<{ payload: { priceEgp: number } }>(
      `SELECT payload FROM product_override_history WHERE product_id = 'p2'`
    );
    assert.equal(rows.length, 1);
    assert.equal(rows[0].payload.priceEgp, 100);
  });

  await ok("saving the same payload twice logs nothing", async () => {
    await query(
      `UPDATE product_overrides SET payload = '{"priceEgp":4600}'::jsonb WHERE product_id = 'p1'`
    );
    const rows = await query<{ n: string }>(
      `SELECT count(*)::text AS n FROM product_override_history WHERE product_id = 'p1'`
    );
    assert.equal(rows[0].n, "1", "لسه نسخة واحدة — مفيش تكرار");
  });

  await server.stop();
  await db.close();

  console.log("");
  console.log(`${passed}/${passed + failed} PASS`);
  if (failed > 0) process.exit(1);
}

main();
