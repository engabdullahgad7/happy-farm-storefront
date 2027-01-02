"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import {
  Check,
  CheckCircle2,
  Copy,
  CreditCard,
  MapPin,
  Plus,
  ShieldCheck,
  ShoppingBag,
} from "lucide-react";
import {
  DELIVERY_ZONES,
  PAYMENT_METHODS,
  SITE_CONFIG,
} from "@/data/site";
import type { OrderRecord, PaymentMethodId } from "@/types/store";
import { computeCartSummary, useCartStore } from "@/store/cart";
import {
  buildOrderWhatsAppInvoice,
  removeLocalOrder,
  submitOrder,
} from "@/services/orders";
import { buildWhatsAppUrl, formatEGP } from "@/lib/format";
import { trackEvent } from "@/lib/analytics";
import { getConsent, isServerConsentActive } from "@/components/analytics/consent";
import { Button } from "@/components/ui/Button";
import { useIsEnglish } from "@/lib/i18n";
import { lineItemName } from "@/data/i18n/productNames.en";
import { PAYMENT_METHODS_EN } from "@/data/site";
import { InvoiceReceiptCard } from "@/components/checkout/InvoiceReceiptCard";
import { LocationMapPicker } from "@/components/checkout/LocationMapPicker";

/** Response shape of POST /api/orders/notify. */
type NotifyResponse = {
  ok?: boolean;
  orderSaved?: boolean;
  messageId?: string | null;
  error?: string;
};

/** Normalize Arabic/Persian numerals and Egyptian country prefixes (+20 / 0020) */
function normalizeEgyptPhone(raw: string): string {
  const ascii = raw
    .replace(/[٠-٩]/g, (d) => String(d.charCodeAt(0) - 0x0660))
    .replace(/[۰-۹]/g, (d) => String(d.charCodeAt(0) - 0x06f0))
    .replace(/[\s\-()]/g, "");
  if (ascii.startsWith("+20")) return `0${ascii.slice(3)}`;
  if (ascii.startsWith("0020")) return `0${ascii.slice(4)}`;
  if (ascii.startsWith("20") && ascii.length === 12) return `0${ascii.slice(2)}`;
  return ascii;
}

