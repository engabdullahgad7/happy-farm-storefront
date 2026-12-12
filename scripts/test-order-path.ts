/**
 * Proves the real order path end to end: orderStore -> lib/db -> TCP Postgres.
 *
 * The unit test in test-wire-postgres.ts calls `lib/db` directly. This one goes
 * one layer up, through `saveOrderRecord` / `listOrderRecords` — the functions
 * the API route actually calls — so a mistake in the store's Neon-first branch
 * would show up here and not in production.
 *
 * Run:  npx tsx scripts/test-order-path.ts
 */
import { PGlite } from "@electric-sql/pglite";
import { PGLiteSocketServer } from "@electric-sql/pglite-socket";
import assert from "node:assert/strict";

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

  const store = await import("../src/server/orderStore");
  const lib = await import("../src/lib/db");

  let pass = 0;
  const ok = (l: string) => { pass += 1; console.log(`  ✓ ${l}`); };

  assert.equal(lib.isPersistentStorage(), true);
  ok("store reports persistent storage");

  const order = {
    orderNumber: "HF-ORD-9001",
    createdAt: new Date().toISOString(),
    status: "pending_confirmation",
    customerName: "عميل اختبار",
    phone: "01153079081",
    zoneNameAr: "الجيزة",
    totalEgp: 1250,
    items: [{ productId: "p1", nameAr: "بفتيك", weightKg: 1, qty: 2 }],
    paymentMethod: "cash_on_delivery",
  } as unknown as Parameters<typeof store.saveOrderRecord>[0];

  await store.saveOrderRecord(order);
  ok("saveOrderRecord() writes without throwing");

  // The real check: does the row exist in Postgres, not only in /tmp?
  const direct = await lib.listOrders();
  assert.equal(direct.length, 1);
  assert.equal(direct[0].orderNumber, "HF-ORD-9001");
  assert.equal(direct[0].totalEgp, 1250);
  ok("row is in Postgres (read back through the db layer)");

  const viaStore = await store.listOrderRecords();
  assert.ok(viaStore.some((o) => o.orderNumber === "HF-ORD-9001"));
  ok("listOrderRecords() reads it back");

  // Status change must reach the JSONB copy too, or the dashboard shows stale data.
  await store.setOrderStatus("HF-ORD-9001", "confirmed");
  const reloaded = (await lib.listOrders())[0];
  assert.equal(reloaded.status, "confirmed");
  ok("setOrderStatus() persists");

  // Deleting from the dashboard must actually delete from Postgres.
  assert.equal(await store.deleteOrderRecord("HF-ORD-9001"), true);
  assert.equal((await lib.listOrders()).length, 0);
  ok("deleteOrderRecord() removes the row");

  await server.stop();
  await db.close();
  console.log(`\n${pass}/6 PASS`);
  process.exit(0);
}

main().catch((e) => { console.error("\n✗ FAIL:", e.message); process.exit(1); });
