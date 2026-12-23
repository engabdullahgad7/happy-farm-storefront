import { promises as fs } from "node:fs";
import path from "node:path";
import type { OrderRecord, OrderStatus } from "@/types/store";
import {
  clearOrders,
  deleteOrder,
  getOrderByNumber,
  isDatabaseConfigured,
  listOrders,
  listOrderPage as listDatabaseOrderPage,
  saveOrder,
  updateOrderStatus,
} from "@/lib/db";

/**
 * Server-side order log.
 *
 * Source of truth is Postgres when a connection string is configured. Until then
 * orders fall back to a JSON file (and an in-memory list for read-only
 * filesystems) so the farm still receives orders before the database is wired.
 *
 * Read the fallback honestly: /tmp is scratch space inside a serverless
 * function. It survives a warm instance and disappears on a cold start, so the
 * fallback is a stop-gap, not storage. `isPersistentStorage()` exists so the
 * admin dashboard can say which mode it is in instead of pretending.
 */
const DATA_DIR = process.env.HF_DATA_DIR || "/tmp/happy-farm";
const ORDERS_FILE = path.join(DATA_DIR, "orders.json");
const memoryLog: OrderRecord[] = [];

export { isPersistentStorage as isCentralStorage } from "@/lib/db";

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
  if (isDatabaseConfigured()) {
    await saveOrder(order);
    return;
  }
  memoryLog.unshift(order);
  const current = await readFileOrders();
  const deduped = [
    order,
    ...current.filter((o) => o.orderNumber !== order.orderNumber),
  ];
  await writeFileOrders(deduped);
}

export async function listOrderRecords(): Promise<OrderRecord[]> {
  if (isDatabaseConfigured()) {
    return listOrders();
  }
  const fileOrders = await readFileOrders();
  return [...memoryLog, ...fileOrders].filter(
    (order, index, all) =>
      all.findIndex((o) => o.orderNumber === order.orderNumber) === index
  );
}

export async function getOrderRecord(orderNumber: string): Promise<OrderRecord | null> {
  if (isDatabaseConfigured()) {
    return getOrderByNumber(orderNumber);
  }
  return (await listOrderRecords()).find((order) => order.orderNumber === orderNumber) ?? null;
}

export async function listOrderPageRecords(
  page = 1,
  pageSize = 50
): Promise<{ orders: OrderRecord[]; total: number; totalRevenueEgp: number }> {
  const safePage = Math.max(1, Math.floor(page));
  const safePageSize = Math.max(1, Math.min(100, Math.floor(pageSize)));
  const offset = (safePage - 1) * safePageSize;
  if (isDatabaseConfigured()) {
    return listDatabaseOrderPage(safePageSize, offset);
  }

  const all = await listOrderRecords();
  all.sort((a, b) => {
    const byDate = new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime();
    return byDate || b.orderNumber.localeCompare(a.orderNumber);
  });
  return {
    orders: all.slice(offset, offset + safePageSize),
    total: all.length,
    totalRevenueEgp: all.reduce((sum, order) => sum + Number(order.totalEgp || 0), 0),
  };
}

/** Permanently removes one order (dashboard cleanup). Returns true when found. */
export async function deleteOrderRecord(orderNumber: string): Promise<boolean> {
  if (isDatabaseConfigured()) {
    return deleteOrder(orderNumber);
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
  if (isDatabaseConfigured()) {
    return clearOrders();
  }

  const current = await readFileOrders();
  const removed = Math.max(current.length, memoryLog.length);
  memoryLog.length = 0;
  await writeFileOrders([]);
  return removed;
}

/** Moves one order along the fulfilment flow. */
export async function setOrderStatus(
  orderNumber: string,
  status: OrderStatus
): Promise<boolean> {
  if (isDatabaseConfigured()) {
    return updateOrderStatus(orderNumber, status);
  }

  let changed = false;
  for (const order of memoryLog) {
    if (order.orderNumber === orderNumber) {
      order.status = status;
      changed = true;
    }
  }
  const current = await readFileOrders();
  const next = current.map((order) => {
    if (order.orderNumber !== orderNumber) return order;
    changed = true;
    return { ...order, status };
  });
  if (changed) await writeFileOrders(next);
  return changed;
}
