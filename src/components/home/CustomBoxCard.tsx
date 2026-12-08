import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { buildWhatsAppUrl } from "@/lib/format";
import { Button } from "@/components/ui/Button";

/** Plain text ads (a few per row) for the add-ons that close every order. */
const ORDER_EXTRAS = [
  {
    id: "artisan",
    titleAr: "مصنعات المزرعة",
    titleEn: "Farm ready-to-cook",
    bodyAr: "حواوشي وسجق وكفتة وممبار بتتبيلة المزرعة — جاهزة على النار.",
    bodyEn: "Hawawshi, sausage, kofta and mombar with our farm blend — straight to the heat.",
  },
  {
    id: "dairy",
    titleAr: "زبدة وعسل",
    titleEn: "Butter & honey",
    bodyAr: "زبدة جاموسي وبقري وعسل نحل صافي من المزرعة.",
    bodyEn: "Buffalo and cow butter, plus raw farm honey.",
  },
] as const;

/**
 * The custom box request — it used to close the boxes page. It now lives on the
 * wholesale page only, under the wholesale & hotels item.
 */
export function CustomBoxCard({ isEn }: { isEn: boolean }) {
  const waUrl = buildWhatsAppUrl(
    isEn
      ? "Hello Happy Farm team, I'd like a custom box tailored to my household or event."
      : "مرحباً فريق المزرعة السعيدة (HAPPY FARM)، أرغب في تفصيل بوكس مخصص حسب احتياج منزلي أو عزومتي."
  );

  return (
    <section className="mx-auto max-w-6xl px-4 pb-16 sm:px-6">
      <div className="rounded-[26px] border border-border-hairline bg-subtle/70 p-8 text-center sm:p-12">
        <h2 className="font-serif text-2xl font-bold text-ink sm:text-3xl">
          {isEn
            ? "Need a custom box or a banquet on a set budget?"
            : "تحتاج تفصيل باقة خاصة أو عزومة بميزانية محددة؟"}
        </h2>
        <p className="mx-auto mt-2 max-w-xl text-sm text-ink-secondary">
          {isEn
            ? "Talk to the Happy Farm team directly to tailor the weights, the cuts and the chilled delivery slot."
            : "تواصل مباشرة مع فريق المزرعة السعيدة لتفصيل الأوزان والقطعيات وموعد التوصيل المبرد بالساعة."}
        </p>
        <div className="mt-6 flex flex-wrap justify-center gap-3">
          <Button href={waUrl} target="_blank" rel="noopener noreferrer" size="lg">
            {isEn ? "Talk to the VIP order manager" : "تواصل مع مسؤول طلبات الـ VIP"}
          </Button>
          <Button href={isEn ? "/en/shop" : "/shop"} variant="outline" size="lg">
            {isEn ? "Or build your basket from the menu" : "أو كوّن سلتك من المنيو الرئيسي"}
          </Button>
        </div>
      </div>

      <div className="mt-6 grid gap-3 sm:grid-cols-2">
        {ORDER_EXTRAS.map((item) => (
          <Link
            key={item.id}
            href={`${isEn ? "/en" : ""}/shop?category=${item.id}`}
            className="group rounded-2xl border border-border-hairline bg-surface p-4 transition-colors hover:border-accent"
          >
            <p className="font-serif text-base font-bold text-ink">{isEn ? item.titleEn : item.titleAr}</p>
            <p className="mt-1 text-xs leading-relaxed text-ink-secondary">{isEn ? item.bodyEn : item.bodyAr}</p>
            <span className="mt-2 inline-flex items-center gap-1 text-[11px] font-bold text-accent">
              {isEn ? "Add to your order" : "أضفها لطلبك"}
              <ArrowLeft className="h-3 w-3" />
            </span>
          </Link>
        ))}
      </div>
    </section>
  );
}
