"use client";

import { useEffect, useRef } from "react";
import { usePathname, useSearchParams } from "next/navigation";

/**
 * جامع التتبّع الكامل في المتصفح.
 *
 * ⚠ تجارب — مش إطلاق تجاري.
 *
 * اللي بيجمعه:
 *   ▸ جلسة: معرّف ثابت في localStorage، ونوع الجهاز والنظام والمتصفح،
 *     واللغة والمنطقة الزمنية، ومقاس الشاشة، والصفحة اللي جه منها،
 *     ووسوم UTM.
 *   ▸ صفحات: كل انتقال، ووقت البقاء في كل صفحة قبل الانتقال.
 *   ▸ ضغطات: كل ضغطة بإحداثياتها، وإيه اللي اتضغط عليه.
 *   ▸ تمرير: نسبة التمرير القصوى في كل صفحة، وعمق التمرير.
 *   ▸ بحث: نص كل بحث ونتايجه، والضغط على النتيجة.
 *   ▸ نماذج: كل حقل وكل تعديل فيه، والتخلّي عن النموذج.
 *   ▸ أخطاء: أي خطأ JS على الصفحة.
 *   ▸ غضب: ضغط متكرر في نفس المكان.
 *
 * ليه طابور مش إرسال فوري: كل ضغطة لو بعتت طلب لوحدها، الزائر
 * العادي بيعمل مئات الطلبات ويبطّأ الموقع. الطابور بيجمع وبيبعت
 * كل ثانيتين أو عند بلوغ العدد، وبيستخدم sendBeacon عند الخروج
 * عشان الضغطة الأخيرة متضيعش.
 */

const ENDPOINT = "/api/track";
const SESSION_STORAGE_KEY = "hf_sid";
const FLUSH_INTERVAL_MS = 2000;
const MAX_QUEUE = 25;

type QueuedEvent = {
  event: string;
  path?: string;
  label?: string;
  valueNum?: number;
  valueText?: string;
  x?: number;
  y?: number;
  scrollPct?: number;
  durationMs?: number;
  meta?: unknown;
};

function newSessionKey(): string {
  if (typeof crypto !== "undefined" && "randomUUID" in crypto) {
    return crypto.randomUUID();
  }
  return `s_${Date.now()}_${Math.random().toString(36).slice(2, 12)}`;
}

function getSessionKey(): string {
  try {
    const existing = window.localStorage.getItem(SESSION_STORAGE_KEY);
    if (existing) return existing;
    const created = newSessionKey();
    window.localStorage.setItem(SESSION_STORAGE_KEY, created);
    return created;
  } catch {
    // التخزين مقفول (سفاري خاص مثلًا) — جلسة للتاب ده بس.
    return newSessionKey();
  }
}

function detectDevice(): string {
  const ua = navigator.userAgent;
  if (/ipad|tablet|playbook|silk/i.test(ua)) return "tablet";
  if (/mobile|iphone|android|blackberry|iemobile/i.test(ua)) return "mobile";
  return "desktop";
}

function detectOs(): string {
  const ua = navigator.userAgent;
  if (/windows/i.test(ua)) return "Windows";
  if (/android/i.test(ua)) return "Android";
  if (/iphone|ipad|ipod/i.test(ua)) return "iOS";
  if (/mac os/i.test(ua)) return "macOS";
  if (/linux/i.test(ua)) return "Linux";
  return "unknown";
}