export function CheckoutClient() {
  const isEn = useIsEnglish();
  const base = isEn ? "/en" : "";
  const [mounted, setMounted] = useState(false);
  const [formStartedAt, setFormStartedAt] = useState<number | null>(null);
  const items = useCartStore((s) => s.items);
  const clearCart = useCartStore((s) => s.clearCart);

  const [customerName, setCustomerName] = useState("");
  const [phone, setPhone] = useState("");
  const [secondaryPhone, setSecondaryPhone] = useState("");
  const [zoneId, setZoneId] = useState(DELIVERY_ZONES[0].id);
  const [areaName, setAreaName] = useState("");
  const [address, setAddress] = useState("");
  const [notes, setNotes] = useState("");
  const [location, setLocation] = useState<{
    lat: number;
    lng: number;
  } | null>(null);
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethodId>("cod");
  const [copiedTransfer, setCopiedTransfer] = useState(false);
  // The invoice is only created once the customer accepts the scale clause.
  const [scaleAgreed, setScaleAgreed] = useState(false);

  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [notificationWarning, setNotificationWarning] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [confirmedOrder, setConfirmedOrder] = useState<OrderRecord | null>(
    null
  );

  useEffect(() => {
    setFormStartedAt(Date.now());
    setMounted(true);
  }, []);

  const summary = computeCartSummary(mounted ? items : []);
  const activeZone =
    DELIVERY_ZONES.find((z) => z.id === zoneId) ?? DELIVERY_ZONES[0];
  const activePayment =
    PAYMENT_METHODS.find((p) => p.id === paymentMethod) ?? PAYMENT_METHODS[0];

  const isTransferMethod =
    paymentMethod === "instapay" || paymentMethod === "ewallet";

  // Every order goes out in the chilled fleet: 80 EGP, free above 4,000 EGP.
  const FREE_DELIVERY_THRESHOLD_EGP = SITE_CONFIG.freeShippingThresholdEgp;
  const isFreeShipping = summary.subtotalEgp >= FREE_DELIVERY_THRESHOLD_EGP;
  const deliveryFeeEgp = isFreeShipping ? 0 : SITE_CONFIG.deliveryFeeEgp;
  const totalEgp = summary.subtotalEgp + deliveryFeeEgp;

  // Single delivery-area label: the customer types the exact address themselves.
  const cleanArea = areaName.trim();

  const handleCopyTransferNumber = async () => {
    try {
      await navigator.clipboard.writeText(SITE_CONFIG.payments.instapayNumber);
      setCopiedTransfer(true);
      setTimeout(() => setCopiedTransfer(false), 2200);
    } catch {
      // Fallback ignored quietly
    }
  };

  const handleSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setErrorMsg(null);
    setNotificationWarning(null);
    const honeypotValue = String(new FormData(e.currentTarget).get("website") ?? "");

    const cleanName = customerName.trim();
    const cleanPhone = normalizeEgyptPhone(phone);
    const cleanSecondary = secondaryPhone.trim()
      ? normalizeEgyptPhone(secondaryPhone)
      : undefined;
    const cleanAddress = address.trim();
    const cleanNotes = notes.trim();

    if (cleanName.length < 3) {
      setErrorMsg(
        isEn
          ? "Please enter your full name."
          : "برجاء إدخال الاسم بالكامل."
      );
      return;
    }
    if (!/^01[0125][0-9]{8}$/.test(cleanPhone)) {
      setErrorMsg(
        isEn
          ? "Please enter a valid 11-digit Egyptian mobile number (starting 010, 011, 012 or 015)."
          : "برجاء إدخال رقم موبايل مصري صحيح مكوّن من 11 رقماً (يبدأ بـ 010 أو 011 أو 012 أو 015)."
      );
      return;
    }
    if (cleanArea.length < 2) {
      setErrorMsg(
        isEn
          ? "Please enter your area or city."
          : "برجاء إدخال اسم منطقتك أو مدينتك."
      );
      return;
    }
    if (cleanAddress.length < 8) {
      setErrorMsg(
        isEn
          ? "Please enter your full address (compound or street, building number, floor and flat)."
          : "برجاء إدخال العنوان بالتفصيل (الكمبوند أو الشارع، رقم العمارة، الدور والشقة)."
      );
      return;
    }
    if (!scaleAgreed) {
      setErrorMsg(
        isEn
          ? "Please tick the box confirming that the final price follows the butcher's scale before confirming the order."
          : "لازم توافق على شرط الوزن (السعر النهائي على ميزان الجزار) قبل تأكيد الطلب وإنشاء الفاتورة."
      );
      return;
    }

    setSubmitting(true);
    try {
      const record = await submitOrder({
        customerName: cleanName,
        phone: cleanPhone,
        secondaryPhone: cleanSecondary,
        zoneId: activeZone.id,
        zoneNameAr: cleanArea,
        address: cleanAddress,
        notes: cleanNotes || undefined,
        locationLat: location?.lat,
        locationLng: location?.lng,
        locationUrl: location
          ? `https://maps.google.com/?q=${location.lat.toFixed(6)},${location.lng.toFixed(6)}`
          : undefined,
        deliverySlotAr: isEn ? "Chilled delivery" : "توصيل مبرد",
        paymentMethod: activePayment.id,
        paymentLabelAr: activePayment.labelAr,
        items,
        subtotalEgp: summary.subtotalEgp,
        deliveryFeeEgp,
        totalEgp,
        hasMarketRateItems: summary.hasMarketRateItems,
        requiresVipDeposit: false,
      });

      // The server is the source of truth for persistence. Do not show the
      // success receipt or clear the cart until /api/orders/notify confirms
      // `orderSaved`. A WhatsApp failure after a saved order is shown as a
      // warning, not as a failed order.
      const sessionKey =
        typeof window !== "undefined" && getConsent()?.granted === true && isServerConsentActive()
          ? window.localStorage.getItem("hf_sid")
          : null;

      let notify: NotifyResponse | null = null;

      try {
        const res = await fetch("/api/orders/notify", {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            ...(sessionKey ? { "x-hf-session": sessionKey } : {}),
          },
          body: JSON.stringify({
            order: record,
            website: honeypotValue,
            formStartedAt,
          }),
          signal: AbortSignal.timeout(45_000),
        });
        notify = (await res.json()) as NotifyResponse;
        if (!res.ok || !notify?.orderSaved) {
          removeLocalOrder(record.orderNumber);
          setErrorMsg(
            isEn
              ? "We could not record the order on the server. Please try again, or send the order manually over WhatsApp."
              : "تعذر تسجيل الطلب على الخادم. يرجى المحاولة مرة أخرى، أو إرسال الطلب يدوياً عبر واتساب."
          );
          return;
        }
      } catch {
        removeLocalOrder(record.orderNumber);
        setErrorMsg(
          isEn
            ? "We could not confirm that the order was recorded. Please try again, or send the order manually over WhatsApp."
            : "تعذر تأكيد تسجيل الطلب. يرجى المحاولة مرة أخرى، أو إرسال الطلب يدوياً عبر واتساب."
        );
        return;
      }

      setConfirmedOrder(record);
      clearCart();

      if (notify?.ok && notify.messageId) {
        setNotificationWarning(null);
        trackEvent("Purchase", {
          content_ids: record.items.map((i) => i.refId),
          value: record.totalEgp,
          num_items: summary.itemCount,
        });
      } else {
        setNotificationWarning(
          isEn
            ? "Your order was saved, but the automatic WhatsApp notification to the farm failed. Please use the button below to send the invoice manually."
            : "تم حفظ طلبك، لكن إشعار واتساب التلقائي للمزرعة فشل. يرجى استخدام الزر بالأسفل لإرسال الفاتورة يدوياً."
        );
      }
    } catch {
      setErrorMsg(
        isEn
          ? "We could not record the order right now because of a temporary connection problem. Please try again or send the order over WhatsApp."
          : "تعذر تسجيل الطلب حالياً بسبب انقطاع مؤقت في الاتصال. يرجى المحاولة مرة أخرى أو إرسال الطلب عبر واتساب."
      );
    } finally {
      setSubmitting(false);
    }
  };

  if (!mounted) {
    return (
      <div className="mx-auto max-w-5xl px-4 py-20 text-center text-sm text-ink-muted">
        {isEn ? "Preparing your order summary…" : "جارٍ تجهيز ملخص طلبك..."}
      </div>
    );
  }

  // Confirmed Receipt View
  if (confirmedOrder) {
    const isOrderTransfer =
      confirmedOrder.paymentMethod === "instapay" ||
      confirmedOrder.paymentMethod === "ewallet";
    // Full itemised invoice: items, weights, delivery, total, address and phone
    // all travel in the WhatsApp message itself.
    const invoiceText = buildOrderWhatsAppInvoice(confirmedOrder, { isEn });
    const targetWhatsApp = isOrderTransfer
      ? SITE_CONFIG.payments.transferWhatsApp
      : SITE_CONFIG.phones.primaryWhatsApp;
    const waUrl = buildWhatsAppUrl(invoiceText, targetWhatsApp);

    return (
      <div className="mx-auto max-w-2xl px-4 pb-24 pt-12 sm:px-6 sm:pt-16">
        <div className="rounded-card border border-border-hairline bg-surface p-7 sm:p-10">
          <div className="flex flex-col items-center text-center">
            <div className="flex h-14 w-14 items-center justify-center rounded-full bg-accent/15 text-accent">
              <CheckCircle2 className="h-8 w-8" />
            </div>
            <p className="mt-4 text-xs font-semibold tracking-wider text-accent">
              {isEn ? "Your order was recorded successfully" : "تم تسجيل طلبك بنجاح"}
            </p>
            <h2 className="mt-1 font-serif text-3xl font-bold text-ink">
              {isEn ? "Thank you for trusting Happy Farm" : "شكراً لثقتك في المزرعة السعيدة"}
            </h2>
            <p className="mt-2 text-sm text-ink-secondary">
              {isEn ? "Order number:" : "رقم الطلب:"}{" "}
              <span className="tabular-price font-bold text-ink">
                {confirmedOrder.orderNumber}
              </span>
            </p>
          </div>

          {notificationWarning && (
            <div
              role="alert"
              className="mt-6 rounded-xl border border-oxblood/40 bg-oxblood/10 p-4 text-center text-[13px] font-semibold text-oxblood sm:text-sm"
            >
              {notificationWarning}
            </div>
          )}

          {/* Guided next step: automatic notification status + manual fallback */}
          <div className="mt-6 rounded-xl border border-accent/40 bg-accent/[0.07] p-4 text-center sm:p-5">
            <p className="font-serif text-lg font-bold text-ink sm:text-xl">
              {notificationWarning
                ? isEn
                  ? "One last step to confirm your order"
                  : "خطوة أخيرة لتأكيد طلبك"
                : isEn
                  ? "The farm has been notified automatically"
                  : "تم إخطار المزرعة تلقائياً"}
            </p>
            <p className="mx-auto mt-1.5 max-w-md text-[13px] leading-relaxed text-ink-secondary sm:text-sm">
              {notificationWarning
                ? isEn
                  ? "Save the order image below, then send it to the farm's WhatsApp — as soon as it arrives your order is confirmed and dispatched."
                  : "احفظ صورة الطلب بالأسفل، وأرسلها على واتساب المزرعة — بمجرد وصولها يتم تأكيد طلبك والشحن."
                : isEn
                  ? "Your order was saved and the invoice notification was accepted by WhatsApp. You can still save or send the invoice manually below if you prefer."
                  : "تم حفظ طلبك وقبول إشعار الفاتورة عبر واتساب. يمكنك أيضاً حفظ الفاتورة أو إرسالها يدوياً بالأسفل إذا رغبت."}
            </p>
            <p className="mt-2 text-[11px] font-semibold text-accent">
              {notificationWarning
                ? isEn
                  ? "Sending it yourself guarantees the fastest confirmation."
                  : "إرسالك ليها بنفسك يضمن أسرع تأكيد."
                : isEn
                  ? "Manual sending is optional when the automatic notification succeeds."
                  : "الإرسال اليدوي اختياري عند نجاح الإشعار التلقائي."}
            </p>
          </div>

          <p className="mt-6 flex items-center gap-2 text-xs font-bold text-ink">
            <span className="flex h-5 w-5 items-center justify-center rounded-full bg-accent text-[11px] font-bold text-accent-foreground">
              1
            </span>
            {isEn ? "Save the order image" : "احفظ صورة الطلب"}
          </p>
          <InvoiceReceiptCard order={confirmedOrder} isEn={isEn} />

          <p className="mt-5 flex items-center gap-2 text-xs font-bold text-ink">
            <span className="flex h-5 w-5 items-center justify-center rounded-full bg-accent text-[11px] font-bold text-accent-foreground">
              2
            </span>
            {isEn ? "Send it to the farm's WhatsApp" : "أرسلها على واتساب المزرعة"}
          </p>
          <p className="mt-1.5 text-[12px] leading-relaxed text-ink-secondary">
            {isEn
              ? "Tap the button, attach the saved image in the chat and send — your order is confirmed on arrival and dispatched the same day."
              : "اضغط الزر، وأرفق الصورة المحفوظة في المحادثة وأرسلها — بمجرد وصولها يتم تأكيد الطلب والشحن."}
          </p>

          <div className="mt-4 flex flex-col gap-3">
            <Button
              href={waUrl}
              target="_blank"
              rel="noopener noreferrer"
              size="lg"
              className="w-full"
            >
              {isOrderTransfer
                ? isEn
                  ? "Send the invoice + transfer receipt on WhatsApp"
                  : "أرسل الفاتورة وإيصال التحويل على واتساب"
                : isEn
                  ? "Send the order image on WhatsApp now"
                  : "أرسل صورة الطلب على واتساب الآن"}
            </Button>
            <Button href={`${base}/`} variant="outline" size="lg" className="w-full">
              {isEn ? "Back to the home page" : "العودة للصفحة الرئيسية"}
            </Button>
          </div>

          <p className="mt-5 text-center text-xs text-ink-muted">
            {isEn ? "Quick contact:" : "للتواصل السريع:"} {SITE_CONFIG.phones.primaryDisplay} —{" "}
            {SITE_CONFIG.phones.secondaryDisplay}
          </p>
        </div>
      </div>
    );
  }

  // Empty Cart Guard
  if (items.length === 0) {
    return (
      <div className="mx-auto max-w-xl px-4 py-20 text-center sm:px-6">
        <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-full border border-border-hairline bg-subtle text-ink-muted">
          <ShoppingBag className="h-6 w-6" />
        </div>
        <h2 className="mt-5 font-serif text-3xl font-bold text-ink">
          {isEn ? "Your cart is empty" : "سلة التسوق فارغة حالياً"}
        </h2>
        <p className="mt-2 text-sm text-ink-secondary">
          {isEn
            ? "Add a curated box or individual cuts first to complete a chilled delivery order."
            : "أضف باقة منسّقة أو قطعيات فردية أولاً لإتمام طلب التوصيل المبرد."}
        </p>
        <div className="mt-7 flex flex-wrap justify-center gap-3">
          <Button href={`${base}/bundles`} size="lg">
            {isEn ? "Browse the boxes" : "تصفّح الباقات"}
          </Button>
          <Button href={`${base}/shop`} variant="outline" size="lg">
            {isEn ? "Main menu" : "المنيو الرئيسي"}
          </Button>
        </div>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-6xl px-3 pb-40 pt-5 sm:pb-24 sm:px-6 sm:pt-12">
      <div className="mb-4 sm:mb-8">
        <p className="text-[11px] font-semibold tracking-wider text-accent sm:text-xs">
          {isEn ? "Checkout — chilled delivery" : "إتمام الطلب — توصيل مبرد"}
        </p>
        <h2 className="mt-1 font-serif text-2xl font-bold leading-tight text-ink sm:text-4xl">
          {isEn ? "Delivery details & invoice confirmation" : "بيانات التوصيل وتأكيد الفاتورة"}
        </h2>
      </div>

      <form
        onSubmit={handleSubmit}
        className="grid gap-5 sm:gap-8 lg:grid-cols-12 lg:items-start"
      >
        <input
          type="text"
          name="website"
          tabIndex={-1}
          autoComplete="off"
          aria-hidden="true"
          className="sr-only pointer-events-none"
        />
        {/* Main Form Column */}
        <div className="order-2 space-y-4 sm:space-y-6 lg:order-1 lg:col-span-7">
          {/* Customer Info */}
          <section className="rounded-card border border-border-hairline bg-surface p-4 sm:p-6">
            <h2 className="flex items-center gap-2 font-serif text-xl font-bold text-ink">
              <MapPin className="h-5 w-5 text-accent" />
              <span>{isEn ? "1. Customer details & delivery address" : "1. بيانات العميل وعنوان التوصيل"}</span>
            </h2>

            <div className="mt-5 grid gap-4 sm:grid-cols-2">
              <div className="sm:col-span-2">
                <label
                  htmlFor="customer-name"
                  className="block text-xs font-semibold text-ink-secondary"
                >
                  {isEn ? "Full name *" : "الاسم بالكامل *"}
                </label>
                <input
                  id="customer-name"
                  type="text"
                  required
                  value={customerName}
                  onChange={(e) => setCustomerName(e.target.value)}
                  placeholder={isEn ? "First and last name" : "الاسم الثنائي أو الثلاثي"}
                  className="mt-1.5 h-11 w-full rounded-xl border border-border-hairline bg-canvas px-3.5 text-[16px] text-ink placeholder:text-[13px] placeholder:text-ink-muted focus:border-accent focus:outline-none sm:px-4 sm:text-sm sm:placeholder:text-sm"
                />
              </div>

              <div>
                <label
                  htmlFor="customer-phone"
                  className="block text-xs font-semibold text-ink-secondary"
                >
                  {isEn ? "Mobile number (WhatsApp) *" : "رقم الموبايل (واتساب) *"}
                </label>
                <input
                  id="customer-phone"
                  type="tel"
                  required
                  dir="ltr"
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  placeholder="010xxxxxxxx"
                  className="mt-1.5 h-11 w-full rounded-xl border border-border-hairline bg-canvas px-3.5 text-[16px] text-ink placeholder:text-[13px] placeholder:text-ink-muted focus:border-accent focus:outline-none sm:px-4 sm:text-sm sm:placeholder:text-sm"
                />
              </div>

              <div>
                <label
                  htmlFor="secondary-phone"
                  className="block text-xs font-semibold text-ink-secondary"
                >
                  {isEn ? "Alternative number (optional)" : "رقم بديل (اختياري)"}
                </label>
                <input
                  id="secondary-phone"
                  type="tel"
                  dir="ltr"
                  value={secondaryPhone}
                  onChange={(e) => setSecondaryPhone(e.target.value)}
                  placeholder="011xxxxxxxx"
                  className="mt-1.5 h-11 w-full rounded-xl border border-border-hairline bg-canvas px-3.5 text-[16px] text-ink placeholder:text-[13px] placeholder:text-ink-muted focus:border-accent focus:outline-none sm:px-4 sm:text-sm sm:placeholder:text-sm"
                />
              </div>

              <div className="sm:col-span-2">
                <label
                  htmlFor="delivery-area"
                  className="block text-xs font-semibold text-ink-secondary"
                >
                  {isEn ? "Delivery area *" : "منطقة التوصيل *"}
                </label>
                <input
                  id="delivery-area"
                  type="text"
                  required
                  value={areaName}
                  onChange={(e) => setAreaName(e.target.value)}
                  placeholder={
                    isEn
                      ? "Write your area or city — e.g. Fifth Settlement, Sheikh Zayed, Maadi, Alexandria"
                      : "اكتب اسم منطقتك أو مدينتك — مثال: التجمع الخامس، الشيخ زايد، المعادي، الإسكندرية"
                  }
                  className="mt-1.5 h-11 w-full rounded-xl border border-border-hairline bg-canvas px-3.5 text-[16px] text-ink placeholder:text-[13px] placeholder:text-ink-muted focus:border-accent focus:outline-none sm:px-4 sm:text-sm sm:placeholder:text-sm"
                />
              </div>

              <div className="sm:col-span-2">
                <label
                  htmlFor="delivery-address"
                  className="block text-xs font-semibold text-ink-secondary"
                >
                  {isEn ? "Detailed address *" : "العنوان التفصيلي *"}
                </label>
                <textarea
                  id="delivery-address"
                  required
                  rows={2}
                  value={address}
                  onChange={(e) => setAddress(e.target.value)}
                  placeholder={
                    isEn
                      ? "Compound or street name, building or villa number, floor, flat, and the nearest landmark"
                      : "اسم الكمبوند أو الشارع، رقم العمارة أو الفيلا، الدور، الشقة، وأقرب علامة مميزة"
                  }
                  className="mt-1.5 w-full rounded-xl border border-border-hairline bg-canvas p-3 text-[16px] text-ink placeholder:text-[13px] placeholder:text-ink-muted focus:border-accent focus:outline-none sm:p-3.5 sm:text-sm sm:placeholder:text-sm"
                />
              </div>

              <div className="sm:col-span-2">
                <label
                  htmlFor="order-notes"
                  className="block text-xs font-semibold text-ink-secondary"
                >
                  {isEn ? "Order notes (optional)" : "ملاحظات الطلب (اختياري)"}
                </label>
                <textarea
                  id="order-notes"
                  rows={2}
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  placeholder={
                    isEn
                      ? "Delivery instructions, preferred time, or any extra note for the farm"
                      : "تعليمات التوصيل، الوقت المفضل، أو أي ملاحظة إضافية للمزرعة"
                  }
                  className="mt-1.5 w-full rounded-xl border border-border-hairline bg-canvas p-3 text-[16px] text-ink placeholder:text-[13px] placeholder:text-ink-muted focus:border-accent focus:outline-none sm:p-3.5 sm:text-sm sm:placeholder:text-sm"
                />
              </div>

              <LocationMapPicker
                value={location}
                onChange={setLocation}
                isEn={isEn}
              />
            </div>
          </section>

          {/* Payment Method: COD (No Deposit) / InstaPay / E-Wallet */}
          <section className="rounded-card border border-border-hairline bg-surface p-4 sm:p-6">
            <h2 className="flex items-center gap-2 font-serif text-xl font-bold text-ink">
              <CreditCard className="h-5 w-5 text-accent" />
              <span>{isEn ? "2. Payment method" : "2. طريقة الدفع"}</span>
            </h2>

            <div className="mt-4 space-y-3">
              {PAYMENT_METHODS.map((pm) => {
                const isSelected = pm.id === paymentMethod;
                return (
                  <button
                    key={pm.id}
                    type="button"
                    onClick={() => setPaymentMethod(pm.id)}
                    className={`flex w-full items-start justify-between gap-4 rounded-xl border p-4 ${isEn ? "text-left" : "text-right"} transition-all ${
                      isSelected
                        ? "border-accent bg-subtle/80"
                        : "border-border-hairline bg-canvas hover:border-ink/40"
                    }`}
                  >
                    <div>
                      <p className="text-sm font-bold text-ink">
                        {isEn ? PAYMENT_METHODS_EN[pm.id]?.label ?? pm.labelAr : pm.labelAr}
                      </p>
                      <p className="mt-1 text-xs text-ink-muted">
                        {isEn ? PAYMENT_METHODS_EN[pm.id]?.note ?? pm.noteAr : pm.noteAr}
                      </p>
                    </div>
                    <span
                      className={`mt-1 h-4 w-4 shrink-0 rounded-full border ${
                        isSelected
                          ? "border-accent bg-accent"
                          : "border-border-hairline"
                      }`}
                    />
                  </button>
                );
              })}
            </div>

            {/* Instant Copyable Transfer Details Box for InstaPay & E-Wallet */}
            {isTransferMethod && (
              <div className="mt-4 rounded-xl border border-accent/40 bg-subtle/70 p-4">
                <p className="text-xs font-semibold text-accent">
                  {paymentMethod === "instapay"
                    ? isEn
                      ? "InstaPay transfer details"
                      : "بيانات التحويل عبر إنستا باي (InstaPay)"
                    : isEn
                      ? "E-wallet transfer details"
                      : "بيانات التحويل عبر المحفظة الإلكترونية"}
                </p>

                <div className="mt-3 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-border-hairline bg-surface px-4 py-3">
                  <div>
                    <p className="text-[11px] text-ink-muted">
                      {isEn ? "Approved transfer number" : "الرقم المعتمد للتحويل"}
                    </p>
                    <p
                      className="tabular-price mt-0.5 text-lg font-bold tracking-wide text-ink"
                      dir="ltr"
                    >
                      {SITE_CONFIG.payments.instapayNumber}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={handleCopyTransferNumber}
                    className="inline-flex h-9 items-center gap-1.5 rounded-full border border-border-hairline bg-subtle px-3.5 text-xs font-semibold text-ink transition-colors hover:border-accent"
                  >
                    {copiedTransfer ? (
                      <>
                        <Check className="h-3.5 w-3.5 text-accent" />
                        <span>{isEn ? "Copied" : "تم النسخ"}</span>
                      </>
                    ) : (
                      <>
                        <Copy className="h-3.5 w-3.5" />
                        <span>{isEn ? "Copy number" : "نسخ الرقم"}</span>
                      </>
                    )}
                  </button>
                </div>

                <p className="mt-3 text-xs leading-relaxed text-ink-secondary">
                  {isEn
                    ? "Once the transfer is done, tap "
                    : "بعد إتمام التحويل، اضغط على "}
                  <strong className="text-ink">
                    {isEn
                      ? "(Confirm order & create invoice)"
                      : "(تأكيد الطلب وإنشاء الفاتورة)"}
                  </strong>{" "}
                  {isEn
                    ? "then send the invoice and attach a photo of the transfer receipt in the WhatsApp chat on "
                    : "ثم أرسل الفاتورة مع "}
                  {!isEn && (
                    <strong className="text-ink">إرفاق صورة إيصال التحويل</strong>
                  )}{" "}
                  {!isEn && "في محادثة واتساب الرقم "}
                  <span className="tabular-price font-semibold text-ink" dir="ltr">
                    {SITE_CONFIG.payments.instapayNumber}
                  </span>
                  .
                </p>
              </div>
            )}

          </section>

          {/* Keep order confirmation in the normal page flow, directly below
              payment options, so it never covers checkout controls or content. */}
          <section
            id="checkout-confirm"
            className="rounded-card border border-border-hairline bg-surface p-4 sm:p-5"
          >
            {errorMsg && (
              <p
                role="alert"
                className="mb-2 rounded-xl border border-oxblood/40 bg-oxblood/10 px-3 py-2 text-[11.5px] font-semibold text-oxblood sm:mb-3 sm:text-xs"
              >
                {errorMsg}
              </p>
            )}
            <label
              htmlFor="scale-clause"
              className="mb-2.5 flex cursor-pointer items-start gap-2.5 rounded-xl border border-accent/45 bg-accent/[0.07] p-3 sm:mb-3"
            >
              <input
                id="scale-clause"
                type="checkbox"
                checked={scaleAgreed}
                onChange={(e) => {
                  setScaleAgreed(e.target.checked);
                  if (e.target.checked) setErrorMsg(null);
                }}
                className="mt-0.5 h-4 w-4 shrink-0 accent-[#8C1F17]"
              />
              <span className="text-[11.5px] font-semibold leading-relaxed text-ink sm:text-xs">
                {isEn
                  ? "I have read and agree: the final invoice price differs slightly with the butcher's cutting, whether a little more or a little less, depending on the weight of the cut."
                  : "قرأت وموافق: السعر النهائي للفاتورة يختلف قليلاً بحسب تقطيع الجزار؛ سواء بالزيادة أو النقصان حسب وزن القطعية."}
              </span>
            </label>
            <Button
              type="submit"
              size="lg"
              disabled={submitting}
              className="w-full"
            >
              {submitting
                ? isEn
                  ? "Confirming your order…"
                  : "جارٍ تأكيد الطلب..."
                : isEn
                  ? "Confirm order & create invoice"
                  : "تأكيد الطلب وإنشاء الفاتورة"}
            </Button>
            <p className="mt-2 flex items-center justify-center gap-1.5 text-center text-[10.5px] text-ink-muted sm:mt-3 sm:text-[11px]">
              <ShieldCheck className="h-3.5 w-3.5 shrink-0 text-accent" />
              <span>
                {isEn
                  ? "Cash on delivery, InstaPay or e-wallet."
                  : "الدفع عند الاستلام، أو إنستا باي، أو محفظة."}
              </span>
            </p>
          </section>
        </div>

        {/* Sticky Order Summary Sidebar */}
        <aside className="order-1 lg:order-2 lg:sticky lg:top-24 lg:col-span-5">
          <div className="rounded-card border border-border-hairline bg-surface p-4 sm:p-6">
            <div className="flex items-center justify-between border-b border-border-hairline pb-3 sm:pb-4">
              <h2 className="font-serif text-lg font-bold text-ink sm:text-xl">
                {isEn ? "Order summary" : "ملخص الطلب"} ({summary.itemCount})
              </h2>
              <Link
                href={`${base}/shop`}
                className="text-xs font-semibold text-accent hover:underline"
              >
                + {isEn ? "Add items" : "إضافة أصناف"}
              </Link>
            </div>

            <div className="mt-3 max-h-[190px] space-y-2.5 overflow-y-auto pl-1 sm:mt-4 sm:max-h-[320px] sm:space-y-3">
              {items.map((item) => (
                <div
                  key={item.uid}
                  className="flex items-start justify-between gap-3 border-b border-border-hairline/60 pb-3 text-xs last:border-b-0"
                >
                  <div>
                    <p className="font-bold text-ink">
                      {isEn ? lineItemName(item.nameAr, "en") : item.nameAr}{" "}
                      <span className="tabular-price text-ink-muted">
                        × {item.quantity}
                      </span>
                    </p>
                    <p className="mt-0.5 text-ink-muted">
                      {item.variantSummaryAr}
                    </p>
                    {item.butcherNote && (
                      <p className="mt-0.5 text-ink-secondary">
                        {isEn ? "Note" : "ملاحظة"}: {item.butcherNote}
                      </p>
                    )}
                  </div>
                  <p className="tabular-price shrink-0 font-bold text-ink">
                    {item.unitPriceEgp !== null
                      ? formatEGP(
                          item.unitPriceEgp * item.quantity,
                          isEn ? "en" : "ar"
                        )
                      : isEn
                        ? "Market rate"
                        : "بسعر اليوم"}
                  </p>
                </div>
              ))}
            </div>

            <div className="mt-4 space-y-2 border-t border-border-hairline pt-4 text-sm">
              <div className="flex justify-between text-ink-secondary">
                <span>{isEn ? "Subtotal" : "المجموع الفرعي"}</span>
                <span className="tabular-price font-semibold text-ink">
                  {formatEGP(summary.subtotalEgp, isEn ? "en" : "ar")}
                </span>
              </div>
              <div className="flex justify-between text-ink-secondary">
                <span>{isEn ? "Chilled delivery" : "التوصيل المبرد"}</span>
                <span
                  className={`text-[11px] font-semibold ${
                    isFreeShipping ? "text-emerald-600 dark:text-emerald-300" : "text-ink-muted"
                  }`}
                >
                  {/* The total below already carries this fee: printing the amount
                      is the only way 630 + 80 = 710 adds up on screen. */}
                  {isFreeShipping
                    ? isEn
                      ? "Free"
                      : "مجاني"
                    : formatEGP(SITE_CONFIG.deliveryFeeEgp, isEn ? "en" : "ar")}
                </span>
              </div>
              <div className="flex items-baseline justify-between border-t border-border-hairline pt-3">
                <span className="font-bold text-ink">{isEn ? "Total" : "الإجمالي"}</span>
                <span className="tabular-price font-serif text-2xl font-bold text-ink">
                  {formatEGP(totalEgp, isEn ? "en" : "ar")}
                </span>
              </div>
            </div>

          </div>
        </aside>
      </form>
    </div>
  );
}
