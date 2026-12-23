import assert from "node:assert/strict";
import { PGlite } from "@electric-sql/pglite";
import { PGLiteSocketServer } from "@electric-sql/pglite-socket";

async function main() {
  const db = await PGlite.create();
  const server = new PGLiteSocketServer({ db, port: 0, host: "127.0.0.1" });
  await server.start();
  const conn = server.getServerConn();
  const port = conn.slice(conn.lastIndexOf(":") + 1);

  process.env.DATABASE_URL_POOLED = `postgres://postgres:postgres@127.0.0.1:${port}/postgres`;
  process.env.RATE_LIMIT_SALT = "test-only-rate-limit-salt-not-a-production-secret";
  for (const name of ["DATABASE_URL", "POSTGRES_URL", "POSTGRES_URL_POOLED", "NEON_DATABASE_URL"]) {
    delete process.env[name];
  }

  let closeDatabasePool: (() => Promise<void>) | null = null;
  try {
    const { checkRateLimitShared } = await import("../src/server/rateLimit");
    closeDatabasePool = (await import("../src/lib/db")).closeDatabasePool;
    const options = { limit: 3, windowMs: 60_000, namespace: `integration-${Date.now()}` };
    const results = [];
    for (let index = 0; index < 5; index += 1) {
      results.push(await checkRateLimitShared("198.51.100.27", options));
    }
    assert.deepEqual(results.map((result) => result.allowed), [true, true, true, false, false]);
    assert.ok(results.every((result) => result.resetAt > Date.now()));
    assert.ok(results.filter((result) => !result.allowed).every((result) => result.retryAfterSec > 0));

    const rows = await db.query<{ count: string }>("SELECT count(*)::text AS count FROM rate_limit_buckets");
    assert.equal(rows.rows[0]?.count, "1", "the migration should create one shared counter bucket");
    console.log("PASS PostgreSQL migration provisions the shared limiter table");
    console.log("PASS repeated requests share one PostgreSQL rolling-window limit and return 429 metadata");
  } finally {
    if (closeDatabasePool) await closeDatabasePool();
    await server.stop();
    await db.close();
  }
}

main().catch((error) => {
  console.error("FAIL shared rate-limit integration:", error);
  process.exitCode = 1;
});
