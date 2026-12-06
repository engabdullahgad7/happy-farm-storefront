import { promises as fs } from "node:fs";
import path from "node:path";
import type { OrderRecord } from "@/types/store";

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
