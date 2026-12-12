"use client";

import { useEffect, useRef } from "react";
import { usePathname } from "next/navigation";

/**
 * بيسجّل إن صفحة اتفتحت.
 *
 * الحدث اللي بيتبعت مالوش أي بيانات شخصية: المسار، والصفحة اللي جه
 * منها، ونوع الجهاز. مفيش كوكيز ومفيش IP ومفيش معرّف بيفضل.
 *
 * `sendBeacon` مش مستخدمة عن قصد: `fetch` مع `keepalive` بيعمل نفس
 * الشغل وبيسمح بالتخلي عن الطلب بهدوء لو المستخدم قفل التاب فورًا.
 *
 * كل المسار ده اختياري: لو المسار رجع خطأ، الصفحة مش بتتأثر — بيتم
 * ابتلاع الخطأ. الإحصاء مساعد، مش شرط لعرض الصفحة.
 */
export function PageViewTracker() {
  const pathname = usePathname();
  const lastPath = useRef<string | null>(null);

  useEffect(() => {
    if (!pathname) return;
    // StrictMode في التطوير بينفّذ الـeffect مرتين — من غير الحاجز ده
    // كل صفحة بتتحسب مرتين في السجلات.
    if (lastPath.current === pathname) return;
    lastPath.current = pathname;

    // صفحات الأدمن مش زيارات عملاء — تسجيلها بيلخبط كل الأرقام.
    if (pathname.startsWith("/admin")) return;

    const controller = new AbortController();

    void fetch("/api/analytics", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({
        event: pathname === "/" ? "page_view" : pathname.startsWith("/shop/") ? "product_view" : "page_view",
        path: pathname,
      }),
      keepalive: true,
      signal: controller.signal,
    }).catch(() => {
      // متعمّد: التتبع مايوقفش الصفحة.
    });

    return () => controller.abort();
  }, [pathname]);

  return null;
}
