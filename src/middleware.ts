import { NextRequest, NextResponse } from "next/server";

/**
 * Pre-launch staging gate.
 *
 * The store can be shared with a client before the public launch without letting
 * strangers browse it: when PREVIEW_PASSCODE is set (see .env.local) every request
 * that arrives from a public preview host must carry the staging passcode.
 *
 * Two ways in:
 *   1. One-tap link  ->  https://<preview-host>/?access=<PREVIEW_PASSCODE>
 *   2. The passcode screen that is served otherwise.
 *
 * Local development hosts (127.0.0.1, localhost) are never gated.
 */

const COOKIE_NAME = "hf_preview_access";
const COOKIE_MAX_AGE = 60 * 60 * 24 * 14; // 14 days

const LOCAL_HOST = /^(127\.0\.0\.1|0\.0\.0\.0|localhost|\[::1\])(:\d+)?$/i;

function isGatedHost(host: string): boolean {
  if (!host) return false;
  return !LOCAL_HOST.test(host);
}

function passcodePage(showError: boolean): string {
  return `<!DOCTYPE html>
<html lang="ar" dir="rtl">
<head>
<meta charset="utf-8" />
<meta name="viewport" content="width=device-width, initial-scale=1" />
<meta name="robots" content="noindex, nofollow" />
<title>معاينة خاصة · المزرعة السعيدة</title>
<style>
  *{box-sizing:border-box}
  body{margin:0;min-height:100svh;display:grid;place-items:center;padding:24px;
    background:radial-gradient(120% 90% at 50% 0%,#241a12 0%,#14100c 55%,#0d0a08 100%);
    font-family:"IBM Plex Sans Arabic",system-ui,-apple-system,"Segoe UI",Tahoma,sans-serif;color:#F7F1E7}
  .card{width:100%;max-width:420px;padding:34px 26px 30px;border-radius:22px;text-align:center;
    background:linear-gradient(180deg,rgba(255,255,255,.065),rgba(255,255,255,.025));
    border:1px solid rgba(228,194,118,.22);box-shadow:0 30px 80px -30px rgba(0,0,0,.9)}
  .mark{font-size:12px;letter-spacing:.32em;color:#E4C276;font-weight:700}
  h1{margin:14px 0 8px;font-family:"Amiri",Georgia,serif;font-size:27px;line-height:1.35;font-weight:700}
  p{margin:0 0 22px;font-size:13.5px;line-height:1.9;color:#C9BCA9}
  label{display:block;text-align:right;font-size:12px;font-weight:600;color:#E4C276;margin-bottom:8px}
  input{width:100%;padding:14px 16px;border-radius:12px;border:1px solid rgba(228,194,118,.3);
    background:rgba(0,0,0,.35);color:#F7F1E7;font-size:16px;letter-spacing:.06em;text-align:center;outline:none}
  input:focus{border-color:#E4C276;box-shadow:0 0 0 3px rgba(228,194,118,.16)}
  button{margin-top:16px;width:100%;padding:15px 18px;border:0;border-radius:12px;cursor:pointer;
    background:linear-gradient(180deg,#EFD79E,#D8B66C);color:#14100C;font-size:15px;font-weight:800;font-family:inherit}
  .err{margin:0 0 16px;padding:10px 12px;border-radius:10px;font-size:12.5px;
    background:rgba(214,84,74,.14);border:1px solid rgba(214,84,74,.4);color:#F0B4AE}
  .foot{margin-top:22px;font-size:11px;color:#8B7F72;letter-spacing:.02em}
</style>
</head>
<body>
  <div class="card">
    <div class="mark">HAPPY FARM · PRE-LAUNCH</div>
    <h1>معاينة خاصة قبل الإطلاق</h1>
    <p>هذه نسخة ما قبل النشر من متجر <strong>المزرعة السعيدة</strong>.<br />أدخل رمز الدخول الذي أرسله لك فريق المزرعة لمتابعة التجربة.</p>
    ${showError ? '<p class="err">رمز الدخول غير صحيح، حاول مرة أخرى.</p>' : ""}
    <form method="GET" action="/">
      <label for="access">رمز الدخول</label>
      <input id="access" name="access" type="text" inputmode="text" autocomplete="off" spellcheck="false" placeholder="HF-XXXXXX" required />
      <button type="submit">دخول إلى المتجر</button>
    </form>
    <div class="foot">المزرعة السعيدة · جودة تثق فيها وطعم يشرّفك</div>
  </div>
</body>
</html>`;
}

// The farm's dashboard lives behind its own phone number instead of /admin.
const DASHBOARD_PATH = "/farm-office-7c92a6d4e8b3";
const LEGACY_DASHBOARD_PATH = "/01098558809";
const DASHBOARD_INTERNAL_PATH = "/admin";

export function middleware(req: NextRequest) {
  const { pathname } = req.nextUrl;

  // 1) Dashboard entry is rewritten to the internal dashboard
  //    without changing the URL the farm sees in the address bar.
  if (pathname === DASHBOARD_PATH || pathname === `${DASHBOARD_PATH}/`) {
    const url = req.nextUrl.clone();
    url.pathname = DASHBOARD_INTERNAL_PATH;
    return NextResponse.rewrite(url);
  }

  // 2) Retire both previously exposed dashboard paths.
  if (pathname === LEGACY_DASHBOARD_PATH || pathname.startsWith(`${LEGACY_DASHBOARD_PATH}/`) || pathname === DASHBOARD_INTERNAL_PATH || pathname.startsWith(`${DASHBOARD_INTERNAL_PATH}/`)) {
    const url = req.nextUrl.clone();
    url.pathname = "/";
    url.search = "";
    return NextResponse.redirect(url);
  }

  const passcode = process.env.PREVIEW_PASSCODE;

  // No passcode configured, or a local host -> the store stays open.
  if (!passcode || !isGatedHost(req.headers.get("host") || "")) {
    return NextResponse.next();
  }

  const url = req.nextUrl;

  // One-tap shareable link: /?access=CODE
  const provided = url.searchParams.get("access");
  if (provided) {
    if (provided === passcode) {
      const clean = url.clone();
      clean.searchParams.delete("access");
      const res = NextResponse.redirect(clean);
      res.cookies.set(COOKIE_NAME, passcode, {
        httpOnly: true,
        sameSite: "lax",
        secure: true,
        path: "/",
        maxAge: COOKIE_MAX_AGE,
      });
      return res;
    }
    return new NextResponse(passcodePage(true), {
      status: 401,
      headers: { "content-type": "text/html; charset=utf-8", "x-robots-tag": "noindex, nofollow" },
    });
  }

  // Already unlocked in this browser?
  if (req.cookies.get(COOKIE_NAME)?.value === passcode) {
    const res = NextResponse.next();
    res.headers.set("x-robots-tag", "noindex, nofollow");
    return res;
  }

  return new NextResponse(passcodePage(false), {
    status: 401,
    headers: { "content-type": "text/html; charset=utf-8", "x-robots-tag": "noindex, nofollow" },
  });
}

export const config = {
  // Only HTML documents pass through the staging gate. Static assets (_next build
  // output, /images, icons, manifests) are served directly so a shared preview link
  // stays fast over a tunnel connection.
  matcher: [
    "/((?!_next|images|favicon.ico|icon.png|apple-icon.png|opengraph-image.jpg|robots.txt|sitemap.xml|manifest.webmanifest|.*\\..*).*)",
  ],
};
