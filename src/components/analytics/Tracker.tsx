"use client";

import { useEffect, useRef } from "react";
import { usePathname, useSearchParams } from "next/navigation";
import {
  collectPerformance,
  collectVisitor,
  type CollectedPerformance,
  type CollectedVisitor,
} from "./collectors";
import { CONSENT_SERVER_EVENT, getConsent } from "./consent";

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

/**
 * حدث المتصفح اللي البانر بيطلقه بعد قرار الموافقة.
 *
 * ليه: `Tracker` بيقفل مستمعيه لما الموافقة تظهر بعد التركيب، بيقفل
 * البوابة — يعني الزائر اللي وافق وهو في الصفحة كان لازم يعمل reload
 * عشان التتبّع يبدأ. الـreload ده كان بيقطعه من مكانه في الصفحة. الحدث
 * ده بيرجّع المستمعين في نفس الصفحة من غير أي إعادة تحميل.
 */
export const CONSENT_EVENT = "hf:consent";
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
    { formId: string; fieldName: string; valueLen: number; edits?: number; path?: string }[]
  >([]);
  const abandoned = useRef<string[]>([]);
  const sessionKey = useRef<string | null>(null);
  const sessionSent = useRef(false);
  const serverConsentActive = useRef(false);
  const pageEnteredAt = useRef<number>(Date.now());
  const maxScroll = useRef<number>(0);
  const scrollSent = useRef<Set<number>>(new Set());
  const lastClick = useRef<{ label: string; at: number }>({ label: "", at: 0 });
  const currentPath = useRef<string>("");

  /* ── طوابير الجمع الموسّع ── */
  /** إيقاع الكتابة: فجوات + عدد مسحات. مفيش حروف ولا قيم. */
  const rhythm = useRef<{ gapMs: number | null; backspaces: number }[]>([]);
  const fieldBackspaces = useRef(0);
  const mousePoints = useRef<{ x: number; y: number; t: number }[]>([]);
  const interactions = useRef<
    { kind: string; target?: string | null; detail?: unknown; path?: string | null }[]
  >([]);
  const visibility = useRef<
    { path: string; selector: string; visibleMs: number; visiblePct: number }[]
  >([]);
  const visitor = useRef<CollectedVisitor | null>(null);
  const perfSnapshot = useRef<CollectedPerformance | null>(null);
  const lastKeyAt = useRef<number>(0);
  const lcp = useRef<number | null>(null);
  const cls = useRef<number>(0);
  const inp = useRef<number | null>(null);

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

    /* ── بوابة الموافقة ──
     * قرار البند ٢٣: مفيش أي طلب بيخرج قبل موافقة صريحة. الحاجز ده
     * جوه `flush` نفسها — مش في نداء التركيب — عشان أي مسار مستقبلي
     * (تايمر، sendBeacon عند الخروج، طابور اتملى) يعدّي من هنا.
     */
    const consentNow = getConsent();
    if (!consentNow?.granted || !serverConsentActive.current) {
      // بنفضّي الطوابير بدل ما نكدّس بيانات في الذاكرة من غير إذن.
      queue.current.length = 0;
      searches.current.length = 0;
      formFields.current.length = 0;
      abandoned.current.length = 0;
      rhythm.current.length = 0;
      mousePoints.current.length = 0;
      interactions.current.length = 0;
      visibility.current.length = 0;
      return;
    }

    const payload = {
      sessionKey: (sessionKey.current = sessionKey.current ?? newSessionKey()),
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
      visitor: visitor.current ?? undefined,
      consent: consentNow ? { granted: consentNow.granted, at: consentNow.at, policyVersion: consentNow.policyVersion } : undefined,
      performance: perfSnapshot.current
        ? { ...perfSnapshot.current, path: currentPath.current, inpMs: inp.current, lcpMs: lcp.current, cls: cls.current }
        : undefined,
      typingRhythm: rhythm.current.splice(0, rhythm.current.length),
      mouseChunks:
        mousePoints.current.length > 0
          ? [{ path: currentPath.current, points: mousePoints.current.splice(0, mousePoints.current.length) }]
          : undefined,
      interactions: interactions.current.splice(0, interactions.current.length),
      visibility: visibility.current.splice(0, visibility.current.length),
    };

    // البصمة بتتبعت مرة واحدة في عمر الجلسة.
    if (visitor.current) visitor.current = null;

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
    const flushOnUnmount = flush.current;
    const trackingAllowed = () => getConsent()?.granted === true && serverConsentActive.current;

    const push = (event: QueuedEvent) => {
      if (!trackingAllowed()) return;
      if (!sessionKey.current) sessionKey.current = getSessionKey();
      queue.current.push(event);
      if (queue.current.length >= MAX_QUEUE) flush.current(false);
    };

    /* ── ضغطات ── */
    const onClick = (nativeEvent: MouseEvent) => {
      if (!trackingAllowed()) return;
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
      if (!trackingAllowed() || rafPending) return;
      rafPending = true;
      requestAnimationFrame(() => {
        rafPending = false;
        if (!trackingAllowed()) return;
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
      if (!trackingAllowed()) return;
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
        // قرار البند ٠٦: القيمة نفسها مبتخرجش من المتصفح. بنبعت
        // الطول وعدد التعديلات بس — يكفي لمعرفة إن الحقل مُلخبط.
        valueLen: el.value.length,
        edits: 1,
        path: currentPath.current,
      });
      if (formFields.current.length >= MAX_QUEUE) flush.current(false);
    };

    const onFormSubmit = (nativeEvent: Event) => {
      if (!trackingAllowed()) return;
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
      if (!trackingAllowed()) return;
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
      if (!trackingAllowed()) return;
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

    /* ── إيقاع الكتابة، مش الحروف ── */
    // قرار البند ٠٧: سجل الحروف اتشال. اللي بيتسجّل بقى:
    //   ▸ اسم الحقل (مش قيمته)
    //   ▸ الفجوة بالمللي بين الضغطة واللي قبلها (إيقاع بشري مقابل سكربت)
    //   ▸ عدد المسحات في الحقل
    // ومفيش key_char ولا key_code ولا value_after — ولا حرف واحد بيخرج
    // من المتصفح.
    const onKeyDown = (nativeEvent: KeyboardEvent) => {
      if (!trackingAllowed()) return;
      const el = nativeEvent.target as HTMLInputElement | null;
      const isField =
        el && (el.tagName === "INPUT" || el.tagName === "TEXTAREA" || el.isContentEditable);
      if (!isField) return;
      const now = Date.now();
      if (nativeEvent.key === "Backspace") fieldBackspaces.current += 1;

      const gap = lastKeyAt.current ? now - lastKeyAt.current : null;
      lastKeyAt.current = now;
      // الفجوة بتتحسب ساعتها — مفيش أي محتوى مكتوب.
      rhythm.current.push({ gapMs: gap, backspaces: fieldBackspaces.current });

      // سقف محلي: لو الطابور كبر، بنبعت بدل ما نستنى.
      if (rhythm.current.length >= 120) flush.current(false);
      if (nativeEvent.key === "Enter") flush.current(false);
    };

    /* ── حركة الماوس ── */
    // نقطة كل ٦٠ مللي تقريبًا. كل حركة بكسل = بيانات ضخمة بدون
    // معلومة إضافية عن المسار.
    let lastMouseAt = 0;
    const onMouseMove = (nativeEvent: MouseEvent) => {
      if (!trackingAllowed()) return;
      const now = Date.now();
      if (now - lastMouseAt < 60) return;
      lastMouseAt = now;
      mousePoints.current.push({
        x: Math.round(nativeEvent.clientX),
        y: Math.round(nativeEvent.clientY),
        t: now,
      });
      if (mousePoints.current.length >= 400) flush.current(false);
    };

    /* ── نسخ ولصق وتحديد ── */
    // قرار البند ٠٩: النص المنسوخ نفسه مبيتسجّلش — الطول بس.
    const onCopy = () => {
      if (!trackingAllowed()) return;
      const sel = window.getSelection()?.toString() ?? "";
      interactions.current.push({
        kind: "copy",
        path: currentPath.current,
        detail: { length: sel.length },
      });
    };
    const onPaste = (nativeEvent: Event) => {
      if (!trackingAllowed()) return;
      const text = (nativeEvent as ClipboardEvent).clipboardData?.getData("text") ?? "";
      // المحتوى الملصوق مبيتسجّلش — الطول فقط.
      interactions.current.push({
        kind: "paste",
        path: currentPath.current,
        target: (nativeEvent.target as HTMLElement)?.tagName,
        detail: { length: text.length },
      });
    };
    const onCut = () => {
      if (!trackingAllowed()) return;
      interactions.current.push({ kind: "cut", path: currentPath.current });
    };
    const onSelect = () => {
      if (!trackingAllowed()) return;
      const sel = window.getSelection()?.toString() ?? "";
      if (sel.length < 3) return;
      interactions.current.push({
        kind: "select",
        path: currentPath.current,
        detail: { length: sel.length },
      });
    };

    /* ── تركيز الحقول ── */
    const onFocus = (nativeEvent: FocusEvent) => {
      if (!trackingAllowed()) return;
      const el = nativeEvent.target as HTMLInputElement | null;
      if (!el?.name) return;
      interactions.current.push({
        kind: "focus",
        path: currentPath.current,
        target: el.name,
      });
    };
    const onBlur = (nativeEvent: FocusEvent) => {
      if (!trackingAllowed()) return;
      const el = nativeEvent.target as HTMLInputElement | null;
      if (!el?.name) return;
      interactions.current.push({
        kind: "blur",
        path: currentPath.current,
        target: el.name,
        detail: { filled: el.value.length > 0, length: el.value.length },
      });
    };

    /* ── تغيير المقاس والاتجاه ── */
    const onResize = () => {
      if (!trackingAllowed()) return;
      interactions.current.push({
        kind: "resize",
        path: currentPath.current,
        detail: { w: window.innerWidth, h: window.innerHeight },
      });
    };
    const onOrientation = () => {
      if (!trackingAllowed()) return;
      interactions.current.push({
        kind: "orientation",
        path: currentPath.current,
        detail: { angle: (screen.orientation as ScreenOrientation | undefined)?.angle ?? null },
      });
    };

    /* ── الخمول والعودة ── */
    let idleTimer: number | undefined;
    const resetIdle = () => {
      window.clearTimeout(idleTimer);
      if (!trackingAllowed()) return;
      idleTimer = window.setTimeout(() => {
        if (!trackingAllowed()) return;
        interactions.current.push({
          kind: "idle",
          path: currentPath.current,
          detail: { afterMs: 30_000 },
        });
        flush.current(false);
      }, 30_000);
    };

    /* ── اللي اتشاف في الشاشة ── */
    // العناصر المهمة بس — مش كل عنصر في الصفحة. اختيار محدود عشان
    // الجدول يفضل مفيد مش مجرد أرشيف.
    let visibilityObserver: IntersectionObserver | null = null;
    const seen = new Map<string, { start: number; pct: number }>();
    try {
      visibilityObserver = new IntersectionObserver(
        (entries) => {
          if (!trackingAllowed()) return;
          for (const entry of entries) {
            const el = entry.target as HTMLElement;
            const selector =
              el.getAttribute("data-track") ||
              (el.id ? `#${el.id}` : null) ||
              el.tagName.toLowerCase();
            const existing = seen.get(selector);

            if (entry.isIntersecting) {
              seen.set(selector, {
                start: Date.now(),
                pct: Math.max(existing?.pct ?? 0, Math.round(entry.intersectionRatio * 100)),
              });
            } else if (existing) {
              visibility.current.push({
                path: currentPath.current,
                selector,
                visibleMs: Date.now() - existing.start,
                visiblePct: existing.pct,
              });
              seen.delete(selector);
            }
          }
        },
        { threshold: [0, 0.25, 0.5, 0.75, 1] }
      );
      const targets = document.querySelectorAll("h1,h2,section,[data-track]");
      targets.forEach((t) => {
        if (targets.length <= 60) visibilityObserver?.observe(t);
      });
    } catch {
      // IntersectionObserver مش متاح — بنكمل من غيره.
    }

    /* ── مؤشرات الويب الحيوية ── */
    let lcpObserver: PerformanceObserver | null = null;
    let clsObserver: PerformanceObserver | null = null;
    let inpObserver: PerformanceObserver | null = null;
    try {
      lcpObserver = new PerformanceObserver((list) => {
        if (!trackingAllowed()) return;
        const entries = list.getEntries();
        const last = entries[entries.length - 1];
        if (last) lcp.current = Math.round(last.startTime);
      });
      lcpObserver.observe({ type: "largest-contentful-paint", buffered: true });
    } catch { /* غير مدعوم */ }
    try {
      clsObserver = new PerformanceObserver((list) => {
        if (!trackingAllowed()) return;
        for (const entry of list.getEntries()) {
          const e = entry as PerformanceEntry & { value?: number; hadRecentInput?: boolean };
          if (!e.hadRecentInput) cls.current += e.value ?? 0;
        }
      });
      clsObserver.observe({ type: "layout-shift", buffered: true });
    } catch { /* غير مدعوم */ }
    try {
      inpObserver = new PerformanceObserver((list) => {
        if (!trackingAllowed()) return;
        for (const entry of list.getEntries()) {
          inp.current = Math.round(entry.duration);
        }
      });
      inpObserver.observe({ type: "event", buffered: true } as PerformanceObserverInit);
    } catch { /* غير مدعوم */ }

    /* ── معرّف الزائر + الأداء — مرة واحدة ──
     * البصمة الرقمية اتشالت (قرار البند ٠٢). البديل: كوكي أول-طرف
     * بمعرّف عشوائي، وبتتكتب بعد الموافقة بس. من غير موافقة مفيش
     * تتبّع خالص — لا ضغطة ولا صفحة ولا جلسة.
     */
    const consent = getConsent();
    if (!consent?.granted) {
      // Remove identifiers left by older versions that created them before consent.
      try { window.localStorage.removeItem(SESSION_STORAGE_KEY); } catch { /* storage may be blocked */ }
    }

    /* Wait for the signed server receipt before creating an identifier or collecting events. */
    function onConsentServerStatus(nativeEvent: Event) {
      const granted = (nativeEvent as CustomEvent<{ granted?: boolean }>).detail?.granted === true;
      if (!granted || getConsent()?.granted !== true) {
        serverConsentActive.current = false;
        sessionKey.current = null;
        sessionSent.current = false;
        visitor.current = null;
        queue.current.length = 0;
        searches.current.length = 0;
        formFields.current.length = 0;
        abandoned.current.length = 0;
        rhythm.current.length = 0;
        mousePoints.current.length = 0;
        interactions.current.length = 0;
        visibility.current.length = 0;
        try { window.localStorage.removeItem(SESSION_STORAGE_KEY); } catch { /* storage may be blocked */ }
        return;
      }
      serverConsentActive.current = true;
      sessionKey.current = getSessionKey();
      visitor.current = collectVisitor(getConsent());
      sessionSent.current = false;
      queue.current.push({ event: "page_view", path: currentPath.current });
      flush.current(false);
    }
    function onLocalConsentChange() {
      if (getConsent()?.granted === true) return;
      serverConsentActive.current = false;
      queue.current.length = 0;
      searches.current.length = 0;
      formFields.current.length = 0;
      abandoned.current.length = 0;
      rhythm.current.length = 0;
      mousePoints.current.length = 0;
      interactions.current.length = 0;
      visibility.current.length = 0;
    }
    window.addEventListener(CONSENT_SERVER_EVENT, onConsentServerStatus);
    window.addEventListener(CONSENT_EVENT, onLocalConsentChange);
    window.setTimeout(() => {
      if (trackingAllowed()) perfSnapshot.current = collectPerformance();
    }, 1500);

    window.addEventListener("keydown", onKeyDown, true);
    window.addEventListener("mousemove", onMouseMove, { passive: true });
    window.addEventListener("copy", onCopy);
    window.addEventListener("paste", onPaste);
    window.addEventListener("cut", onCut);
    window.addEventListener("select", onSelect, true);
    window.addEventListener("focusin", onFocus, true);
    window.addEventListener("focusout", onBlur, true);
    window.addEventListener("resize", onResize, { passive: true });
    window.addEventListener("orientationchange", onOrientation);
    window.addEventListener("touchstart", resetIdle, { passive: true });
    window.addEventListener("keydown", resetIdle, { passive: true });
    resetIdle();

    const timer = window.setInterval(() => flush.current(false), FLUSH_INTERVAL_MS);

    return () => {
      window.removeEventListener("click", onClick, true);
      window.removeEventListener("scroll", onScroll);
      window.removeEventListener("input", onInput, true);
      window.removeEventListener("submit", onFormSubmit, true);
      window.removeEventListener("hf:search", onSearch as EventListener);
      window.removeEventListener("error", onError);
      document.removeEventListener("visibilitychange", onVisibility);
      window.removeEventListener("keydown", onKeyDown, true);
      window.removeEventListener("mousemove", onMouseMove);
      window.removeEventListener("copy", onCopy);
      window.removeEventListener("paste", onPaste);
      window.removeEventListener("cut", onCut);
      window.removeEventListener("select", onSelect, true);
      window.removeEventListener("focusin", onFocus, true);
      window.removeEventListener("focusout", onBlur, true);
      window.removeEventListener("resize", onResize);
      window.removeEventListener("orientationchange", onOrientation);
      window.removeEventListener("touchstart", resetIdle);
      window.removeEventListener("keydown", resetIdle);
      window.clearTimeout(idleTimer);
      visibilityObserver?.disconnect();
      lcpObserver?.disconnect();
      clsObserver?.disconnect();
      inpObserver?.disconnect();
      window.clearInterval(timer);
      flushOnUnmount(true);
      window.removeEventListener(CONSENT_SERVER_EVENT, onConsentServerStatus);
      window.removeEventListener(CONSENT_EVENT, onLocalConsentChange);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  /* ------------------------------------------------------ تغيير الصفحة --- */

  useEffect(() => {
    const path = pathname + (searchParams.toString() ? `?${searchParams.toString()}` : "");
    const previous = currentPath.current;
    const allowed = getConsent()?.granted === true && serverConsentActive.current;

    if (allowed && previous) {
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

    if (allowed) {
      queue.current.push({ event: "page_view", path });
      const touchedForms = new Set(formFields.current.map((f) => f.formId));
      for (const formId of touchedForms) abandoned.current.push(formId);
    } else {
      queue.current.length = 0;
      searches.current.length = 0;
      formFields.current.length = 0;
      abandoned.current.length = 0;
    }
    formFields.current = [];
    flush.current(false);
  }, [pathname, searchParams]);

  return null;
}
