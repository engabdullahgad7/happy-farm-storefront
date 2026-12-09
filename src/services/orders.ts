import type { OrderInput, OrderRecord, OrderStatus } from "@/types/store";
import { SITE_CONFIG } from "@/data/site";
import { formatEGP } from "@/lib/format";
import { getSupabaseClient } from "@/lib/supabase";

const LOCAL_ORDERS_KEY = "happy-farm-orders-v1";

/** Seeded demo rows from earlier builds — deleted, and scrubbed on read. */
const DEMO_ORDER_NUMBERS = ["04122026001", "04122026002"];

/**
 * Order number = 11 digits: DDMMYYYY (8) + a daily counter (3) that runs
 * 001 → 999 and then wraps around for that day.
 */
function todayStamp(date = new Date()): string {
  const dd = String(date.getDate()).padStart(2, "0");
  const mm = String(date.getMonth() + 1).padStart(2, "0");
  const yyyy = String(date.getFullYear());
  return `${dd}${mm}${yyyy}`;
}

function nextDailySequence(orders: OrderRecord[]): number {
  const stamp = todayStamp();
  const used = orders
    .map((o) => o.orderNumber)
    .filter((n) => /^\d{11}$/.test(n) && n.startsWith(stamp))
    .map((n) => Number(n.slice(8)))
    .filter((n) => Number.isFinite(n) && n > 0);
  const max = used.length > 0 ? Math.max(...used) : 0;
  return (max % 999) + 1;
}

function buildOrderNumber(sequence: number): string {
  return `${todayStamp()}${String(sequence).padStart(3, "0")}`;
}

/** No demo orders: the dashboard must only ever show real customer orders. */
function readLocalOrders(): OrderRecord[] {
  if (typeof window === "undefined") return [];
  try {
    const raw = window.localStorage.getItem(LOCAL_ORDERS_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as OrderRecord[];
    if (!Array.isArray(parsed)) return [];
    // Purge the two demo rows older builds wrote into this device's storage,
    // so no dashboard — on any phone — keeps showing test customers.
    return parsed.filter((o) => !DEMO_ORDER_NUMBERS.includes(o.orderNumber));
  } catch {
    return [];
  }
}

export function writeLocalOrders(orders: OrderRecord[]) {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(LOCAL_ORDERS_KEY, JSON.stringify(orders.slice(0, 50)));
  } catch {
    // Ignore storage quota errors cleanly
  }
}

/**
 * Full-Stack Order Submission Service.
 * Inserts into Supabase `orders` table when configured, and always mirrors locally
 * for seamless preview testing.
 */
export async function submitOrder(input: OrderInput): Promise<OrderRecord> {
  const record: OrderRecord = {
    ...input,
    orderNumber: buildOrderNumber(nextDailySequence(readLocalOrders())),
    createdAt: new Date().toISOString(),
    status: "pending_confirmation",
  };

  const supabase = getSupabaseClient();
  if (supabase) {
    try {
      await supabase.from("orders").insert({
        order_number: record.orderNumber,
        customer_name: record.customerName,
        customer_phone: record.phone,
        delivery_zone: record.zoneNameAr,
        address: record.address,
        delivery_slot: record.deliverySlotAr,
        payment_method: record.paymentMethod,
        notes:
          [record.notes, record.locationUrl ? `GPS: ${record.locationUrl}` : null]
            .filter(Boolean)
            .join(" | ") || null,
        items_json: record.items,
        subtotal_egp: record.subtotalEgp,
        delivery_fee_egp: record.deliveryFeeEgp,
        total_egp: record.totalEgp,
        status: record.status,
      });
    } catch {
      // Keep UX uninterrupted and rely on WhatsApp confirmation backup
    }
  }

  const current = readLocalOrders();
  writeLocalOrders([record, ...current]);
  return record;
}

/** Asks the server to drop an order too, so a refresh cannot bring it back. */
async function deleteServerOrder(orderNumber: string): Promise<boolean> {
  try {
    const res = await fetch("/api/admin/orders/delete", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ orderNumber }),
    });
    return res.ok;
  } catch {
    return false;
  }
}

async function clearServerOrders(): Promise<boolean> {
  try {
    const res = await fetch("/api/admin/orders/delete", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ all: true }),
    });
    return res.ok;
  } catch {
    return false;
  }
}

