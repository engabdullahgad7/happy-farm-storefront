/**
 * جامعات البيانات — كل حاجة ممكنة من المتصفح.
 *
 * مبدأ التقسيم: اللي بيتجمّع بصمت (بصمة، أداء، حركة) منفصل عن اللي
 * محتاج إذن (موقع جغرافي). اللي محتاج إذن بيتنادى من واجهة المستخدم
 * بس، ومش بيتطلب تلقائي.
 */

/* ─────────────────────────────── بصمة الجهاز ─────────────────────────────── */

/**
 * بصمة canvas: رسم نص وأشكال، وقراءة البكسلات.
 *
 * ليه بتفرّق: كل كرت شاشة ونظام تشغيل بيرسموا الحروف والظلال
 * بفروق صغيرة في تنعيم الحروف. الناتج مش بصمة فريدة ١٠٠٪، بس
 * بيميّز المجموعة دي من الأجهزة عن غيرها بشكل قوي.
 */
function canvasFingerprint(): string | null {
  try {
    const canvas = document.createElement("canvas");
    canvas.width = 240;
    canvas.height = 60;
    const ctx = canvas.getContext("2d");
    if (!ctx) return null;
    ctx.textBaseline = "top";
    ctx.font = "16px 'Arial'";
    ctx.fillStyle = "#f60";
    ctx.fillRect(0, 0, 240, 60);
    ctx.fillStyle = "#069";
    // نص عربي وإنجليزي مع إيموچي — كل واحد ليه مسار رسم مختلف.
    ctx.fillText("المزرعة السعيدة 🐄 HappyFarm 123", 4, 8);
    ctx.fillStyle = "rgba(102,204,0,0.7)";
    ctx.fillText("المزرعة السعيدة 🐄 HappyFarm 123", 6, 26);
    return simpleHash(canvas.toDataURL());
  } catch {
    return null;
  }
}

function simpleHash(input: string): string {
  let h1 = 0xdeadbeef;
  let h2 = 0x41c6ce57;
  for (let i = 0; i < input.length; i++) {
    const ch = input.charCodeAt(i);
    h1 = Math.imul(h1 ^ ch, 2654435761);
    h2 = Math.imul(h2 ^ ch, 1597334677);
  }
  h1 = Math.imul(h1 ^ (h1 >>> 16), 2246822507);
  h2 = Math.imul(h2 ^ (h2 >>> 13), 3266489909);
  return (((h2 & 0x1fffff) * 4294967296 + h1) >>> 0).toString(36);
}

interface WebGLStats {
  vendor: string | null;
  renderer: string | null;
  arch: string | null;
}

function webglStats(): WebGLStats {
  try {
    const canvas = document.createElement("canvas");
    const gl =
      (canvas.getContext("webgl") as WebGLRenderingContext | null) ??
      (canvas.getContext("experimental-webgl") as WebGLRenderingContext | null);
    if (!gl) return { vendor: null, renderer: null, arch: null };
    const debug = gl.getExtension("WEBGL_debug_renderer_info");
    if (!debug) {
      return {
        vendor: gl.getParameter(gl.VENDOR) as string,
        renderer: gl.getParameter(gl.RENDERER) as string,
        arch: null,
      };
    }
    return {
      vendor: gl.getParameter(debug.UNMASKED_VENDOR_WEBGL) as string,
      renderer: gl.getParameter(debug.UNMASKED_RENDERER_WEBGL) as string,
      arch: null,
    };
  } catch {
    return { vendor: null, renderer: null, arch: null };
  }
}

/**
 * بصمة audio: مذبذب على OfflineAudioContext وقراءة ناتج التجميع.
 * فروق دقة الفاصلة العائمة بتختلف بين معالجات الصوت (شرائح مختلفة،
 * نسخ drivers مختلفة) — ده اللي بيخليها مميّزة.
 */
async function audioFingerprint(): Promise<string | null> {
  try {
    const AudioCtx =
      window.OfflineAudioContext ||
      (window as unknown as { webkitOfflineAudioContext?: typeof OfflineAudioContext })
        .webkitOfflineAudioContext;
    if (!AudioCtx) return null;
    const ctx = new AudioCtx(1, 44100, 44100);
    const osc = ctx.createOscillator();
    osc.type = "triangle";
    osc.frequency.setValueAtTime(10000, 0);
    const compressor = ctx.createDynamicsCompressor();
    compressor.threshold.setValueAtTime(-50, 0);
    compressor.knee.setValueAtTime(40, 0);
    compressor.ratio.setValueAtTime(12, 0);
    compressor.attack.setValueAtTime(0, 0);
    compressor.release.setValueAtTime(0.25, 0);
    osc.connect(compressor);
    compressor.connect(ctx.destination);
    osc.start(0);
    const buffer = await ctx.startRendering();
    const data = buffer.getChannelData(0);
    let sum = 0;
    for (let i = 4500; i < 5000; i++) sum += Math.abs(data[i]);
    return simpleHash(sum.toString());
  } catch {
    return null;
  }
}

