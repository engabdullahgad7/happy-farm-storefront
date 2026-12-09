export type ThemeMode = "light" | "dark";

/**
 * Three departments only (merged 2026-12):
 *  - steaks    → steaks, grills & roasts + everyday baladi cooking meat
 *  - artisan   → ready-to-cook prepared items + offal & heritage cuts
 *  - dairy     → dairy & honey + fresh poultry (daily market board)
 */
export type ProductCategoryId = "steaks" | "artisan" | "dairy";

export type PricingMode = "per_kg" | "fixed_unit" | "daily_market_rate";

export interface CutOption {
  id: string;
  labelAr: string;
  labelEn?: string;
}

export interface Product {
  id: string;
  slug: string;
  nameAr: string;
  nameEn?: string;
  category: ProductCategoryId;
  pricingMode: PricingMode;
  /** Null when pricingMode === 'daily_market_rate' until daily board is set */
  priceEgp: number | null;
  unitLabelAr: string;
  shortDescAr: string;
  badgeAr?: string;
  cutOptions: CutOption[];
  allowedWeightsKg?: number[];
  /** Relative path under /public/images/cuts/ for real photography */
  imagePath: string;
  photoGuideAr: string;
  inStock: boolean;
}

export interface BundleItem {
  /** Catalog product id — the price lookup key (never the display name). */
  productId?: string;
  productNameAr: string;
  cutDetailAr: string;
  weightKg: number;
}

export interface BundleSizeOption {
  sizeLabelAr: string;
  totalWeightKg: number;
  priceEgp: number;
  servingsNoteAr: string;
  items: BundleItem[];
}

export interface Bundle {
  id: string;
  slug: string;
  nameAr: string;
  kickerAr: string;
  summaryAr: string;
  /** Ultra-short one-line label used on dense cards (home rail). */
  shortAr?: string;
  whoIsItForAr: string;
  highlightsAr: string[];
  tier: "standard" | "vip";
  sizes: BundleSizeOption[];
  /** Relative path under /public/images/bundles/ for real photography */
  imagePath: string;
  photoGuideAr: string;
  freeDeliveryIncluded: boolean;
}

export interface CartItem {
  uid: string;
  kind: "product" | "bundle";
  refId: string;
  slug: string;
  nameAr: string;
  variantSummaryAr: string;
  unitPriceEgp: number | null;
  quantity: number;
  isMarketRate: boolean;
  /** Weight (kg) carried by one pack — per-kg cuts only. */
  weightKg?: number;
  /** Price per kg in EGP at the time of adding — lets the cart recompute a new weight. */
  perKgPriceEgp?: number | null;
  freeDeliveryIncluded?: boolean;
  butcherNote?: string;
}

export interface DeliveryZone {
  id: string;
  nameAr: string;
  feeEgp: number;
  freeAboveEgp: number;
}

export type PaymentMethodId = "cod" | "instapay" | "ewallet";

export type OrderStatus =
  | "pending_confirmation"
  | "confirmed"
  | "preparing"
  | "delivered";

export interface DeliverySlotOption {
  id: string;
  labelAr: string;
  windowAr: string;
}

export interface PaymentMethodOption {
  id: PaymentMethodId;
  labelAr: string;
  noteAr: string;
  requiresTransferProof?: boolean;
}

export interface OrderInput {
  customerName: string;
  phone: string;
  secondaryPhone?: string;
  zoneId: string;
  zoneNameAr: string;
  address: string;
  /** GPS pin dropped by the customer (optional). */
  locationLat?: number;
  locationLng?: number;
  locationUrl?: string;
  slotId?: string;
  deliverySlotAr: string;
  paymentMethod: PaymentMethodId;
  paymentLabelAr: string;
  notes?: string;
  items: CartItem[];
  subtotalEgp: number;
  deliveryFeeEgp: number;
  totalEgp: number;
  hasMarketRateItems: boolean;
  requiresVipDeposit: boolean;
}

export interface OrderRecord extends OrderInput {
  orderNumber: string;
  createdAt: string;
  status: OrderStatus;
}

export interface ProductOverride {
  priceEgp: number | null;
  inStock: boolean;
  updatedAt: string;
}