/** Removes one order from this device and from the central log. */
export async function deleteOrder(
  orderNumber: string
): Promise<{ local: boolean; server: boolean }> {
  const current = readLocalOrders();
  const kept = current.filter((o) => o.orderNumber !== orderNumber);
  writeLocalOrders(kept);
  const server = await deleteServerOrder(orderNumber);
  return { local: kept.length < current.length, server };
}

/** Empties the whole orders list (device + central log). */
export async function deleteAllOrders(): Promise<{ local: number; server: boolean }> {
  const current = readLocalOrders();
  writeLocalOrders([]);
  const server = await clearServerOrders();
  return { local: current.length, server };
}

export async function getOrders(): Promise<OrderRecord[]> {
  const supabase = getSupabaseClient();
  if (supabase) {
    try {
      const { data, error } = await supabase
        .from("orders")
        .select("*")
        .order("created_at", { ascending: false })
        .limit(50);

      if (!error && data) {
        return data.map((row) => ({
          orderNumber: row.order_number,
          createdAt: row.created_at,
          status: (row.status as OrderStatus) || "pending_confirmation",
          customerName: row.customer_name,
          phone: row.customer_phone,
          zoneId: "custom",
          zoneNameAr: row.delivery_zone,
          address: row.address,
          deliverySlotAr: row.delivery_slot || "",
          paymentMethod: row.payment_method || "cod",
          paymentLabelAr:
            row.payment_method === "instapay"
              ? "تحويل إنستا باي (InstaPay)"
              : row.payment_method === "ewallet"
              ? "محفظة إلكترونية"
              : "الدفع عند الاستلام",
          notes: row.notes || undefined,
          items: Array.isArray(row.items_json) ? row.items_json : [],
          subtotalEgp: Number(row.subtotal_egp || 0),
          deliveryFeeEgp: Number(row.delivery_fee_egp || 0),
          totalEgp: Number(row.total_egp || 0),
          hasMarketRateItems: false,
          requiresVipDeposit: false,
        }));
      }
    } catch {
      // Fall back to orders stored locally
    }
  }

  try {
    const response = await fetch("/api/orders", { cache: "no-store" });
    if (response.ok) {
      const data = (await response.json()) as { orders?: OrderRecord[] };
      if (Array.isArray(data.orders)) return data.orders;
    }
  } catch {
    // Fall back to this browser's local copy.
  }
  return readLocalOrders();
}

export async function updateOrderStatus(
  orderNumber: string,
  status: OrderStatus
): Promise<void> {
  const supabase = getSupabaseClient();
  if (supabase) {
    try {
      await supabase
        .from("orders")
        .update({ status })
        .eq("order_number", orderNumber);
    } catch {
      // Fall through to local update
    }
  }

  const orders = readLocalOrders();
  const updated = orders.map((o) =>
    o.orderNumber === orderNumber ? { ...o, status } : o
  );
  writeLocalOrders(updated);
}

/**
 * Formats a clean, executive Arabic invoice for WhatsApp confirmation,
 * including transfer receipt proof prompt when InstaPay or E-Wallet is chosen.
 */
