import type { OrderInput, OrderRecord, OrderStatus } from "@/types/store";
import { SITE_CONFIG } from "@/data/site";
import { formatEGP } from "@/lib/format";
import { getSupabaseClient } from "@/lib/supabase";

const LOCAL_ORDERS_KEY = "happy-farm-orders-v1";

/** Orders kept on file for the dashboard's first run. */
const ARCHIVE_ORDERS: OrderRecord[] = [
  {
    orderNumber: "04122026001",
    createdAt: "2026-12-05T08:30:00.000Z",
    status: "pending_confirmation",
    customerName: "أحمد طارق المنشاوي",
    phone: "01022334455",
    zoneId: "cairo-east",
    zoneNameAr: "التجمع الخامس والقاهرة الجديدة والرحاب ومدينتي",
    address: "كمبوند ميفيدا، فيلا 18، التجمع الخامس",
    deliverySlotAr: "غداً — الفترة الصباحية (10:00 ص – 2:00 م)",
    paymentMethod: "instapay",
    paymentLabelAr: "تحويل إنستا باي (InstaPay)",
    notes: "تقسيم المفروم لأكياس نص كيلو",
    items: [
      {
        uid: "bundle:family-table:10 كجم",
        kind: "bundle",
        refId: "family-table",
        slug: "family-table",
        nameAr: "بوكس الأسرة المتكامل",
        variantSummaryAr: "مقاس 10 كجم (10 كجم)",
        unitPriceEgp: 3520,
        quantity: 1,
        isMarketRate: false,
        freeDeliveryIncluded: true,
      },
      {
        uid: "product:prod-butter-buffalo:1kg",
        kind: "product",
        refId: "prod-butter-buffalo",
        slug: "buffalo-butter",
        nameAr: "زبدة جاموسي فلاحي",
        variantSummaryAr: "1 كجم • قالب مغلّف طازج",
        unitPriceEgp: 240,
        quantity: 2,
        isMarketRate: false,
      },
    ],
    subtotalEgp: 4000,
    deliveryFeeEgp: 0,
    totalEgp: 4000,
    hasMarketRateItems: false,
    requiresVipDeposit: false,
  },
  {
    orderNumber: "04122026002",
    createdAt: "2026-12-04T17:15:00.000Z",
    status: "preparing",
    customerName: "سارة محمود عبد الله",
    phone: "01199887766",
    zoneId: "giza-west",
    zoneNameAr: "الشيخ زايد و6 أكتوبر",
    address: "بيفرلي هيلز، عمارة 14، الدور الثاني، الشيخ زايد",
    deliverySlotAr: "غداً — فترة الظهيرة (2:00 م – 6:00 م)",
    paymentMethod: "cod",
    paymentLabelAr: "الدفع عند الاستلام (بدون دفع مسبق)",
    items: [
      {
        uid: "product:steak-fillet-solo:2kg",
        kind: "product",
        refId: "steak-fillet-solo",
        slug: "fillet-solo",
        nameAr: "عرق فلتو صولو",
        variantSummaryAr: "2 كجم • شرائح ستيك (سُمك 2.5 سم)",
        unitPriceEgp: 920,
        quantity: 1,
        isMarketRate: false,
      },
      {
        uid: "product:artisan-baladi-sausage:1kg",
        kind: "product",
        refId: "artisan-baladi-sausage",
        slug: "baladi-sausage",
        nameAr: "سجق بلدي",
        variantSummaryAr: "1 كجم • تتبيلة المزرعة",
        unitPriceEgp: 300,
        quantity: 2,
        isMarketRate: false,
      },
    ],
    subtotalEgp: 1520,
    deliveryFeeEgp: 85,
    totalEgp: 1605,
    hasMarketRateItems: false,
    requiresVipDeposit: false,
  },
];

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

function readLocalOrders(): OrderRecord[] {
  if (typeof window === "undefined") return ARCHIVE_ORDERS;
  try {
    const raw = window.localStorage.getItem(LOCAL_ORDERS_KEY);
    if (!raw) return ARCHIVE_ORDERS;
    const parsed = JSON.parse(raw) as OrderRecord[];
    return parsed.length > 0 ? parsed : ARCHIVE_ORDERS;
  } catch {
    return ARCHIVE_ORDERS;
  }
}

function writeLocalOrders(orders: OrderRecord[]) {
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
              : "الدفع عند الاستلام (بدون دفع مسبق)",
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
