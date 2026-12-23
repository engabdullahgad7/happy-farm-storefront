import { getConsent, isServerConsentActive } from "@/components/analytics/consent";

export type EcommerceEventName =
  | "ViewContent"
  | "AddToCart"
  | "InitiateCheckout"
  | "Purchase";

interface EcommerceEventPayload {
  content_name?: string;
  content_ids?: string[];
  content_type?: "product" | "product_group";
  value?: number;
  currency?: "EGP";
  num_items?: number;
}

declare global {
  interface Window {
    fbq?: (
      action: "track",
      eventName: EcommerceEventName,
      payload?: EcommerceEventPayload,
      options?: { eventID?: string }
    ) => void;
  }
}

function generateEventId(eventName: string): string {
  return `hf_${eventName.toLowerCase()}_${Date.now()}_${Math.random()
    .toString(36)
    .slice(2, 8)}`;
}

/**
 * Dual-channel e-commerce tracker:
 * 1) Browser Meta Pixel (`fbq`) when NEXT_PUBLIC_META_PIXEL_ID is active
 * 2) Server-side Meta Conversions API (`/api/meta-capi`) with shared `eventID` deduplication
 * Silently no-ops before ad tokens are configured — never blocks UX.
 */
export function trackEvent(
  eventName: EcommerceEventName,
  payload?: EcommerceEventPayload
): void {
  if (typeof window === "undefined" || getConsent()?.granted !== true || !isServerConsentActive()) return;

  const eventId = generateEventId(eventName);
  const fullPayload: EcommerceEventPayload = {
    currency: "EGP",
    ...payload,
  };

  if (typeof window.fbq === "function") {
    try {
      window.fbq("track", eventName, fullPayload, { eventID: eventId });
    } catch {
      // Never block user interaction on pixel failure
    }
  }

  // Forward high-intent conversion events to server CAPI route when pixel is enabled
  if (
    process.env.NEXT_PUBLIC_META_PIXEL_ID &&
    (eventName === "AddToCart" ||
      eventName === "InitiateCheckout" ||
      eventName === "Purchase")
  ) {
    try {
      void fetch("/api/meta-capi", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        keepalive: true,
        body: JSON.stringify({
          eventName,
          eventId,
          eventSourceUrl: window.location.href,
          customData: fullPayload,
        }),
      });
    } catch {
      // Silent fallback
    }
  }
}
