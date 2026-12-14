/**
 * جامعات البيانات — بعد قرار المراجعة (بند ٠٢: البصمة الرقمية تتشال).
 *
 * اللي اتشال نهائيًا: بصمة canvas، بصمة WebGL، بصمة الصوت، قائمة الخطوط،
 * كشف مانع الإعلانات، سعة التخزين، نوع الشبكة، قائمة الإضافات.
 *
 * اللي فضل: أداء الصفحة (مش بيانات شخصية) + طلب الموقع الجغرافي اللي
 * بيتنادى من واجهة المستخدم بموافقة صريحة بس.
 */

/**
 * معرّف زائر أول-طرف (اتبدّل بالبصمة الرقمية — قرار البند ٠٢).
 *
 * مفيش canvas ولا WebGL ولا audio ولا خطوط ولا مانع إعلانات. بنولّد
 * معرّف عشوائي واحد ونخزّنه في كوكي أول-طرف، وبيميّز الزائر الراجع
 * بنفس الفايدة التجارية من غير أي تتبّع خفي.
 *
 * الشرط الوحيد: الكوكي بتتكتب بعد الموافقة بس — التبويب بيتم من
 * `consent.ts` قبل أي تتبّع.
 */
export const VISITOR_COOKIE = "hf_vid";
const VISITOR_COOKIE_DAYS = 180;

export interface CollectedVisitor {
  visitorId: string | null;
  /** مصدر المعرّف: كوكي مثبتة بعد موافقة، أو مولّدة للتو */
  source: "cookie" | "new" | "blocked";
  /** موافقة مسجّلة فعلًا — لو null يبقى مفيش تتبّع */
  consent: { granted: boolean; at: string | null; policyVersion: string | null } | null;
}

function readCookie(name: string): string | null {
  try {
    const hit = document.cookie
      .split("; ")
      .find((row) => row.startsWith(name + "="));
    return hit ? decodeURIComponent(hit.slice(name.length + 1)) : null;
  } catch {
    return null;
  }
}

function writeConsentCookie(name: string, value: string): boolean {
  try {
    const maxAge = VISITOR_COOKIE_DAYS * 24 * 60 * 60;
    document.cookie = `${name}=${encodeURIComponent(value)}; Max-Age=${maxAge}; Path=/; SameSite=Lax`;
    return readCookie(name) === value;
  } catch {
    return false;
  }
}

/**
 * بيرجّع معرّف الزائر لو فيه موافقة. من غير موافقة بيرجّع null
 * ومش بيكتب أي كوكي — يعني مفيش تتبّع قبل الإذن.
 */
export function collectVisitor(consent: { granted: boolean; at: string | null; policyVersion: string | null } | null): CollectedVisitor {
  if (!consent?.granted) return { visitorId: null, source: "blocked", consent };
  const existing = readCookie(VISITOR_COOKIE);
  if (existing) return { visitorId: existing, source: "cookie", consent };
  const fresh = typeof crypto !== "undefined" && "randomUUID" in crypto
    ? crypto.randomUUID()
    : `v_${Date.now()}_${Math.random().toString(36).slice(2, 12)}`;
  const ok = writeConsentCookie(VISITOR_COOKIE, fresh);
  return { visitorId: ok ? fresh : null, source: ok ? "new" : "blocked", consent };
}

/* ─────────────────────────────── الأداء ─────────────────────────────── */

export interface CollectedPerformance {
  dnsMs: number | null;
  tcpMs: number | null;
  tlsMs: number | null;
  ttfbMs: number | null;
  domReadyMs: number | null;
  loadMs: number | null;
  lcpMs: number | null;
  cls: number | null;
  fcpMs: number | null;
  resources: number;
  transferKb: number;
}

/**
 * بيجمع قياسات الأداء المتاحة من المتصفح.
 *
 * `INP` مش هنا: بيتقاس على مدى حياة الصفحة كلها، فهو بيتجمّع منفصل
 * عند الخروج. القيمة هنا للتحميل الأول.
 */
export function collectPerformance(): CollectedPerformance {
  const nav = performance.getEntriesByType("navigation")[0] as
    | PerformanceNavigationTiming
    | undefined;
  const paint = performance.getEntriesByType("paint");
  const fcp = paint.find((p) => p.name === "first-contentful-paint");
  const resources = performance.getEntriesByType("resource") as PerformanceResourceTiming[];
  const transferKb =
    Math.round(
      resources.reduce((sum, r) => sum + (r.transferSize || 0), 0) / 1024
    ) || 0;

  return {
    dnsMs: nav ? Math.round(nav.domainLookupEnd - nav.domainLookupStart) : null,
    tcpMs: nav ? Math.round(nav.connectEnd - nav.connectStart) : null,
    tlsMs: nav && nav.secureConnectionStart > 0
      ? Math.round(nav.connectEnd - nav.secureConnectionStart)
      : null,
    ttfbMs: nav ? Math.round(nav.responseStart - nav.requestStart) : null,
    domReadyMs: nav ? Math.round(nav.domContentLoadedEventEnd) : null,
    loadMs: nav ? Math.round(nav.loadEventEnd) : null,
    lcpMs: null, // بيتحدّث لاحقًا من PerformanceObserver
    cls: 0,
    fcpMs: fcp ? Math.round(fcp.startTime) : null,
    resources: resources.length,
    transferKb,
  };
}

/* ───────────────────────── الموقع الجغرافي ───────────────────────── */

/**
 * الموقع الجغرافي — بإذن صريح بس.
 *
 * المتصفح بيعرض نافذة إذن، ومفيش طريق تقني حوالينها. الوظيفة دي
 * بترجع خطأ لو المستخدم رفض، والمستدعي بيتعامل مع ده كحالة عادية.
 */
export function requestLocation(): Promise<GeolocationPosition> {
  return new Promise((resolve, reject) => {
    if (!("geolocation" in navigator)) {
      reject(new Error("geolocation_unavailable"));
      return;
    }
    navigator.geolocation.getCurrentPosition(resolve, reject, {
      enableHighAccuracy: true,
      timeout: 10_000,
      maximumAge: 0,
    });
  });
}
