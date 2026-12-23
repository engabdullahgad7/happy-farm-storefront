"use client";

import Script from "next/script";
import { useEffect, useState } from "react";
import { CONSENT_SERVER_EVENT } from "@/components/analytics/consent";

const PIXEL_ID = process.env.NEXT_PUBLIC_META_PIXEL_ID;

/** Meta Pixel is mounted only after the signed server consent receipt is valid. */
export function MetaPixel() {
  const [allowed, setAllowed] = useState(false);

  useEffect(() => {
    if (!PIXEL_ID) return;
    let active = true;
    const check = (event?: Event) => {
      const consentEvent = event as CustomEvent<{ granted?: boolean }> | undefined;
      if (consentEvent?.detail?.granted === false) {
        // Revoke locally immediately; do not race a GET against the server-side cookie deletion.
        setAllowed(false);
        return;
      }
      void fetch("/api/privacy/consent", { cache: "no-store", credentials: "same-origin" })
        .then((response) => response.ok ? response.json() as Promise<{ granted?: boolean }> : { granted: false })
        .then((data) => { if (active) setAllowed(data.granted === true); })
        .catch(() => { if (active) setAllowed(false); });
    };
    check();
    window.addEventListener(CONSENT_SERVER_EVENT, check);
    return () => {
      active = false;
      window.removeEventListener(CONSENT_SERVER_EVENT, check);
    };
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
        fbq('consent', 'grant');
        fbq('init', '${PIXEL_ID}');
        fbq('track', 'PageView');
      `}
    </Script>
  );
}
