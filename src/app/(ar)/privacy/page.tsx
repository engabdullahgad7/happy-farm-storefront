import type { Metadata } from "next";
import Link from "next/link";
import { POLICY_VERSION } from "@/components/analytics/consent";

export const metadata: Metadata = {
  title: "سياسة الخصوصية وحماية البيانات",
  description:
    "سياسة خصوصية المزرعة السعيدة: إيه اللي بنجمعه، ليه، قد إيه، ومين يشوفه. مفيش تتبّع قبل موافقتك، ومفيش بصمة جهاز. مبني على قانون حماية البيانات الشخصية المصري ١٥١/٢٠٢٠.",
  alternates: { canonical: "/privacy", languages: { ar: "/privacy", en: "/en/privacy" } },
  robots: { index: true, follow: true },
};

/**
 * صفحة السياسة — البند ٢٣ (اعتمد الحل البديل المعتمد).
 *
 * السياسة مكتوبة من الكود الفعلي، مش من قالب: كل سطر «إيه اللي بيجمعه»
 * قصاده اسم الجدول أو الملف اللي بيعمله. لو الكود اتغيّر، الصفحة دي
 * لازم تتغيّر معاه، ورقم الإصدار يتزوّد.
 */
export default function PrivacyPage() {
  return (
    <div className="mx-auto max-w-3xl px-4 py-10 sm:px-6 sm:py-14">
      <p className="text-xs font-semibold tracking-[0.14em] text-accent">
        حماية البيانات · إصدار {POLICY_VERSION}
      </p>
      <h1 className="mt-2 text-3xl font-extrabold leading-tight text-ink sm:text-4xl">
        سياسة الخصوصية
      </h1>
      <p className="mt-3 text-sm leading-7 text-muted">
        مكتوبة بلغة واضحة، ومراجعة ضد الكود الفعلي — مش قالب. لو حاجة هنا
        مش مطابقة للكود، الكود هو الغلط ومش السياسة.
      </p>

      <div className="mt-8 space-y-8 text-sm leading-7 text-muted">
        <section>
          <h2 className="mb-2 text-lg font-bold text-ink">١) مين المسؤول؟</h2>
          <p>
            المزرعة السعيدة (Happy Farm) هي المتحكم في البيانات: هي اللي بتحدد
            إيه اللي بيتجمّع وليه. لو عندك سؤال أو طلب: تواصل معانا على نفس رقم
            الواتساب المنشور في الموقع.
          </p>
        </section>

        <section>
          <h2 className="mb-2 text-lg font-bold text-ink">
            ٢) مفيش تتبّع قبل موافقتك
          </h2>
          <p>
            أول ما تدخل الموقع، مفيش أي تتبّع بيحصل. البانر بيسألك، ولو
            رفضت مفيش أي جلسة ولا ضغطة ولا صفحة بتتسجّل. لو وافقت، بيتكتب
            معرّف زائر <b>عشوائي</b> في كوكي أول-طرف تستمر ١٨٠ يوم، وبس.
          </p>
          <p className="mt-2">
            موافقتك نفسها بتتخزّن كدليل: القرار (موافق/رافض)، وقت القرار
            بالثانية، وإصدار السياسة اللي كان معروض ساعتها. تقدر تسحب
            موافقتك في أي وقت من زرار «إعدادات الخصوصية» اللي بيظهر أسفل الشاشة بعد أول قرار.
          </p>
        </section>

        <section>
          <h2 className="mb-2 text-lg font-bold text-ink">٣) إيه اللي بنجمعه بالظبط</h2>
          <div className="overflow-x-auto">
            <table className="mt-2 w-full border-collapse text-xs">
              <thead>
                <tr className="border-b border-line text-start">
                  <th className="py-2 pe-3 text-start font-bold text-ink">إيه</th>
                  <th className="py-2 pe-3 text-start font-bold text-ink">ليه</th>
                  <th className="py-2 text-start font-bold text-ink">فين</th>
                </tr>
              </thead>
              <tbody className="align-top">
                <tr className="border-b border-line/60">
                  <td className="py-2 pe-3">معرّف زائر عشوائي (UUID)</td>
                  <td className="py-2 pe-3">نعرف إن الزيارة دي راجعة</td>
                  <td className="py-2">كوكي <code>hf_vid</code> بعد الموافقة</td>
                </tr>
                <tr className="border-b border-line/60">
                  <td className="py-2 pe-3">صفحات، ضغطات، تمرير</td>
                  <td className="py-2 pe-3">نعرف أي صفحة بتوقف الناس</td>
                  <td className="py-2">جداول التتبّع بالجلسة</td>
                </tr>
                <tr className="border-b border-line/60">
                  <td className="py-2 pe-3">إيقاع الكتابة: الفجوة بالمللي + عدد المسحات</td>
                  <td className="py-2 pe-3">نعرف إن الحقل مُلخبط — من غير نص</td>
                  <td className="py-2">أعمدة رقمين بس</td>
                </tr>
                <tr className="border-b border-line/60">
                  <td className="py-2 pe-3">طول نص البحث والحقل</td>
                  <td className="py-2 pe-3">نعرف إن البحث طويل/قصير</td>
                  <td className="py-2">أرقام بس</td>
                </tr>
                <tr>
                  <td className="py-2 pe-3">الطلب: اسم، موبايل، عنوان</td>
                  <td className="py-2 pe-3">تنفيذ الطلب والتوصيل</td>
                  <td className="py-2">جداول الطلبات والعملاء</td>
                </tr>
              </tbody>
            </table>
          </div>
        </section>

        <section>
          <h2 className="mb-2 text-lg font-bold text-ink">٤) إيه اللي مش بنجمعه أبدًا</h2>
          <ul className="list-disc space-y-1 pe-5">
            <li>الحروف اللي بتكتبها — ولا حرف واحد بيخرج من المتصفح.</li>
            <li>قيمة أي حقل في أي فورم — الطول وعدد التعديلات بس.</li>
            <li>نص اللي بتنسخه أو تلصقه — الطول بس.</li>
            <li>بصمة جهاز: لا canvas ولا WebGL ولا صوت ولا خطوط.</li>
            <li>موقعك الجغرافي — بنستخدمه لحظة حساب التوصيل بس، ولو أنت وافقت، وبيتشال بعدها.</li>
            <li>أي بيانات شخصية من غير علمك أو من غير أساس قانوني.</li>
          </ul>
        </section>

        <section>
          <h2 className="mb-2 text-lg font-bold text-ink">٥) قد إيه بنحتفظ بيها</h2>
          <p>
            معرّف الزائر ١٨٠ يوم. سجلات التتبّع المجمّعة ٩٠ يوم. بيانات
            الطلبات مدة أطول لأنها مرتبطة بحقوق الضمان والمرتجعات. بعد
            المدة بتتشال أو بتتجمّع بحيث متبقاش معرّفة لشخص.
          </p>
        </section>

        <section>
          <h2 className="mb-2 text-lg font-bold text-ink">٦) حقوقك</h2>
          <ul className="list-disc space-y-1 pe-5">
            <li>تعرف إيه اللي محفوظ عنك، وبتحصل على نسخة منه.</li>
            <li>تصحّح أي حاجة غلط.</li>
            <li>تطلب حذف بياناتك — وبيتنفّذ من زر في لوحة الإدارة.</li>
            <li>تسحب موافقتك على التتبّع في أي وقت.</li>
            <li>تشتكي للمركز المصري لحماية البيانات الشخصية.</li>
          </ul>
        </section>

        <section>
          <h2 className="mb-2 text-lg font-bold text-ink">٧) الأطراف التانية</h2>
          <p>
            مفيش بيع بيانات. في مزوّد استضافة، ومزوّد دفع، وواتساب لإرسال
            تأكيد الطلب — وكلهم بياخدوا أقل قدر ممكن. النقل خارج مصر
            بيحصل بس لو الاستضافة بره، ومسجّل في ترخيص المركز.
          </p>
        </section>

        <section>
          <h2 className="mb-2 text-lg font-bold text-ink">٨) التغييرات</h2>
          <p>
            أي تغيير في السياسة معناها إصدار جديد، ورقم الإصدار بيتسجّل مع
            موافقتك — يعني تقدر تعرف بالظبط على إصدار إيه وافقت.
            الإصدار الحالي: <b>{POLICY_VERSION}</b>.
          </p>
        </section>
      </div>

      <div className="mt-10 rounded-xl border border-line bg-surface p-4 text-xs leading-6 text-muted">
        <p className="font-bold text-ink">ملاحظة قانونية</p>
        <p className="mt-1">
          الصفحة دي بتشرح اللي الكود بيعمله فعلًا. والأحكام المنقولة من قانون
          حماية البيانات الشخصية المصري (١٥١/٢٠٢٠) هي مرجع، ومش بديل عن رأي
          محاميك في تطبيقك بالظبط.{" "}
          <Link href="/" className="font-semibold text-accent underline underline-offset-4">
            ارجع للمتجر
          </Link>
        </p>
      </div>
    </div>
  );
}
