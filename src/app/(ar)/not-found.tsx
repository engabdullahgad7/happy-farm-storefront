import type { Metadata } from "next";
import { SearchX } from "lucide-react";
import { BackButton } from "@/components/ui/BackButton";
import { Button } from "@/components/ui/Button";

export const metadata: Metadata = {
  title: "الصفحة غير موجودة (404)",
  robots: { index: false, follow: false },
};

export default function NotFound() {
  return (
    <div className="mx-auto flex min-h-[62vh] max-w-2xl flex-col items-center justify-center px-4 py-16 text-center sm:px-6">
      <div className="flex h-16 w-16 items-center justify-center rounded-2xl border border-accent/35 bg-accent/10 text-accent">
        <SearchX className="h-8 w-8" />
      </div>

      <p className="mt-5 text-xs font-semibold tracking-[0.18em] text-accent">
        خطأ 404 · الصفحة غير متوفرة
      </p>
      <h1 className="mt-2 font-serif text-3xl font-bold text-ink sm:text-4xl">
        عذراً، لم نجد الصفحة التي تبحث عنها
      </h1>
      <p className="mt-3 max-w-md text-sm leading-relaxed text-ink-secondary">
        ربما تم تغيير الرابط أو نقله. يمكنك العودة للصفحة السابقة أو تصفّح
        البوكسات المنسّقة والقطعيات الطازجة مباشرة.
      </p>

      <div className="mt-8 flex flex-wrap items-center justify-center gap-3">
        <BackButton fallbackHref="/" labelAr="العودة للصفحة السابقة" />
        <Button href="/bundles" size="md">
          تصفّح البوكسات
        </Button>
        <Button href="/shop" variant="outline" size="md">
          الكتالوج الفردي (38 صنفاً)
        </Button>
      </div>
    </div>
  );
}
