"use client";

import Script from "next/script";
import { useEffect, useState } from "react";
import { getConsent } from "@/components/analytics/consent";

const PIXEL_ID = process.env.NEXT_PUBLIC_META_PIXEL_ID;

/**
 * Meta Pixel — بيحمّل بعد الموافقة بس (قرار البند ٢٣).
 *
 * قبل الموافقة: مفيش سكربت بيتحمّل، ولا طلب لـ facebook.net، ولا كوكي
 * من طرف تالت. البيكسل نفسه تتبّع، فبيخضع لنفس البوابة.
 *
 * بعد الموافقة: بيتحمّل مرة واحدة وبيبعت PageView.
 */
export function MetaPixel() {
  const [allowed, setAllowed] = useState(false);

  useEffect(() => {
    if (!PIXEL_ID) return;
    const check = () => setAllowed(getConsent()?.granted === true);
    check();
    // البانر بيعمل reload بعد القرار، وده غطاء إضافي لو اتغيّر الترتيب.
    const timer = window.setInterval(check, 1500);
    return () => window.clearInterval(timer);
  }, []);

  if (!PIXEL_ID || !allowed) return null;

  return (
    <Script id="happy-farm-meta-pixel" strategy="afterInteractive">
      {`
        !function(f,b,e,v,n,t,s)
        {if(f.fbq)return;n=f.fbq=function(){n.callMethod?
        n.callMethod.apply(n,arguments):n.queue.push(arguments)};
        if(!f._fbq)f._fbq=n;n.push=n;n.loaded=!0;n.version='2.0';
        n.queue=[];t=b.createElement(e);t.async=!0;
        t.src=v;s=b.getElementsByTagName(e)[0];
        s.parentNode.insertBefore(t,s)}(window, document,'script',
        'https://connect.facebook.net/en_US/fbevents.js');
        fbq('init', '${PIXEL_ID}');
        fbq('track', 'PageView');
      `}
    </Script>
  );
}