/** خطوط مثبّتة على النظام — بترتيب مختلف بين ويندوز وماك ولينكس. */
function detectedFonts(): string[] {
  const candidates = [
    "Arial", "Arial Black", "Calibri", "Cambria", "Candara", "Comic Sans MS",
    "Consolas", "Courier New", "Georgia", "Helvetica", "Impact",
    "Lucida Console", "Lucida Sans Unicode", "Microsoft Sans Serif",
    "Palatino Linotype", "Segoe UI", "Tahoma", "Times New Roman",
    "Trebuchet MS", "Verdana", "Wingdings",
    "Andale Mono", "Menlo", "Monaco", "Optima", "Futura",
    "Noto Naskh Arabic", "Traditional Arabic", "Simplified Arabic",
    "Droid Arabic Kufi", "Cairo", "Tajawal",
  ];
  const out: string[] = [];
  const canvas = document.createElement("canvas");
  const ctx = canvas.getContext("2d");
  if (!ctx) return out;
  const baseline = "monospace";
  const measure = (font: string) => {
    ctx.font = `72px ${font}, ${baseline}`;
    return ctx.measureText("mmmMMMiiiW@#المزرعة").width;
  };
  const baseWidth = measure(baseline);
  for (const font of candidates) {
    if (Math.abs(measure(`"${font}"`) - baseWidth) > 0.5) out.push(font);
  }
  return out;
}

function detectAdBlocker(): Promise<boolean> {
  // فحص سلبي: عنصر باسم صنف إعلاني معروف. لو اتخفى، فيه مانع.
  return new Promise((resolve) => {
    const el = document.createElement("div");
    el.className = "adsbox ad-banner pub_300x250 text-ad";
    el.style.cssText =
      "position:absolute;left:-9999px;top:-9999px;width:1px;height:1px;";
    document.body.appendChild(el);
    window.setTimeout(() => {
      const blocked = el.offsetHeight === 0 || el.offsetParent === null;
      el.remove();
      resolve(blocked);
    }, 120);
  });
}

async function storageQuotaMb(): Promise<number | null> {
  try {
    if (!navigator.storage?.estimate) return null;
    const est = await navigator.storage.estimate();
    return est.quota ? Math.round((est.quota / 1024 / 1024) * 100) / 100 : null;
  } catch {
    return null;
  }
}

export interface CollectedFingerprint {
  canvasHash: string | null;
  webglVendor: string | null;
  webglRenderer: string | null;
  audioHash: string | null;
  fonts: string[];
  plugins: string[];
  hardwareConcurrency: number | null;
  deviceMemoryGb: number | null;
  maxTouchPoints: number | null;
  colorDepth: number | null;
  pixelRatio: number | null;
  doNotTrack: string | null;
  adBlocker: boolean | null;
  cookiesEnabled: boolean | null;
  storageQuotaMb: number | null;
  connectionType: string | null;
  connectionDownlink: number | null;
  connectionRtt: number | null;
  gpuArch: string | null;
  userAgentFull: string;
  languages: string[];
}

export async function collectFingerprint(): Promise<CollectedFingerprint> {
  const nav = navigator as Navigator & {
    deviceMemory?: number;
    connection?: {
      effectiveType?: string;
      downlink?: number;
      rtt?: number;
    };
  };
  const gl = webglStats();
  return {
    canvasHash: canvasFingerprint(),
    webglVendor: gl.vendor,
    webglRenderer: gl.renderer,
    audioHash: await audioFingerprint(),
    fonts: detectedFonts(),
    plugins: Array.from(navigator.plugins ?? []).map((p) => p.name),
    hardwareConcurrency: navigator.hardwareConcurrency ?? null,
    deviceMemoryGb: nav.deviceMemory ?? null,
    maxTouchPoints: navigator.maxTouchPoints ?? null,
    colorDepth: window.screen.colorDepth ?? null,
    pixelRatio: window.devicePixelRatio ?? null,
    doNotTrack: navigator.doNotTrack ?? null,
    adBlocker: await detectAdBlocker(),
    cookiesEnabled: navigator.cookieEnabled ?? null,
    storageQuotaMb: await storageQuotaMb(),
    connectionType: nav.connection?.effectiveType ?? null,
    connectionDownlink: nav.connection?.downlink ?? null,
    connectionRtt: nav.connection?.rtt ?? null,
    gpuArch: null,
    userAgentFull: navigator.userAgent,
    languages: Array.from(navigator.languages ?? [navigator.language]),
  };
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
