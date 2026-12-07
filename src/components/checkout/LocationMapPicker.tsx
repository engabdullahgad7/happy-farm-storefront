"use client";

import { useEffect, useRef, useState } from "react";
import { Check, LocateFixed, MapPin } from "lucide-react";

export interface PickedLocation {
  lat: number;
  lng: number;
}

interface LocationMapPickerProps {
  value: PickedLocation | null;
  onChange: (value: PickedLocation) => void;
  isEn: boolean;
}

/**
 * Tap-to-confirm map. The customer drops the pin exactly where the order should
 * arrive (home, office, a family address) so they see what they are sending.
 * Leaflet is imported lazily on the client so the server bundle stays untouched.
 */
export function LocationMapPicker({ value, onChange, isEn }: LocationMapPickerProps) {
  const holderRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<unknown>(null);
  const markerRef = useRef<unknown>(null);
  const [ready, setReady] = useState(false);
  const [locating, setLocating] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const onChangeRef = useRef(onChange);
  onChangeRef.current = onChange;

  useEffect(() => {
    let cancelled = false;

    (async () => {
      const L = await import("leaflet");
      if (cancelled || !holderRef.current || mapRef.current) return;

      const start = value ?? { lat: 30.0444, lng: 31.2357 }; // Cairo
      const map = L.map(holderRef.current, {
        center: [start.lat, start.lng],
        zoom: value ? 16 : 11,
        scrollWheelZoom: false,
        attributionControl: true,
      });

      L.tileLayer("https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png", {
        maxZoom: 19,
        attribution: "© OpenStreetMap",
      }).addTo(map);

      // Self-contained gold pin (no external image assets to 404).
      const pin = L.divIcon({
        className: "hf-map-pin",
        html: `<svg width="34" height="46" viewBox="0 0 34 46" xmlns="http://www.w3.org/2000/svg">
          <path d="M17 45C17 45 33 26.5 33 17C33 8.2 25.8 1 17 1C8.2 1 1 8.2 1 17C1 26.5 17 45 17 45Z"
            fill="#B9902F" stroke="#FBE9C2" stroke-width="2"/>
          <circle cx="17" cy="17" r="6.5" fill="#FBF7EF"/>
        </svg>`,
        iconSize: [34, 46],
        iconAnchor: [17, 45],
      });

      const marker = L.marker([start.lat, start.lng], {
        draggable: true,
        keyboard: false,
        icon: pin,
      }).addTo(map);

      const commit = (lat: number, lng: number) => {
        onChangeRef.current({ lat, lng });
      };

      marker.on("dragend", () => {
        const p = marker.getLatLng();
        commit(p.lat, p.lng);
      });

      map.on("click", (e: L.LeafletMouseEvent) => {
        marker.setLatLng(e.latlng);
        commit(e.latlng.lat, e.latlng.lng);
      });

      mapRef.current = map;
      markerRef.current = marker;

      // Leaflet needs a nudge once the container has its final height.
      setTimeout(() => map.invalidateSize(), 250);
      setReady(true);
    })();

    return () => {
      cancelled = true;
      const map = mapRef.current as { remove?: () => void } | null;
      if (map?.remove) map.remove();
      mapRef.current = null;
      markerRef.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Keep the marker in sync when the value changes from the GPS button.
  useEffect(() => {
    const map = mapRef.current as
      | { setView: (c: [number, number], z: number) => void }
      | null;
    const marker = markerRef.current as
      | { setLatLng: (c: [number, number]) => void }
      | null;
    if (!value || !map || !marker) return;
    marker.setLatLng([value.lat, value.lng]);
    map.setView([value.lat, value.lng], 16);
  }, [value]);

  const handleLocate = () => {
    setError(null);
    if (typeof navigator === "undefined" || !navigator.geolocation) {
      setError(
        isEn
          ? "Your browser does not support location sharing."
          : "متصفحك لا يدعم مشاركة الموقع."
      );
      return;
    }
    setLocating(true);
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setLocating(false);
        onChange({ lat: pos.coords.latitude, lng: pos.coords.longitude });
      },
      (failure) => {
        setLocating(false);
        const denied = failure?.code === 1;
        setError(
          isEn
            ? denied
              ? "Location sharing is switched off. Turn on location (GPS) for your browser and allow access, then tap again — or move the pin on the map."
              : "We could not read your location. Make sure location (GPS) is on, then tap again — or move the pin on the map."
            : denied
              ? "خدمة الموقع (GPS) مقفولة للمتصفح. فعّلها من إعدادات الموبايل واسمح بالوصول للموقع، وبعدها اضغط تاني — أو حرّك الدبوس على الخريطة."
              : "تعذر قراءة موقعك. اتأكد إن خدمة الموقع (GPS) شغّالة، واضغط تاني — أو حرّك الدبوس على الخريطة."
        );
      },
      { enableHighAccuracy: true, timeout: 12000, maximumAge: 0 }
    );
  };

  return (
    <div className="sm:col-span-2">
      {/* Clear, unmissable notice: on the phone the map only works when location
          (GPS) is enabled, and a shared location is what makes sorting and
          delivery fast and accurate. */}
      <div
        role="note"
        className="mb-3 rounded-xl border border-accent/45 bg-accent/10 p-3.5"
      >
        <p className="flex items-start gap-2 text-[12.5px] font-bold leading-snug text-ink">
          <MapPin className="mt-0.5 h-4 w-4 shrink-0 text-accent" />
          <span>
            {isEn
              ? "Important: share your location to get the order right"
              : "مهم: شارك اللوكيشن عشان طلبك يوصل صح"}
          </span>
        </p>
        <ul className="mt-2 space-y-1.5 text-[11.5px] leading-relaxed text-ink-secondary">
          <li className="flex gap-1.5">
            <span className="mt-1.5 h-1 w-1 shrink-0 rounded-full bg-accent" />
            <span>
              {isEn
                ? "Turn on location (GPS) on your phone and allow the browser to use it — otherwise the map cannot show where you are."
                : "فعّل خدمة الموقع (GPS) في الموبايل واسمح للمتصفح يستخدمها — من غيرها الخريطة مش هتعرف مكانك."}
            </span>
          </li>
          <li className="flex gap-1.5">
            <span className="mt-1.5 h-1 w-1 shrink-0 rounded-full bg-accent" />
            <span>
              {isEn
                ? "Tap “Use my current location”, or drag the pin exactly onto the delivery door."
                : "اضغط «استخدم موقعي الحالي»، أو اسحب الدبوس على مكان التسليم بالظبط."}
            </span>
          </li>
          <li className="flex gap-1.5">
            <span className="mt-1.5 h-1 w-1 shrink-0 rounded-full bg-accent" />
            <span>
              {isEn
                ? "The location is sent with your order: it speeds up sorting, packing and delivery, and avoids a delayed or mis-routed order."
                : "اللوكيشن بيتبعت مع طلبك: بيسهّل الفرز والتجهيز والتوزيع، وبيمنع تأخير الطلب أو توصيله لمكان غلط."}
            </span>
          </li>
        </ul>
      </div>

      <div className="flex items-center justify-between gap-3">
        <span className="text-xs font-semibold text-ink-secondary">
          {isEn
            ? "Pin the delivery spot on the map (strongly recommended)"
            : "حدّد مكان التوصيل على الخريطة (موصى به بشدّة)"}
        </span>
        <button
          type="button"
          onClick={handleLocate}
          disabled={locating}
          className="inline-flex items-center gap-1.5 rounded-full border border-accent/45 bg-accent/10 px-3 py-1.5 text-[11px] font-bold text-accent transition-colors hover:bg-accent/15"
        >
          <LocateFixed className={`h-3.5 w-3.5 ${locating ? "animate-pulse" : ""}`} />
          <span>
            {locating
              ? isEn
                ? "Locating…"
                : "جارٍ التحديد..."
              : isEn
                ? "Use my current location"
                : "استخدم موقعي الحالي"}
          </span>
        </button>
      </div>

      <div className="relative isolate z-0 mt-2 overflow-hidden rounded-xl border border-border-hairline [transform:translateZ(0)]">
        <div ref={holderRef} className="h-[210px] w-full sm:h-[300px] [contain:paint]" />
        {!ready && (
          <div className="absolute inset-0 flex items-center justify-center bg-subtle text-xs text-ink-muted">
            {isEn ? "Loading the map…" : "جارٍ تحميل الخريطة..."}
          </div>
        )}
      </div>

      <div className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1.5">
        <p className="flex items-center gap-1.5 text-[11px] font-medium text-ink-secondary">
          {value ? (
            <>
              <Check className="h-3.5 w-3.5 text-emerald-600 dark:text-emerald-300" />
              <span>
                {isEn
                  ? "Location confirmed — it goes with your order. Tap the map or drag the pin to adjust."
                  : "تم تأكيد اللوكيشن — بيتبعت مع طلبك. اضغط على الخريطة أو اسحب الدبوس للتعديل."}
              </span>
            </>
          ) : (
            <>
              <MapPin className="h-3.5 w-3.5 shrink-0 text-oxblood" />
              <span className="font-semibold text-ink">
                {isEn
                  ? "No location shared yet — tap the map or use your current location so the driver reaches you."
                  : "لسه ما شاركتش اللوكيشن — اضغط على الخريطة أو استخدم موقعك الحالي عشان المندوب يوصلك بسرعة."}
              </span>
            </>
          )}
        </p>
        {value && (
          <span className="tabular-price text-[10.5px] text-ink-muted" dir="ltr">
            {value.lat.toFixed(6)}, {value.lng.toFixed(6)}
          </span>
        )}
        {error && <span className="text-[11px] font-medium text-oxblood">{error}</span>}
      </div>
    </div>
  );
}
