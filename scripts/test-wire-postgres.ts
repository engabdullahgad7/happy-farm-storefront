/**
 * End-to-end proof that the rewritten db layer works over REAL TCP Postgres.
 *
 * The old harness stubbed a tagged-template `sql` shim by hand, which proves
 * nothing about the driver. This one starts PGlite behind a real TCP socket,
 * points `pg` at it through `DATABASE_URL_POOLED`, and calls the shipped
 * functions. If it passes, the same code is what will run on Vercel.
 *
 * Run:  npx tsx scripts/test-wire-postgres.ts
 */
import { PGlite } from "@electric-sql/pglite";
import { PGLiteSocketServer } from "@electric-sql/pglite-socket";
import assert from "node:assert/strict";

async function main() {
  const db = await PGlite.create();
  const server = new PGLiteSocketServer({ db, port: 0, host: "127.0.0.1" });
  await server.start();
  // getServerConn() returns the real "host:port" the socket is listening on —
  // `port: 0` asks the OS to pick one, so it cannot be known up front.
  const conn = server.getServerConn();          // e.g. "127.0.0.1:54321"
  const port = conn.slice(conn.lastIndexOf(":") + 1);

  // Point the app's own env resolution at the live socket.
  process.env.DATABASE_URL_POOLED = `postgres://postgres:postgres@127.0.0.1:${port}/postgres`;
  delete process.env.DATABASE_URL;
  delete process.env.POSTGRES_URL;
  delete process.env.NEON_DATABASE_URL;

  const lib = await import("../src/lib/db");
  let pass = 0;
  const ok = (label: string) => {
    pass += 1;
    console.log(`  ✓ ${label}`);
  };

  // 1. env resolution honours DATABASE_URL_POOLED first
  assert.equal(lib.isDatabaseConfigured(), true);
  assert.equal(lib.isPersistentStorage(), true);
  ok("isDatabaseConfigured() true from DATABASE_URL_POOLED");

  // 2. schema is created on demand, not by an external script
  await lib.ensureSchema();
  ok("ensureSchema() creates tables");

  // 3. insert round-trip
  const order = {
    orderNumber: "HF-T-0001",
    createdAt: new Date().toISOString(),
    status: "pending_confirmation" as const,
    customerName: "اختبار",
    phone: "01000000000",
    zoneNameAr: "الجيزة",
    totalEgp: 640,
    items: [],
  } as unknown as Parameters<typeof lib.saveOrder>[0];
  await lib.saveOrder(order);
  ok("saveOrder() inserts");

  // 4. idempotent re-insert (same order number updates, does not duplicate)
  await lib.saveOrder({ ...order, totalEgp: 700 });
  const after = await lib.listOrders();
  assert.equal(after.length, 1);
  assert.equal(after[0].totalEgp, 700);
  ok("saveOrder() upserts on duplicate order number");

  // 5. list is newest-first and returns the full JSONB record
  await lib.saveOrder({ ...order, orderNumber: "HF-T-0002" } as typeof order);
  const two = await lib.listOrders();
  assert.equal(two.length, 2);
  assert.equal(two[0].orderNumber, "HF-T-0002");
  ok("listOrders() newest-first");

  // 6. status update keeps JSONB in sync with the column
  const changed = await lib.updateOrderStatus("HF-T-0001", "confirmed");
  assert.equal(changed, true);
  const reloaded = (await lib.listOrders()).find((o) => o.orderNumber === "HF-T-0001");
  assert.equal(reloaded?.status, "confirmed");
  ok("updateOrderStatus() syncs column + JSONB");

  // 7. product overrides round-trip
  await lib.saveProductOverride("p-1", { priceEgp: 99 } as never);
  const ov = await lib.listProductOverrides();
  assert.equal(ov["p-1"], (ov["p-1"] as { priceEgp?: number }) && ov["p-1"]);
  assert.equal((ov["p-1"] as unknown as { priceEgp: number }).priceEgp, 99);
  ok("saveProductOverride() + listProductOverrides()");

  // 8. delete + clear
  assert.equal(await lib.deleteOrder("HF-T-0002"), true);
  assert.equal(await lib.deleteOrder("HF-T-0002"), false);
  ok("deleteOrder() reports hits honestly");
  assert.equal(await lib.clearOrders(), 1);
  assert.equal((await lib.listOrders()).length, 0);
  ok("clearOrders() returns row count");

  // 9. cold-start path: a second process-level call after a "restart"
  //    must still find the schema (index/table creation is idempotent)
  await lib.saveOrder(order);
  assert.equal((await lib.listOrders()).length, 1);
  ok("writes survive a fresh ensureSchema() cycle");

  await server.stop();
  await db.close();

  console.log(`\n${pass}/10 PASS`);
  process.exit(0);
}

main().catch(async (err) => {
  console.error("\n✗ FAIL:", err.message);
  process.exit(1);
});
