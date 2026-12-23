import type { OrderStatus } from "@/types/store";

export type DemandStatusFilter = "open" | "all" | OrderStatus;

export interface DemandLine {
  key: string;
  productId: string;
  productNameAr: string;
  variantAr: string;
  packages: number;
  units: number;
  unitLabelAr: string;
  weightKg: number;
  weightUnknown: boolean;
  ordersCount: number;
  fromBundles: boolean;
}

export interface UnresolvedBundleDemand {
  orderNumber: string;
  bundleNameAr: string;
  variantAr: string;
  quantity: number;
}

export interface DailyDemand {
  date: string;
  orderCount: number;
  invoiceNumbers: string[];
  lines: DemandLine[];
  totalWeightKg: number;
  totalUnits: number;
  totalPackages: number;
  unresolvedBundles: UnresolvedBundleDemand[];
}

export interface OrderDemandReport {
  orderCount: number;
  lines: DemandLine[];
  totalWeightKg: number;
  totalUnits: number;
  totalPackages: number;
  unresolvedBundles: UnresolvedBundleDemand[];
  days: DailyDemand[];
  filters: {
    status: DemandStatusFilter;
    startDate: string | null;
    endDate: string | null;
  };
}
