import { promises as fs } from "node:fs";
import path from "node:path";
import type { OrderRecord } from "@/types/store";
import { getSupabaseAdminClient } from "@/lib/supabase";

/**
 * Server-side order log.
 *
 * Source of truth is Supabase when configured; otherwise orders are appended to
 * a JSON file so the farm still receives every order without a database setup.
 * The in-memory copy is a last-resort fallback for read-only filesystems.
 */
const DATA_DIR = process.env.HF_DATA_DIR || "/tmp/happy-farm";
const ORDERS_FILE = path.join(DATA_DIR, "orders.json");
const memoryLog: OrderRecord[] = [];

async function readFileOrders(): Promise<OrderRecord[]> {
  try {
    const raw = await fs.readFile(ORDERS_FILE, "utf8");
    const parsed = JSON.parse(raw) as OrderRecord[];
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

async function writeFileOrders(orders: OrderRecord[]): Promise<void> {
  try {
    await fs.mkdir(DATA_DIR, { recursive: true });
    await fs.writeFile(ORDERS_FILE, JSON.stringify(orders.slice(0, 500)), "utf8");
  } catch {
    // Read-only filesystem (serverless) — the memory log still holds it.
  }
}

export async function saveOrderRecord(order: OrderRecord): Promise<void> {
  memoryLog.unshift(order);
  const current = await readFileOrders();
  const deduped = [
    order,
    ...current.filter((o) => o.orderNumber !== order.orderNumber),
  ];
  await writeFileOrders(deduped);
}

export async function listOrderRecords(): Promise<OrderRecord[]> {
  const fileOrders = await readFileOrders();
  return [...memoryLog, ...fileOrders].filter(
    (order, index, all) =>
      all.findIndex((o) => o.orderNumber === order.orderNumber) === index
  );
}

/** Permanently removes one order (dashboard cleanup). Returns true when found. */
export async function deleteOrderRecord(orderNumber: string): Promise<boolean> {
  const supabase = getSupabaseAdminClient();
  if (supabase) {
    try {
      await supabase.from("orders").delete().eq("order_number", orderNumber);
    } catch {
      // fall through to the local log
    }
  }

  const before = memoryLog.length;
  for (let i = memoryLog.length - 1; i >= 0; i -= 1) {
    if (memoryLog[i].orderNumber === orderNumber) memoryLog.splice(i, 1);
  }
  const current = await readFileOrders();
  const kept = current.filter((o) => o.orderNumber !== orderNumber);
  if (kept.length !== current.length) await writeFileOrders(kept);

  return kept.length !== current.length || memoryLog.length !== before;
}

/** Wipes the whole dashboard log (the «حذف كل الطلبات» action). */
export async function clearOrderRecords(): Promise<number> {
  const supabase = getSupabaseAdminClient();
  if (supabase) {
    try {
      // PostgREST refuses a delete without a filter: match every row explicitly.
      await supabase.from("orders").delete().gte("created_at", "1970-01-01");
    } catch {
      // fall through to the local log
    }
  }

  const current = await readFileOrders();
  const removed = Math.max(current.length, memoryLog.length);
  memoryLog.length = 0;
  await writeFileOrders([]);
  return removed;
}
