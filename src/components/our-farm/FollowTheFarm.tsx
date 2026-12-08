import { Facebook, MessageCircle, Users } from "lucide-react";
import { SITE_CONFIG } from "@/data/site";

/**
 * Where customers can follow the farm outside the storefront:
 * the Facebook page and the two WhatsApp groups the farm runs.
 * Links come from SITE_CONFIG so they are edited in one place only.
 */
export function FollowTheFarm({ isEn }: { isEn: boolean }) {
  const groups = SITE_CONFIG.whatsappGroups;

  return (
    <section
      id="follow"
      aria-labelledby="follow-heading"
      className="mx-auto max-w-3xl px-4 py-10 sm:px-6 sm:py-14"
    >
      <div className="rounded-card border border-border-hairline bg-surface p-5 sm:p-7">
        <p className="text-xs font-semibold tracking-[0.14em] text-accent">
          {isEn ? "FOLLOW THE FARM" : "تابع المزرعة"}
        </p>
        <h2
          id="follow-heading"
          className="mt-2 font-serif text-2xl font-bold text-ink sm:text-3xl"
        >
          {isEn ? "Facebook page & WhatsApp groups" : "صفحة الفيسبوك وجروبات الواتس"}
        </h2>
        <p className="mt-2 text-xs leading-relaxed text-ink-secondary sm:text-sm">
          {isEn
            ? "Daily availability, cuts and offers are posted on the page, and the groups are where new deliveries, prices and kitchen questions are shared first."
            : "بننشر المتاح اليومي والقطعيات والعروض على صفحة الفيسبوك، وجروبات الواتس هي أول مكان بنعلن فيه عن التوريدات والأسعار ونجاوب على أسئلة المطبخ."}
        </p>

        <div className="mt-5 grid gap-3 sm:grid-cols-2">
          {/* Facebook page */}
          <a
            href={SITE_CONFIG.social.facebookUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="flex items-start gap-3 rounded-2xl border border-border-hairline bg-canvas p-4 transition-colors hover:border-accent/60"
          >
            <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl border border-accent/35 bg-accent/10 text-accent">
              <Facebook className="h-5 w-5" />
            </span>
            <span className="min-w-0">
              <span className="block text-sm font-bold text-ink">
                {isEn ? "Happy Farm on Facebook" : "صفحة المزرعة السعيدة على فيسبوك"}
              </span>
              <span className="mt-0.5 block text-[11.5px] leading-relaxed text-ink-muted">
                {isEn
                  ? "The page for availability, cuts and offers."
                  : "المتاح اليومي والقطعيات والعروض."}
              </span>
              <span
                dir="ltr"
                className="mt-1.5 block truncate text-[11px] font-semibold text-accent"
              >
                facebook.com/{SITE_CONFIG.social.facebookPage}
              </span>
            </span>
          </a>

          {/* WhatsApp groups */}
          <div className="rounded-2xl border border-border-hairline bg-canvas p-4">
            <div className="flex items-start gap-3">
              <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl border border-accent/35 bg-accent/10 text-accent">
                <Users className="h-5 w-5" />
              </span>
              <span className="min-w-0">
                <span className="block text-sm font-bold text-ink">
                  {isEn ? "Farm WhatsApp groups" : "جروبات واتساب المزرعة"}
                </span>
                <span className="mt-0.5 block text-[11.5px] leading-relaxed text-ink-muted">
                  {isEn
                    ? "Join to catch today's supply before it is booked out."
                    : "انضم عشان تلحق متاح اليوم قبل ما يتحجز."}
                </span>
              </span>
            </div>

            <div className="mt-3 flex flex-col gap-2">
              {groups.map((group, index) => (
                <a
                  key={group.id}
                  href={group.url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center justify-between gap-2 rounded-xl border border-accent/40 bg-accent/10 px-3 py-2 text-[12px] font-bold text-ink transition-colors hover:bg-accent/15"
                >
                  <span className="inline-flex items-center gap-2">
                    <MessageCircle className="h-4 w-4 text-accent" />
                    {isEn
                      ? `Join WhatsApp group ${index + 1}`
                      : `انضم لجروب الواتس ${index === 0 ? "الأول" : "التاني"}`}
                  </span>
                  <span aria-hidden="true" className="text-accent">
                    ↗
                  </span>
                </a>
              ))}
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
