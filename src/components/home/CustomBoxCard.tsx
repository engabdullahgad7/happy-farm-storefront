import { buildWhatsAppUrl } from "@/lib/format";
import { Button } from "@/components/ui/Button";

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
            {isEn ? "Or build your basket from the catalogue" : "أو كوّن سلتك من الكتالوج الفردي"}
          </Button>
        </div>
      </div>
    </section>
  );
}
