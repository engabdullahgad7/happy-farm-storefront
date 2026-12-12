import { NextRequest, NextResponse } from "next/server";
import { recordVisitorEvent, type VisitorEventKind } from "@/server/activityLog";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const NO_STORE = { "Cache-Control": "no-store" };

/**
 * تسجيل حدث زيارة.
 *
 * إيه اللي بيتسجّل:
 *   الحدث (صفحة اتفتحت، منتج اتشاف، حاجة اتضافت للسلة، الشيك أوت بدأ)،
 *   المسار، الصفحة اللي جه منها، نوع الجهاز (موبايل/كمبيوتر)، ووقت.
 *
 * إيه اللي مش بيتسجّل، وده مقصود:
 *   مفيش IP، مفيش كوكيز، مفيش معرّف بيفضل بعد ما التاب يتقفل. الحقل
 *   `session_hash` لو اتبعت بيكون تجزئة مجهولة بتتولّد في المتصفح
 *   وبتنتهي مع الجلسة — بتخلّي التسلسل مفهوم (زيارة واحدة = مسار
 *   واحد) من غير ما تعرف الزائر ده مين.
 *
 * القرار ده مش تقني بحت: العميل اللي بيسلّم طلب بياناته مسجّلة بالكامل
 * لأنه طرف في تعاقد. الزائر اللي بيتصفّح مفيش تعاقد، فتسجيل هويته من
 * غير علمه مسؤولية على صاحب الموقع.
 */

const ALLOWED: VisitorEventKind[] = [
  "page_view",
  "product_view",
  "add_to_cart",
  "checkout_start",
  "search",
];

interface Body {
  event?: string;
  path?: string;
  referrer?: string;
  device?: string;
  sessionHash?: string;
}

function deviceFromUserAgent(ua: string): string {
  if (/ipad|tablet|playbook|silk/i.test(ua)) return "tablet";
  if (/mobile|iphone|android|blackberry|iemobile/i.test(ua)) return "mobile";
  if (!ua) return "unknown";
  return "desktop";
}

/** Longest path we store. A bot probing random URLs must not fill the table. */
const MAX_PATH = 300;

export async function POST(request: NextRequest) {
  let body: Body;
  try {
    body = (await request.json()) as Body;
  } catch {
    return NextResponse.json({ error: "invalid_body" }, { status: 400, headers: NO_STORE });
  }

  const event = body.event as VisitorEventKind | undefined;
  if (!event || !ALLOWED.includes(event)) {
    return NextResponse.json({ error: "unknown_event" }, { status: 400, headers: NO_STORE });
  }

  // المسار بيتبني من الـheader لوحده لو العميل مبعتش — الـheader جاي من
  // Vercel مش من المتصفح، فمينفعش يتزوّر.
  const rawPath = (body.path || request.headers.get("referer") || "/").slice(0, MAX_PATH);
  let path = "/";
  try {
    path = new URL(rawPath, "https://placeholder.local").pathname.slice(0, MAX_PATH);
  } catch {
    path = "/";
  }

  try {
    await recordVisitorEvent({
      event,
      path,
      referrer: body.referrer?.slice(0, MAX_PATH) ?? null,
      device: body.device?.slice(0, 20) || deviceFromUserAgent(request.headers.get("user-agent") ?? ""),
      sessionHash: body.sessionHash?.slice(0, 64) ?? null,
    });
  } catch (error) {
    // التتبع مساعد مش أساسي. لو الجدول وقع، الزيارة لازم تكمل عادي —
    // نفس المبدأ اللي اتطبّق على واتساب: الإشعار الفاشل مش بيوقع الطلب.
    console.error("[analytics] failed to record", (error as Error).message);
    return NextResponse.json({ ok: false }, { status: 200, headers: NO_STORE });
  }

  return NextResponse.json({ ok: true }, { status: 200, headers: NO_STORE });
}
