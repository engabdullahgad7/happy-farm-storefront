/**
 * 90-day retention cleanup for temporary telemetry/activity tables ONLY.
 *
 * Strictly NEVER deletes contractual/business records:
 *   - orders
 *   - order_lines
 *   - customers
 *   - order_events
 *
 * Usage:
 *   Dry run (default, safe):  npx tsx scripts/cleanup-retention.ts
 *   Execute deletion:         npx tsx scripts/cleanup-retention.ts --execute
 *
 * Requires DATABASE_URL in environment when targeting Postgres.
 */

export const RETENTION_DAYS = 90;

const ALLOWED_CLEANUP_TABLES = ['visitor_events', 'activity_log'] as const;
const PROTECTED_TABLES = ['orders', 'order_lines', 'customers', 'order_events'] as const;

type CleanupTable = (typeof ALLOWED_CLEANUP_TABLES)[number];

interface CleanupResult {
  table: CleanupTable;
  rowsAffected: number;
  executed: boolean;
}

function getCutoffIso(days: number): string {
  const cutoff = new Date(Date.now() - days * 24 * 60 * 60 * 1000);
  return cutoff.toISOString();
}

async function run(): Promise<void> {
  const execute = process.argv.includes('--execute');
  const databaseUrl = process.env.DATABASE_URL;
  const cutoffIso = getCutoffIso(RETENTION_DAYS);

  console.log(`[retention] Policy: ${RETENTION_DAYS} days (cutoff: ${cutoffIso})`);
  console.log(`[retention] Mode: ${execute ? 'EXECUTE (DELETE)' : 'DRY-RUN (no changes)'}`);
  console.log(`[retention] Protected (never touched): ${PROTECTED_TABLES.join(', ')}`);

  if (!databaseUrl) {
    console.error('[retention] DATABASE_URL is not set. Aborting without modifying any data.');
    process.exitCode = 1;
    return;
  }

  const { Pool } = await import('pg');
  const pool = new Pool({ connectionString: databaseUrl });

  const results: CleanupResult[] = [];

  try {
    for (const table of ALLOWED_CLEANUP_TABLES) {
      if (execute) {
        const res = await pool.query(
          `DELETE FROM ${table} WHERE created_at < $1::timestamptz`,
          [cutoffIso]
        );
        results.push({ table, rowsAffected: res.rowCount ?? 0, executed: true });
      } else {
        const res = await pool.query<{ count: string }>(
          `SELECT COUNT(*)::text AS count FROM ${table} WHERE created_at < $1::timestamptz`,
          [cutoffIso]
        );
        results.push({
          table,
          rowsAffected: Number.parseInt(res.rows[0]?.count ?? '0', 10),
          executed: false,
        });
      }
    }

    for (const r of results) {
      console.log(
        `[retention] ${r.table}: ${r.rowsAffected} row(s) ${r.executed ? 'deleted' : 'eligible for deletion'}`
      );
    }
  } finally {
    await pool.end();
  }
}

run().catch((err) => {
  console.error('[retention] Failed:', err);
  process.exitCode = 1;
});