export function buildOrderWhatsAppInvoice(
  order: OrderRecord,
  opts?: { isEn?: boolean; short?: boolean }
): string {
  const isEn = opts?.isEn === true;
  const short = opts?.short === true;

  if (short) {
    // Minimal accompanying message — the invoice itself travels as an image.
    return isEn
      ? [
          `New order from the Happy Farm website — HAPPY FARM`,
          `Order no.: ${order.orderNumber}`,
          `Estimated total: ${formatEGP(order.totalEgp, "en")}`,
          `The itemised invoice image is attached above.`,
          `Weight clause: the final invoice price differs slightly with the butcher's cutting, up or down depending on the weight of the cut.`,
        ].join("\n")
      : [
          `طلب جديد من موقع المزرعة السعيدة — HAPPY FARM`,
          `رقم الطلب: ${order.orderNumber}`,
          `الإجمالي التقديري: ${formatEGP(order.totalEgp)}`,
          `صورة الفاتورة المفصّلة مرفقة بالأعلى.`,
          `شرط الوزن: السعر النهائي للفاتورة يختلف قليلاً بحسب تقطيع الجزار؛ سواء بالزيادة أو النقصان حسب وزن القطعية.`,
        ].join("\n");
  }

  const isPrepaidTransfer =
    order.paymentMethod === "instapay" || order.paymentMethod === "ewallet";

  const lines: string[] = [
    isEn
      ? `New order from the Happy Farm website — HAPPY FARM`
      : `طلب جديد من موقع المزرعة السعيدة — HAPPY FARM`,
    isEn ? `Order no.: ${order.orderNumber}` : `رقم الطلب: ${order.orderNumber}`,
    `────────────────────`,
    isEn ? `Name: ${order.customerName}` : `الاسم: ${order.customerName}`,
    isEn ? `Mobile: ${order.phone}` : `الموبايل: ${order.phone}`,
  ];
  if (order.secondaryPhone) {
    lines[lines.length - 1] += ` / ${order.secondaryPhone}`;
  }
  lines.push(
    isEn ? `Area: ${order.zoneNameAr}` : `المنطقة: ${order.zoneNameAr}`,
    isEn ? `Address: ${order.address}` : `العنوان: ${order.address}`
  );
  if (order.locationUrl) {
    lines.push(isEn ? `Location: ${order.locationUrl}` : `الموقع: ${order.locationUrl}`);
  }
  lines.push(
    isEn
      ? `Payment method: ${order.paymentLabelAr}`
      : `طريقة الدفع: ${order.paymentLabelAr}`,
    `────────────────────`,
    isEn ? `Order details:` : `تفاصيل الطلب:`
  );

  order.items.forEach((item, index) => {
    const linePrice =
      item.unitPriceEgp !== null
        ? formatEGP(item.unitPriceEgp * item.quantity, isEn ? "en" : "ar")
        : isEn
          ? "market rate"
          : "حسب سعر اليوم";
    lines.push(
      `${index + 1}. ${item.nameAr} (${item.variantSummaryAr}) × ${item.quantity} — ${linePrice}`
    );
    if (item.butcherNote) {
      lines.push(
        isEn ? `   ↳ Note: ${item.butcherNote}` : `   ↳ ملاحظة: ${item.butcherNote}`
      );
    }
  });

  lines.push(`────────────────────`);
  lines.push(
    isEn
      ? `Subtotal: ${formatEGP(order.subtotalEgp, "en")}`
      : `المجموع الفرعي: ${formatEGP(order.subtotalEgp)}`
  );
  lines.push(
    isEn
      ? `Chilled delivery: ${
          order.deliveryFeeEgp === 0
            ? `free (order above ${formatEGP(SITE_CONFIG.freeShippingThresholdEgp, "en")})`
            : formatEGP(order.deliveryFeeEgp, "en")
        }`
      : `التوصيل المبرد: ${
          order.deliveryFeeEgp === 0
            ? `مجاني (الطلب فوق ${formatEGP(SITE_CONFIG.freeShippingThresholdEgp)})`
            : formatEGP(order.deliveryFeeEgp)
        }`
  );
  lines.push(
    isEn
      ? `Total: ${formatEGP(order.totalEgp, "en")}`
      : `الإجمالي: ${formatEGP(order.totalEgp)}`
  );
  lines.push(
    `────────────────────`,
    isEn
      ? "Weight clause: the final invoice price differs slightly with the butcher's cutting, a little more or a little less depending on the weight of the cut."
      : "شرط الوزن: السعر النهائي للفاتورة يختلف قليلاً بحسب تقطيع الجزار؛ سواء بالزيادة أو النقصان حسب وزن القطعية."
  );

  if (isPrepaidTransfer) {
    lines.push(
      isEn
        ? `If you paid by transfer (${SITE_CONFIG.payments.instapayNumber}), please send the receipt in this chat so we can start preparing.`
        : `لو الدفع بتحويل (${SITE_CONFIG.payments.instapayNumber})، ابعت صورة الإيصال هنا في نفس المحادثة عشان نبدأ التجهيز.`
    );
  }
  if (order.hasMarketRateItems) {
    lines.push(
      isEn
        ? `* Note: the order includes items priced at today's market rate; we confirm the final price with you before preparing it.`
        : `* ملاحظة: يشمل الطلب أصناف دواجن بسعر اليوم وسيتم تأكيد سعرها النهائي معكم قبل التجهيز.`
    );
  }
  if (order.notes) {
    lines.push(
      isEn ? `Extra notes: ${order.notes}` : `ملاحظات إضافية: ${order.notes}`
    );
  }

  return lines.join("\n");
}