function detectBrowser(): string {
  const ua = navigator.userAgent;
  if (/edg\//i.test(ua)) return "Edge";
  if (/chrome|crios/i.test(ua)) return "Chrome";
  if (/firefox|fxios/i.test(ua)) return "Firefox";
  if (/safari/i.test(ua)) return "Safari";
  return "unknown";
}

/** اسم مختصر للحاجة اللي اتضغطت — مقروء في التقارير. */
function describeTarget(target: Element | null): string {
  if (!target) return "unknown";
  const el = target.closest("[data-track],a,button,input,select,textarea,summary") ?? target;
  const explicit = el.getAttribute("data-track");
  if (explicit) return explicit;
  const tag = el.tagName.toLowerCase();
  const text = (el.getAttribute("aria-label") || el.textContent || "").trim().slice(0, 60);
  const href = el.getAttribute("href");
  if (href) return `${tag}:${href}`.slice(0, 60);
  return text ? `${tag}:${text}` : tag;
}

export function Tracker() {
  const pathname = usePathname();
  const searchParams = useSearchParams();

  const queue = useRef<QueuedEvent[]>([]);
  const searches = useRef<{ query: string; results: number; clickedRef?: string; path?: string }[]>([]);
  const formFields = useRef<
    { formId: string; fieldName: string; value: string | null; edits?: number; path?: string }[]
  >([]);
  const abandoned = useRef<string[]>([]);
  const sessionKey = useRef<string | null>(null);
  const sessionSent = useRef(false);
  const pageEnteredAt = useRef<number>(Date.now());
  const maxScroll = useRef<number>(0);
  const scrollSent = useRef<Set<number>>(new Set());
  const lastClick = useRef<{ label: string; at: number }>({ label: "", at: 0 });
  const currentPath = useRef<string>("");

  /* ---------------------------------------------------------- الإرسال --- */

  const flush = useRef((useBeacon: boolean) => {
    if (!sessionKey.current) return;
    const hasWork =
      queue.current.length > 0 ||
      searches.current.length > 0 ||
      formFields.current.length > 0 ||
      abandoned.current.length > 0 ||
      !sessionSent.current;
    if (!hasWork) return;

    const payload = {
      sessionKey: sessionKey.current,
      session: sessionSent.current
        ? undefined
        : {
            device: detectDevice(),
            os: detectOs(),
            browser: detectBrowser(),
            language: navigator.language,
            timezone: Intl.DateTimeFormat().resolvedOptions().timeZone,
            screen: `${window.screen.width}x${window.screen.height}`,
            viewport: `${window.innerWidth}x${window.innerHeight}`,
            referrer: document.referrer || null,
            landingPath: window.location.pathname,
            utmSource: searchParams.get("utm_source"),
            utmMedium: searchParams.get("utm_medium"),
            utmCampaign: searchParams.get("utm_campaign"),
          },
      events: queue.current.splice(0, queue.current.length),
      searches: searches.current.splice(0, searches.current.length),
      formFields: formFields.current.splice(0, formFields.current.length),
      formAbandoned: abandoned.current.splice(0, abandoned.current.length),
    };

    sessionSent.current = true;
    const body = JSON.stringify(payload);

    if (useBeacon && typeof navigator.sendBeacon === "function") {
      // عند إغلاق الصفحة، fetch ممكن يتلغى — sendBeacon مضمون.
      navigator.sendBeacon(ENDPOINT, new Blob([body], { type: "application/json" }));
      return;
    }

    void fetch(ENDPOINT, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body,
      keepalive: true,
    }).catch(() => {
      /* التتبّع مايوقفش الموقع */
    });
  });

  /* --------------------------------------------------------- المستمعين --- */

  useEffect(() => {
    sessionKey.current = getSessionKey();

    const push = (event: QueuedEvent) => {
      queue.current.push(event);
      if (queue.current.length >= MAX_QUEUE) flush.current(false);
    };

    /* ── ضغطات ── */
    const onClick = (nativeEvent: MouseEvent) => {
      const target = nativeEvent.target as Element | null;
      const label = describeTarget(target);
      const now = Date.now();

      push({
        event: "click",
        path: currentPath.current,
        label,
        x: Math.round(nativeEvent.clientX),
        y: Math.round(nativeEvent.clientY),
        meta: { tag: target?.tagName },
      });

      // ضغط غضب: نفس الهدف ٣ مرات في أقل من ثانية.
      if (label === lastClick.current.label && now - lastClick.current.at < 900) {
        push({
          event: "rage_click",
          path: currentPath.current,
          label,
          meta: { gapMs: now - lastClick.current.at },
        });
      }
      lastClick.current = { label, at: now };
    };

    /* ── تمرير ── */
    let rafPending = false;
    const onScroll = () => {
      if (rafPending) return;
      rafPending = true;
      requestAnimationFrame(() => {
        rafPending = false;
        const doc = document.documentElement;
        const total = doc.scrollHeight - window.innerHeight;
        const pct = total > 0 ? Math.round((window.scrollY / total) * 100) : 0;
        if (pct > maxScroll.current) maxScroll.current = pct;
        // تسجيل عند عبور ٢٥ / ٥٠ / ٧٥ / ١٠٠ — مش كل بكسل.
        for (const milestone of [25, 50, 75, 100]) {
          if (pct >= milestone && !scrollSent.current.has(milestone)) {
            scrollSent.current.add(milestone);
            push({
              event: "scroll",
              path: currentPath.current,
              scrollPct: milestone,
            });
          }
        }
      });
    };

    /* ── نماذج ── */
    const onInput = (nativeEvent: Event) => {
      const el = nativeEvent.target as HTMLInputElement | null;
      if (!el || !el.name) return;
      const form = el.closest("form");
      const formId = form?.getAttribute("data-track-form") || form?.id || "unknown_form";
      const isSensitive =
        el.type === "password" ||
        /passcode|password|secret|token/i.test(el.name);
      formFields.current.push({
        formId,
        fieldName: el.name,
        // كلمة السر مبتتسجّلش نصًا حتى في بيئة تجارب — سر واحد
        // بيتسرّب بيلغي كل فايدة من السجلات.
        value: isSensitive ? "[redacted]" : el.value,
        edits: 1,
        path: currentPath.current,
      });
      if (formFields.current.length >= MAX_QUEUE) flush.current(false);
    };

    const onFormSubmit = (nativeEvent: Event) => {
      const form = nativeEvent.target as HTMLFormElement | null;
      const formId = form?.getAttribute("data-track-form") || form?.id;
      if (!formId) return;
      const el = nativeEvent as unknown as { submitter?: HTMLElement };
      push({
        event: "form_submit",
        path: currentPath.current,
        label: formId,
        meta: { submitter: el.submitter?.getAttribute("data-track") ?? null },
      });
      flush.current(false);
    };

    /* ── بحث ── */
    const onSearch = (nativeEvent: Event) => {
      const detail = (nativeEvent as CustomEvent).detail as
        | { query?: string; results?: number }
        | undefined;
      const query = detail?.query?.trim();
      if (!query) return;
      searches.current.push({
        query,
        results: Number(detail?.results) || 0,
        path: currentPath.current,
      });
      push({ event: "search", path: currentPath.current, valueText: query });
      flush.current(false);
    };

    /* ── أخطاء ── */
    const onError = (nativeEvent: ErrorEvent) => {
      push({
        event: "error",
        path: currentPath.current,
        label: nativeEvent.message?.slice(0, 200),
        meta: { source: nativeEvent.filename, line: nativeEvent.lineno },
      });
    };

    /* ── إغلاق الصفحة ── */
    const onVisibility = () => {
      if (document.visibilityState === "hidden") {
        push({
          event: "page_leave",
          path: currentPath.current,
          durationMs: Date.now() - pageEnteredAt.current,
          scrollPct: maxScroll.current,
        });
        flush.current(true);
      }
    };

    window.addEventListener("click", onClick, { capture: true, passive: true });
    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("input", onInput, { capture: true, passive: true });
    window.addEventListener("submit", onFormSubmit, true);
    window.addEventListener("hf:search", onSearch as EventListener);
    window.addEventListener("error", onError);
    document.addEventListener("visibilitychange", onVisibility);

    const timer = window.setInterval(() => flush.current(false), FLUSH_INTERVAL_MS);

    return () => {
      window.removeEventListener("click", onClick, true);
      window.removeEventListener("scroll", onScroll);
      window.removeEventListener("input", onInput, true);
      window.removeEventListener("submit", onFormSubmit, true);
      window.removeEventListener("hf:search", onSearch as EventListener);
      window.removeEventListener("error", onError);
      document.removeEventListener("visibilitychange", onVisibility);
      window.clearInterval(timer);
      flush.current(true);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  /* ------------------------------------------------------ تغيير الصفحة --- */

  useEffect(() => {
    const path = pathname + (searchParams.toString() ? `?${searchParams.toString()}` : "");
    const previous = currentPath.current;

    // وقت البقاء في الصفحة السابقة — ده اللي بيقول إيه اللي الناس
    // بتقراه فعلًا وإيه اللي بتسيبه بسرعة.
    if (previous) {
      queue.current.push({
        event: "page_leave",
        path: previous,
        durationMs: Date.now() - pageEnteredAt.current,
        scrollPct: maxScroll.current,
      });
    }

    currentPath.current = path;
    pageEnteredAt.current = Date.now();
    maxScroll.current = 0;
    scrollSent.current = new Set();

    queue.current.push({
      event: "page_view",
      path,
    });

    // النموذج اللي فيه حقول اتكتبت واتساب من غير إرسال = تخلّي.
    const touchedForms = new Set(formFields.current.map((f) => f.formId));
    for (const formId of touchedForms) {
      abandoned.current.push(formId);
    }
    formFields.current = [];

    flush.current(false);
  }, [pathname, searchParams]);

  return null;
}
