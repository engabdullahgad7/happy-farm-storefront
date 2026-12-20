"use client";

import Image from "next/image";
import Link from "next/link";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";

export interface HeroScene {
  id: string;
  index: string;
  tag: string;
  label: string;
  caption: string;
  image: string;
  alt: string;
}

export interface CinematicHeroProps {
  /** Locale controls direction (RTL/LTR) and default verified Happy Farm copy */
  locale?: "ar" | "en";
  /** Optional hosted MP4/WebM background clip for hybrid video + motion FX mode */
  videoSrc?: string;
  /** Optional override for primary CTA href */
  boxesHref?: string;
  /** Optional override for secondary CTA href */
  menuHref?: string;
  /** Optional custom scenes list (defaults to verified /images/cuts/* assets) */
  scenes?: HeroScene[];
}

const DEFAULT_SCENES_AR: HeroScene[] = [
  {
    id: "slice",
    index: "01",
    tag: "حركة السكين",
    label: "التقطيع الاحترافي",
    caption:
      "لحوم بلدي مختارة ومصنّعات يدوية ومنتجات مزرعة نقية، تُقطّع بحرفية عالية على يد أمهر الجزارين وتُغلّف بتغليف باكدج محكم يحفظ الطراوة والألياف الطبيعية.",
    image: "/images/cuts/ribeye.webp",
    alt: "ريب آي بلدي فاخر مُقطّع باحتراف — المزرعة السعيدة",
  },
  {
    id: "fibers",
    index: "02",
    tag: "جودة اللحم البلدي",
    label: "تفاصيل الألياف والترخيم",
    caption:
      "نقاء الألياف الحمراء وتوازن الدهون الطبيعية في كل قطعة فلتو وريب آي — فحص بيطري يومي وجودة تشرّفك في كل عزومة.",
    image: "/images/cuts/fillet-solo.webp",
    alt: "فلتو بلدي فاخر بتفاصيل ألياف نقية — المزرعة السعيدة",
  },
  {
    id: "prep",
    index: "03",
    tag: "تجهيز وتتبيل",
    label: "اللمسة الأخيرة للقطعية",
    caption:
      "تجهيز دقيق ومواصفات شيف محترفة قبل الحفظ في سلسلة التبريد المحكمة (0° – 4°) من المزرعة حتى باب بيتك.",
    image: "/images/cuts/steak.webp",
    alt: "ستيك بلدي مُجهّز بسُمك موحّد — المزرعة السعيدة",
  },
];

const DEFAULT_SCENES_EN: HeroScene[] = [
  {
    id: "slice",
    index: "01",
    tag: "Knife Craft",
    label: "Precision Slicing",
    caption:
      "Hand-selected Egyptian baladi beef, artisan cuts, and pure farm produce — vacuum-sealed inside an unbroken 0°–4°C cold chain from farm to door.",
    image: "/images/cuts/ribeye.webp",
    alt: "Prime marbled ribeye cut — Happy Farm",
  },
  {
    id: "fibers",
    index: "02",
    tag: "Baladi Quality",
    label: "Fiber & Marbling Detail",
    caption:
      "Velvety crimson fibers and balanced marbling in every tenderloin and ribeye cut — vet-inspected daily for consistent tenderness.",
    image: "/images/cuts/fillet-solo.webp",
    alt: "Prime beef tenderloin fiber detail — Happy Farm",
  },
  {
    id: "prep",
    index: "03",
    tag: "Final Prep",
    label: "Butcher-Finished Cuts",
    caption:
      "Chef-spec trimming and portioning packed airtight for effortless storage and table-ready results.",
    image: "/images/cuts/steak.webp",
    alt: "Butcher-prepared steak cuts — Happy Farm",
  },
];

interface SaltParticle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  rot: number;
  vr: number;
  life: number;
}

interface AmbientParticle {
  x: number;
  y: number;
  r: number;
  vx: number;
  vy: number;
  alpha: number;
  mist: boolean;
}

