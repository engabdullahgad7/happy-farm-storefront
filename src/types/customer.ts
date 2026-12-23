import type { OrderRecord } from "@/types/store";

export interface CustomerSummary {
  phone: string;
  name: string;
  firstSeenAt: string;
  lastSeenAt: string;
  ordersCount: number;
  lifetimeEgp: number;
}

export interface CustomerActivity {
  consentedSessions: number;
  lastVisitedAt: string | null;
  recentSearches: Array<{
    query: string;
    results: number | null;
    clickedRef: string | null;
    createdAt: string;
  }>;
}

export interface CustomerProfile {
  customer: CustomerSummary;
  orders: OrderRecord[];
  activity: CustomerActivity;
}
