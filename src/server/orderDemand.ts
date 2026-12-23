import { BUNDLES } from "@/data/bundles";
import { PRODUCTS } from "@/data/products";
import { sizeLabelEn } from "@/data/i18n/bundles.en";
import { isDatabaseConfigured, listOrdersForDemand } from "@/lib/db";
import { listOrderRecords } from "@/server/orderStore";
import type { DemandLine, DemandStatusFilter, DailyDemand, OrderDemandReport, UnresolvedBundleDemand } from "@/types/inventory";
import type { OrderRecord } from "@/types/store";

interface DemandFilters {
  status: DemandStatusFilter;
  startDate: string | null;
  endDate: string | null;
}

interface MutableDemandLine extends Omit<DemandLine, "ordersCount"> {
  orderNumbers: Set<string>;
}

function validQuantity(value: number): number {
  return Number.isFinite(value) && value > 0 ? value : 0;
}

function cairoDay(value: string): string {
  const parts = new Intl.DateTimeFormat("en-GB", {
    timeZone: "Africa/Cairo",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(new Date(value));
  const part = (type: "year" | "month" | "day") => parts.find((entry) => entry.type === type)?.value ?? "";
  return `${part("year")}-${part("month")}-${part("day")}`;
}

function filterFallbackOrders(orders: OrderRecord[], filters: DemandFilters): OrderRecord[] {
  return orders.filter((order) => {
    if (filters.status === "open" && order.status === "delivered") return false;
    if (filters.status !== "open" && filters.status !== "all" && order.status !== filters.status) return false;
    const day = cairoDay(order.createdAt);
    if (filters.startDate && day < filters.startDate) return false;
    if (filters.endDate && day > filters.endDate) return false;
    return true;
  });
}

function summarizeOrders(
  orders: OrderRecord[],
  products: Map<string, (typeof PRODUCTS)[number]>
): { lines: DemandLine[]; unresolvedBundles: UnresolvedBundleDemand[] } {
  const lines = new Map<string, MutableDemandLine>();
  const unresolvedBundles: UnresolvedBundleDemand[] = [];

  const add = (input: {
    productId: string;
    productNameAr: string;
    variantAr: string;
    quantity: number;
    weighted: boolean;
    weightPerEntry: number | null;
    unitLabelAr: string;
    orderNumber: string;
    fromBundle: boolean;
  }) => {
    const quantity = validQuantity(input.quantity);
    if (!quantity) return;
    const variantAr = String(input.variantAr ?? "").trim() || "الاختيار الافتراضي";
    const key = `${input.productId}::${variantAr}::${input.unitLabelAr}`;
    let line = lines.get(key);
    if (!line) {
      line = {
        key,
        productId: input.productId,
        productNameAr: input.productNameAr,
        variantAr,
        packages: 0,
        units: 0,
        unitLabelAr: input.unitLabelAr,
        weightKg: 0,
        weightUnknown: false,
        orderNumbers: new Set<string>(),
        fromBundles: input.fromBundle,
      };
      lines.set(key, line);
    }
    line.fromBundles ||= input.fromBundle;
    line.orderNumbers.add(input.orderNumber);
    if (input.weighted) {
      if (input.weightPerEntry === null || !Number.isFinite(input.weightPerEntry) || input.weightPerEntry <= 0) {
        line.weightUnknown = true;
        if (!input.fromBundle) line.packages += quantity;
      } else {
        line.weightKg += input.weightPerEntry * quantity;
        if (!input.fromBundle) line.packages += quantity;
      }
    } else {
      line.units += quantity;
    }
  };

  for (const order of orders) {
    const items = Array.isArray(order.items) ? order.items : [];
    for (const item of items) {
      const quantity = validQuantity(Number(item.quantity));
      if (!quantity) continue;

      if (item.kind === "bundle") {
        const bundle = BUNDLES.find((candidate) => candidate.id === item.refId);
        const variant = String(item.variantSummaryAr ?? "");
        const size = bundle?.sizes.find((candidate) =>
          variant.includes(candidate.sizeLabelAr) || variant.includes(sizeLabelEn(candidate.sizeLabelAr))
        );
        if (!bundle || !size) {
          unresolvedBundles.push({
            orderNumber: order.orderNumber,
            bundleNameAr: item.nameAr || item.refId,
            variantAr: variant,
            quantity,
          });
          continue;
        }
        for (const component of size.items) {
          const productId = component.productId || component.productNameAr;
          const product = component.productId ? products.get(component.productId) : undefined;
          const fixedUnit = product?.pricingMode === "fixed_unit";
          add({
            productId,
            productNameAr: product?.nameAr ?? component.productNameAr,
            variantAr: component.cutDetailAr,
            quantity,
            weighted: !fixedUnit,
            weightPerEntry: fixedUnit ? null : component.weightKg,
            unitLabelAr: fixedUnit ? product?.unitLabelAr ?? "وحدة" : "كجم",
            orderNumber: order.orderNumber,
            fromBundle: true,
          });
        }
        continue;
      }

      const product = products.get(item.refId);
      const weighted = product?.pricingMode === "per_kg" || product?.pricingMode === "daily_market_rate" || typeof item.weightKg === "number";
      add({
        productId: item.refId,
        productNameAr: product?.nameAr ?? item.nameAr,
        variantAr: String(item.variantSummaryAr ?? ""),
        quantity,
        weighted,
        weightPerEntry: typeof item.weightKg === "number" ? item.weightKg : null,
        unitLabelAr: weighted ? "كجم" : product?.unitLabelAr ?? "وحدة",
        orderNumber: order.orderNumber,
        fromBundle: false,
      });
    }
  }

  const reportLines = [...lines.values()]
    .map(({ orderNumbers, ...line }) => ({ ...line, ordersCount: orderNumbers.size }))
    .sort((a, b) => a.productNameAr.localeCompare(b.productNameAr, "ar") || a.variantAr.localeCompare(b.variantAr, "ar"));

  return { lines: reportLines, unresolvedBundles };
}

function totals(lines: DemandLine[]) {
  return {
    totalWeightKg: lines.reduce((sum, line) => sum + line.weightKg, 0),
    totalUnits: lines.reduce((sum, line) => sum + line.units, 0),
    totalPackages: lines.reduce((sum, line) => sum + line.packages, 0),
  };
}

function makeDailyReport(date: string, invoices: OrderRecord[], products: Map<string, (typeof PRODUCTS)[number]>): DailyDemand {
  const summary = summarizeOrders(invoices, products);
  return {
    date,
    orderCount: invoices.length,
    invoiceNumbers: invoices.map((order) => order.orderNumber),
    lines: summary.lines,
    ...totals(summary.lines),
    unresolvedBundles: summary.unresolvedBundles,
  };
}

export async function buildOrderDemand(filters: DemandFilters): Promise<OrderDemandReport> {
  const orders = isDatabaseConfigured()
    ? await listOrdersForDemand(filters)
    : filterFallbackOrders(await listOrderRecords(), filters);
  const products = new Map(PRODUCTS.map((product) => [product.id, product]));
  const summary = summarizeOrders(orders, products);
  const ordersByDay = new Map<string, OrderRecord[]>();
  for (const order of orders) {
    const date = cairoDay(order.createdAt);
    ordersByDay.set(date, [...(ordersByDay.get(date) ?? []), order]);
  }
  const days = [...ordersByDay.entries()]
    .sort(([a], [b]) => b.localeCompare(a))
    .map(([date, dailyOrders]) =>
      makeDailyReport(
        date,
        dailyOrders.sort((a, b) => b.createdAt.localeCompare(a.createdAt) || b.orderNumber.localeCompare(a.orderNumber)),
        products
      )
    );

  return {
    orderCount: orders.length,
    lines: summary.lines,
    ...totals(summary.lines),
    unresolvedBundles: summary.unresolvedBundles,
    days,
    filters,
  };
}
