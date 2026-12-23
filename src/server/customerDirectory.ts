import type { OrderRecord } from "@/types/store";
import type { CustomerProfile, CustomerSummary } from "@/types/customer";
import { ensureSchema, query } from "@/lib/db";

/** Search the CRM directory, newest customer activity first. */
export async function listCustomers(input: {
  search?: string;
  limit?: number;
  offset?: number;
} = {}): Promise<{ customers: CustomerSummary[]; total: number }> {
  await ensureSchema();
  const search = input.search?.trim().slice(0, 100) ?? "";
  const limit = Math.max(1, Math.min(100, Math.floor(input.limit ?? 50)));
  const offset = Math.max(0, Math.floor(input.offset ?? 0));
  const pattern = `%${search}%`;

  const rows = await query<{
    phone: string;
    name: string;
    first_seen_at: Date | string;
    last_seen_at: Date | string;
    orders_count: number;
    lifetime_egp: string | number;
    total_count: string | number;
  }>(
    `SELECT c.phone, c.name,
            coalesce(stats.first_seen_at, c.first_seen_at) AS first_seen_at,
            coalesce(stats.last_seen_at, c.last_seen_at) AS last_seen_at,
            coalesce(stats.orders_count, 0) AS orders_count,
            coalesce(stats.lifetime_egp, 0) AS lifetime_egp,
            count(*) OVER() AS total_count
       FROM customers c
       LEFT JOIN LATERAL (
         SELECT count(*)::integer AS orders_count,
                coalesce(sum(total_egp), 0) AS lifetime_egp,
                min(created_at) AS first_seen_at,
                max(created_at) AS last_seen_at
           FROM orders WHERE phone = c.phone
       ) stats ON true
      WHERE $1 = '' OR c.phone ILIKE $2 OR c.name ILIKE $2
      ORDER BY coalesce(stats.last_seen_at, c.last_seen_at) DESC, c.phone ASC
      LIMIT $3 OFFSET $4`,
    [search, pattern, limit, offset]
  );

  return {
    customers: rows.map((row) => ({
      phone: row.phone,
      name: row.name,
      firstSeenAt: new Date(row.first_seen_at).toISOString(),
      lastSeenAt: new Date(row.last_seen_at).toISOString(),
      ordersCount: Number(row.orders_count),
      lifetimeEgp: Number(row.lifetime_egp),
    })),
    total: rows.length ? Number(rows[0].total_count) : 0,
  };
}

/** Fetch one phone-keyed profile together with every stored invoice/order. */
export async function getCustomerProfile(phone: string): Promise<CustomerProfile | null> {
  await ensureSchema();
  const rows = await query<{
    phone: string;
    name: string;
    first_seen_at: Date | string;
    last_seen_at: Date | string;
    orders_count: number;
    lifetime_egp: string | number;
  }>(
    `SELECT c.phone, c.name,
            coalesce(stats.first_seen_at, c.first_seen_at) AS first_seen_at,
            coalesce(stats.last_seen_at, c.last_seen_at) AS last_seen_at,
            coalesce(stats.orders_count, 0) AS orders_count,
            coalesce(stats.lifetime_egp, 0) AS lifetime_egp
       FROM customers c
       LEFT JOIN LATERAL (
         SELECT count(*)::integer AS orders_count,
                coalesce(sum(total_egp), 0) AS lifetime_egp,
                min(created_at) AS first_seen_at,
                max(created_at) AS last_seen_at
           FROM orders WHERE phone = c.phone
       ) stats ON true
      WHERE c.phone = $1
      LIMIT 1`,
    [phone]
  );
  if (!rows.length) return null;

  const orderRows = await query<{ data: OrderRecord }>(
    `SELECT data
       FROM orders
      WHERE phone = $1
      ORDER BY created_at DESC, order_number DESC`,
    [phone]
  );
  const sessionRows = await query<{ session_count: string | number; last_visited_at: Date | string | null }>(
    `SELECT count(*) AS session_count, max(last_seen_at) AS last_visited_at
       FROM visitor_sessions
      WHERE customer_id = (SELECT id FROM customers WHERE phone = $1)`,
    [phone]
  );
  const searches = await query<{
    query: string;
    results: number | null;
    clicked_ref: string | null;
    created_at: Date | string;
  }>(
    `SELECT q.query, q.results, q.clicked_ref, q.created_at
       FROM search_queries q
       JOIN visitor_sessions s ON s.session_key = q.session_key
      WHERE s.customer_id = (SELECT id FROM customers WHERE phone = $1)
      ORDER BY q.created_at DESC
      LIMIT 20`,
    [phone]
  );
  const row = rows[0];
  const session = sessionRows[0];

  return {
    customer: {
      phone: row.phone,
      name: row.name,
      firstSeenAt: new Date(row.first_seen_at).toISOString(),
      lastSeenAt: new Date(row.last_seen_at).toISOString(),
      ordersCount: Number(row.orders_count),
      lifetimeEgp: Number(row.lifetime_egp),
    },
    orders: orderRows.map((order) => order.data),
    activity: {
      consentedSessions: Number(session?.session_count ?? 0),
      lastVisitedAt: session?.last_visited_at
        ? new Date(session.last_visited_at).toISOString()
        : null,
      recentSearches: searches.map((search) => ({
        query: search.query,
        results: search.results === null ? null : Number(search.results),
        clickedRef: search.clicked_ref,
        createdAt: new Date(search.created_at).toISOString(),
      })),
    },
  };
}