export default function CinematicHero({
  locale = "ar",
  videoSrc,
  boxesHref,
  menuHref,
  scenes,
}: CinematicHeroProps) {
  const isAr = locale === "ar";
  const resolvedScenes = useMemo(
    () => scenes ?? (isAr ? DEFAULT_SCENES_AR : DEFAULT_SCENES_EN),
    [scenes, isAr]
  );

  const [activeIndex, setActiveIndex] = useState(0);
  const [isPlaying, setIsPlaying] = useState(true);
  const [fxEnabled, setFxEnabled] = useState(true);
  const [reducedMotion, setReducedMotion] = useState(false);
  const [slashKey, setSlashKey] = useState(0);

  const heroRef = useRef<HTMLElement | null>(null);
  const parallaxRef = useRef<HTMLDivElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const burstTriggerRef = useRef<(() => void) | null>(null);

  // Respect prefers-reduced-motion strictly
  useEffect(() => {
    const mq = window.matchMedia("(prefers-reduced-motion: reduce)");
    const sync = () => {
      setReducedMotion(mq.matches);
      if (mq.matches) {
        setIsPlaying(false);
        setFxEnabled(false);
      }
    };
    sync();
    mq.addEventListener("change", sync);
    return () => mq.removeEventListener("change", sync);
  }, []);

  const goToScene = useCallback(
    (nextIndex: number) => {
      const normalized =
        (nextIndex + resolvedScenes.length) % resolvedScenes.length;
      setActiveIndex(normalized);
      if (!reducedMotion && fxEnabled) {
        setSlashKey((k) => k + 1);
        burstTriggerRef.current?.();
      }
    },
    [resolvedScenes.length, reducedMotion, fxEnabled]
  );

  // Auto-advance scenes when playing
  useEffect(() => {
    if (!isPlaying || reducedMotion || videoSrc) return;
    const id = window.setInterval(() => {
      goToScene(activeIndex + 1);
    }, 6500);
    return () => window.clearInterval(id);
  }, [isPlaying, reducedMotion, videoSrc, activeIndex, goToScene]);

  // 3D pointer parallax & scroll-scrubbed depth transform (compositor-only)
  useEffect(() => {
    if (reducedMotion) return;
    const hero = heroRef.current;
    const layer = parallaxRef.current;
    if (!hero || !layer) return;

    const handleMove = (e: PointerEvent) => {
      const rect = hero.getBoundingClientRect();
      const nx = ((e.clientX - rect.left) / Math.max(1, rect.width) - 0.5) * 2;
      const ny = ((e.clientY - rect.top) / Math.max(1, rect.height) - 0.5) * 2;
      layer.style.transform = `translate3d(${(-nx * 16).toFixed(1)}px, ${(-ny * 10).toFixed(1)}px, 0) rotateY(${(nx * 2).toFixed(2)}deg) rotateX(${(-ny * 1.2).toFixed(2)}deg) scale(1.06)`;
    };

    const handleLeave = () => {
      layer.style.transform =
        "translate3d(0, 0, 0) rotateY(0deg) rotateX(0deg) scale(1.04)";
    };

    const handleScroll = () => {
      const y = window.scrollY;
      if (y < window.innerHeight * 1.25) {
        layer.style.setProperty("--scroll-y", `${(y * 0.16).toFixed(1)}px`);
      }
    };

    hero.addEventListener("pointermove", handleMove);
    hero.addEventListener("pointerleave", handleLeave);
    window.addEventListener("scroll", handleScroll, { passive: true });
    return () => {
      hero.removeEventListener("pointermove", handleMove);
      hero.removeEventListener("pointerleave", handleLeave);
      window.removeEventListener("scroll", handleScroll);
    };
  }, [reducedMotion]);

  // Real-time Canvas atmospheric mist + falling sea-salt crystals physics
  useEffect(() => {
    if (reducedMotion || !fxEnabled) return;
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    let w = 0;
    let h = 0;
    let raf = 0;
    const ambient: AmbientParticle[] = [];
    const saltBurst: SaltParticle[] = [];

    const resize = () => {
      const parent = canvas.parentElement;
      if (!parent) return;
      const rect = parent.getBoundingClientRect();
      w = canvas.width = Math.max(1, Math.floor(rect.width));
      h = canvas.height = Math.max(1, Math.floor(rect.height));
      ambient.length = 0;
      for (let i = 0; i < 40; i++) {
        const mist = i % 3 === 0;
        ambient.push({
          x: Math.random() * w,
          y: Math.random() * h,
          r: mist ? 42 + Math.random() * 76 : 1 + Math.random() * 2,
          vx: mist ? 0.16 + Math.random() * 0.22 : -0.14 + Math.random() * 0.28,
          vy: mist ? -0.04 + Math.random() * 0.08 : -0.18 - Math.random() * 0.3,
          alpha: mist ? 0.02 + Math.random() * 0.028 : 0.16 + Math.random() * 0.38,
          mist,
        });
      }
    };

    const spawnBurst = () => {
      for (let i = 0; i < 42; i++) {
        saltBurst.push({
          x: w * (isAr ? 0.14 + Math.random() * 0.38 : 0.48 + Math.random() * 0.38),
          y: h * (0.2 + Math.random() * 0.32),
          vx: -1.6 + Math.random() * 4.8,
          vy: -3 - Math.random() * 3.4,
          size: 1.5 + Math.random() * 2.6,
          rot: Math.random() * Math.PI,
          vr: -0.14 + Math.random() * 0.28,
          life: 1,
        });
      }
    };

    burstTriggerRef.current = spawnBurst;

    const tick = () => {
      ctx.clearRect(0, 0, w, h);
      for (let i = 0; i < ambient.length; i++) {
        const p = ambient[i];
        p.x += p.vx;
        p.y += p.vy;
        if (p.mist) {
          if (p.x - p.r > w) p.x = -p.r;
          const g = ctx.createRadialGradient(p.x, p.y, 0, p.x, p.y, p.r);
          g.addColorStop(0, `rgba(235, 238, 245, ${p.alpha})`);
          g.addColorStop(1, "rgba(235, 238, 245, 0)");
          ctx.fillStyle = g;
          ctx.beginPath();
          ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
          ctx.fill();
        } else {
          if (p.y < -8) {
            p.y = h + 8;
            p.x = Math.random() * w;
          }
          ctx.fillStyle = `rgba(226, 197, 126, ${p.alpha})`;
          ctx.beginPath();
          ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
          ctx.fill();
        }
      }

      for (let j = saltBurst.length - 1; j >= 0; j--) {
        const s = saltBurst[j];
        s.vy += 0.14;
        s.x += s.vx;
        s.y += s.vy;
        s.rot += s.vr;
        s.life -= 0.015;
        if (s.life <= 0) {
          saltBurst.splice(j, 1);
          continue;
        }
        ctx.save();
        ctx.translate(s.x, s.y);
        ctx.rotate(s.rot);
        ctx.fillStyle = `rgba(255, 252, 242, ${(s.life * 0.9).toFixed(2)})`;
        ctx.fillRect(-s.size / 2, -s.size / 2, s.size, s.size * 0.7);
        ctx.restore();
      }

      raf = window.requestAnimationFrame(tick);
    };

    resize();
    spawnBurst();
    tick();
    window.addEventListener("resize", resize);
    return () => {
      window.cancelAnimationFrame(raf);
      window.removeEventListener("resize", resize);
      burstTriggerRef.current = null;
    };
  }, [reducedMotion, fxEnabled, isAr]);

  const activeScene = resolvedScenes[activeIndex];
  const resolvedBoxesHref = boxesHref ?? (isAr ? "/bundles" : "/en/bundles");
  const resolvedMenuHref = menuHref ?? (isAr ? "/shop" : "/en/shop");

  return (
    <section
      ref={heroRef}
      dir={isAr ? "rtl" : "ltr"}
      aria-label={isAr ? "الواجهة الرئيسية — المزرعة السعيدة" : "Happy Farm Hero"}
      className="relative min-h-[86vh] w-full flex flex-col justify-between overflow-hidden bg-[#08080A] text-[#F5F0E6]"
    >
      {/* Background 3D Parallax + Optional Hybrid Video Stage */}
      <div className="absolute inset-0 overflow-hidden [perspective:1200px]">
        <div
          ref={parallaxRef}
          className="absolute -inset-[4%] will-change-transform transition-transform duration-150 ease-out"
          style={{
            transform: "translate3d(0, var(--scroll-y, 0px), 0) scale(1.04)",
          }}
        >
          {resolvedScenes.map((scene, idx) => (
            <div
              key={scene.id}
              className={`absolute inset-0 transition-opacity duration-1000 ${
                idx === activeIndex ? "opacity-100 z-[1]" : "opacity-0 z-0"
              }`}
              aria-hidden={idx !== activeIndex}
            >
              <Image
                src={scene.image}
                alt={scene.alt}
                fill
                priority={idx === 0}
                sizes="100vw"
                className={`object-cover ${isAr ? "object-left" : "object-right"}`}
              />
            </div>
          ))}
        </div>

        {/* Optional live looping video layer for full hybrid video + FX mode */}
        {videoSrc && !reducedMotion && (
          <video
            autoPlay
            loop
            muted
            playsInline
            preload="metadata"
            poster={resolvedScenes[0]?.image}
            className="absolute inset-0 w-full h-full object-cover z-[2] opacity-90 pointer-events-none"
          >
            <source src={videoSrc} type="video/mp4" />
          </video>
        )}

        {/* Scrim for guaranteed >= 4.5:1 text contrast */}
        <div
          className={`absolute inset-0 z-[3] ${
            isAr
              ? "bg-gradient-to-l from-[#08080A]/95 via-[#08080A]/65 to-[#08080A]/20"
              : "bg-gradient-to-r from-[#08080A]/95 via-[#08080A]/65 to-[#08080A]/20"
          }`}
        />
        <div className="absolute inset-0 z-[3] bg-gradient-to-t from-[#08080A] via-transparent to-[#08080A]/45" />

        {/* Real-time cold mist + falling sea-salt crystals canvas */}
        {!reducedMotion && fxEnabled && (
          <canvas
            ref={canvasRef}
            aria-hidden="true"
            className="absolute inset-0 w-full h-full z-[4] pointer-events-none"
          />
        )}

        {/* Damascus blade slash light flash triggered on scene switch */}
        {!reducedMotion && fxEnabled && (
          <div
            key={slashKey}
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 z-[5] overflow-hidden"
          >
            <span className="hf-blade-slash absolute top-1/2 -left-[20%] h-[2px] w-[140%] -rotate-[14deg] bg-gradient-to-r from-transparent via-[#E2C57E] to-transparent shadow-[0_0_24px_4px_rgba(226,197,126,0.65)]" />
          </div>
        )}
      </div>

      {/* Main Content */}
      <div className="relative z-10 max-w-7xl w-full mx-auto px-4 sm:px-6 pt-20 pb-12 flex-1 flex items-center">
        <div className="max-w-2xl space-y-6">
          <div className="inline-flex items-center gap-2.5 px-4 py-1.5 rounded-full border border-[#C8A252]/40 bg-[#08080A]/75 backdrop-blur-sm text-xs sm:text-sm text-[#E2C57E]">
            <span className="w-2 h-2 rounded-full bg-[#C8A252]" aria-hidden="true" />
            <span>
              {isAr ? "المشهد الثاني · الحرفة والجودة" : "Scene 02 · Craft & Quality"}
            </span>
            <span className="text-[#C8A252]/40" aria-hidden="true">
              |
            </span>
            <span className="text-[#F5F0E6]/90">{activeScene.label}</span>
          </div>

          <h1 className="text-4xl sm:text-5xl lg:text-6xl font-bold leading-[1.2] text-[#F5F0E6]">
            {isAr ? (
              <>
                لحوم بلدي فاخرة.
                <span className="block mt-1 text-[#E2C57E]">
                  فخر المائدة المصرية.
                </span>
              </>
            ) : (
              <>
                Prime Baladi Beef.
                <span className="block mt-1 text-[#E2C57E]">
                  Crafted for Your Table.
                </span>
              </>
            )}
          </h1>

          <p className="text-sm sm:text-base font-semibold text-[#E2C57E]/90">
            {isAr
              ? "دار اللحوم البلدية الفاخرة · سلسلة تبريد محكمة من المزرعة حتى باب بيتك"
              : "Luxury Butcher House · Sealed 0°–4°C Cold Chain Farm to Door"}
          </p>

          <p className="text-base sm:text-lg text-[#D8D0C2] leading-[1.8] max-w-xl">
            {activeScene.caption}
          </p>

          <div className="pt-2 flex flex-wrap items-center gap-3 sm:gap-4">
            <Link
              href={resolvedBoxesHref}
              className="inline-flex items-center gap-2 px-7 py-3.5 rounded-full bg-[#C8A252] hover:bg-[#E2C57E] text-[#08080A] font-extrabold text-sm sm:text-base transition focus:outline-none focus-visible:ring-2 focus-visible:ring-[#E2C57E] focus-visible:ring-offset-2 focus-visible:ring-offset-[#08080A]"
            >
              {isAr ? "استكشف بوكسات التوفير" : "Explore Curated Boxes"}
            </Link>
            <Link
              href={resolvedMenuHref}
              className="inline-flex items-center gap-2 px-7 py-3.5 rounded-full border border-[#F5F0E6]/30 bg-[#08080A]/55 hover:border-[#C8A252] text-[#F5F0E6] font-bold text-sm sm:text-base backdrop-blur-sm transition focus:outline-none focus-visible:ring-2 focus-visible:ring-[#C8A252]"
            >
              {isAr ? "تسوّق بالمنيو الرئيسي" : "Shop Full Menu"}
            </Link>
          </div>
        </div>
      </div>

      {/* Interactive Storyboard Bar */}
      <div className="relative z-10 border-t border-white/10 bg-[#08080A]/80 backdrop-blur-md">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 py-4 flex flex-col lg:flex-row items-stretch lg:items-center justify-between gap-4">
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 flex-1">
            {resolvedScenes.map((scene, idx) => {
              const active = idx === activeIndex;
              return (
                <button
                  key={scene.id}
                  type="button"
                  onClick={() => goToScene(idx)}
                  aria-pressed={active}
                  className={`p-3 rounded-xl border transition focus:outline-none focus-visible:ring-2 focus-visible:ring-[#E2C57E] ${
                    isAr ? "text-right" : "text-left"
                  } ${
                    active
                      ? "border-[#C8A252]/70 bg-[#C8A252]/12"
                      : "border-white/10 bg-white/[0.02] hover:border-[#C8A252]/40"
                  }`}
                >
                  <div className="flex items-center justify-between mb-1">
                    <span
                      className={`text-xs font-bold ${
                        active ? "text-[#E2C57E]" : "text-[#A69F93]"
                      }`}
                    >
                      {scene.index}
                    </span>
                    <span className="text-[11px] text-[#A69F93]">{scene.tag}</span>
                  </div>
                  <div className="text-sm font-bold text-[#F5F0E6]">
                    {scene.label}
                  </div>
                </button>
              );
            })}
          </div>

          <div className="flex items-center gap-2 shrink-0 justify-end">
            <button
              type="button"
              disabled={reducedMotion}
              onClick={() => setIsPlaying((p) => !p)}
              className="px-4 py-2.5 rounded-xl border border-white/15 bg-white/5 hover:border-[#C8A252]/60 text-xs font-semibold text-[#F5F0E6] disabled:opacity-40 transition"
            >
              {isPlaying
                ? isAr
                  ? "إيقاف مؤقت"
                  : "Pause"
                : isAr
                ? "تشغيل"
                : "Play"}
            </button>
            <button
              type="button"
              disabled={reducedMotion}
              onClick={() => setFxEnabled((v) => !v)}
              aria-pressed={fxEnabled}
              className={`px-4 py-2.5 rounded-xl border text-xs font-semibold transition disabled:opacity-40 ${
                fxEnabled
                  ? "border-[#C8A252]/50 bg-[#C8A252]/12 text-[#E2C57E]"
                  : "border-white/15 bg-white/5 text-[#A69F93]"
              }`}
            >
              {isAr ? "المؤثرات الهجينة" : "Hybrid FX"}
            </button>
          </div>
        </div>
      </div>

      {/* Scoped keyframes with strict reduced-motion disable */}
      <style jsx>{`
        @keyframes hfSlash {
          0% {
            transform: rotate(-14deg) scaleX(0) translateX(-10%);
            opacity: 0;
          }
          30% {
            opacity: 1;
          }
          100% {
            transform: rotate(-14deg) scaleX(1.05) translateX(22%);
            opacity: 0;
          }
        }
        .hf-blade-slash {
          transform-origin: left center;
          animation: hfSlash 0.72s cubic-bezier(0.16, 1, 0.3, 1) forwards;
        }
        @media (prefers-reduced-motion: reduce) {
          .hf-blade-slash {
            animation: none;
            opacity: 0;
          }
        }
      `}</style>
    </section>
  );
}
