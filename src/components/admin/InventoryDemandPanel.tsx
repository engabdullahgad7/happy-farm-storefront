"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { Download, RefreshCw, ClipboardList } from "lucide-react";
import type { DemandStatusFilter, OrderDemandReport } from "@/types/inventory";

interface ReportResponse extends OrderDemandReport {
  persistent: boolean;
}

const STATUS_OPTIONS: Array<{ value: DemandStatusFilter; label: string }> = [
  { value: "open", label: "كل الطلبات غير المسلّمة" },
  { value: "confirmed", label: "المؤكدة فقط" },
  { value: "preparing", label: "قيد التجهيز والتقطيع" },
  { value: "pending_confirmation", label: "بانتظار التأكيد" },
  { value: "delivered", label: "تم التوصيل" },
  { value: "all", label: "كل الفواتير" },
];

function number(value: number): string {
  return value.toLocaleString("ar-EG", { maximumFractionDigits: 2 });
}

function csvCell(value: string | number): string {
  const text = String(value);
  return `"${text.replaceAll('"', '""')}"`;
}

export function InventoryDemandPanel() {
  const [status, setStatus] = useState<DemandStatusFilter>("open");
  const [startDate, setStartDate] = useState("");
  const [endDate, setEndDate] = useState("");
  const [report, setReport] = useState<ReportResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const loadReport = useCallback(async (filters: {
    status: DemandStatusFilter;
    startDate: string;
    endDate: string;
  }) => {
    setLoading(true);
    setError(null);
    try {
      const params = new URLSearchParams({ status: filters.status });
      if (filters.startDate) params.set("from", filters.startDate);
      if (filters.endDate) params.set("to", filters.endDate);
      const response = await fetch(`/api/admin/inventory-demand?${params}`, { cache: "no-store" });
      const data = await response.json() as ReportResponse & { error?: string };
      if (!response.ok) throw new Error("تعذر إنشاء الحصر. حدّث الصفحة أو تحقق من اتصال قاعدة البيانات.");
      setReport(data);
    } catch (cause) {
      setReport(null);
      setError(cause instanceof Error ? cause.message : "تعذر إنشاء حصر الأصناف.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadReport({ status: "open", startDate: "", endDate: "" });
  }, [loadReport]);

  const groups = useMemo(() => {
    if (!report) return [];
    const grouped = new Map<string, typeof report.lines>();
    for (const line of report.lines) {
      const key = `${line.productId}::${line.productNameAr}`;
      grouped.set(key, [...(grouped.get(key) ?? []), line]);
    }
    return [...grouped.entries()].map(([key, lines]) => ({ key, name: lines[0].productNameAr, lines }));
  }, [report]);

  const exportCsv = () => {
    if (!report) return;
    const rows = [
      ["الصنف", "التقطيع / المقاس", "عبوات", "وحدات", "وحدة البيع", "الوزن المطلوب بالكجم", "عدد الفواتير", "المصدر"],
      ...report.lines.map((line) => [
        line.productNameAr,
        line.variantAr,
        number(line.packages),
        number(line.units),
        line.unitLabelAr,
        line.weightUnknown ? `غير محدد؛ المعروف ${number(line.weightKg)}` : number(line.weightKg),
        number(line.ordersCount),
        line.fromBundles ? "مباشر وباقات" : "مباشر",
      ]),
      ...report.unresolvedBundles.map((bundle) => [
        bundle.bundleNameAr,
        bundle.variantAr,
        "",
        number(bundle.quantity),
        "باقة غير مفصلة",
        "",
        "1",
        `طلب ${bundle.orderNumber}`,
      ]),
    ];
    const csv = `\uFEFF${rows.map((row) => row.map(csvCell).join(",")).join("\r\n")}`;
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const anchor = document.createElement("a");
    anchor.href = url;
    anchor.download = `happy-farm-demand-${report.filters.startDate ?? "all"}-${report.filters.endDate ?? "today"}.csv`;
    anchor.click();
    URL.revokeObjectURL(url);
  };

  return (
    <section className="mt-8 rounded-card border border-border-hairline bg-surface p-5 sm:p-8">
      <div className="flex flex-col justify-between gap-4 border-b border-border-hairline pb-5 sm:flex-row sm:items-end">
        <div>
          <p className="text-xs font-semibold text-accent">التجهيز وتوفير المنتجات</p>
          <h2 className="mt-1 flex items-center gap-2 font-serif text-2xl font-bold text-ink">
            <ClipboardList className="h-6 w-6 text-accent" />
            حصر الأصناف المطلوبة
          </h2>
          <p className="mt-1 max-w-3xl text-xs leading-6 text-ink-secondary">
            يجمع الكميات من فواتير الطلبات، ويفكّ مكونات الباقات إلى أصنافها. التقرير يحسب الطلب على المنتجات ولا يخصم من رصيد المخزون.
          </p>
        </div>
        {report && (
          <button type="button" onClick={exportCsv} disabled={loading || report.lines.length === 0} className="inline-flex min-h-[40px] items-center justify-center gap-2 rounded-full border border-border-hairline px-4 text-xs font-semibold text-ink hover:border-ink/40 disabled:opacity-40">
            <Download className="h-4 w-4" /> تحميل الحصر CSV
          </button>
        )}
      </div>

      <div className="mt-5 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <label className="text-xs font-semibold text-ink-secondary">
          حالة الطلبات
          <select value={status} onChange={(event) => setStatus(event.target.value as DemandStatusFilter)} className="mt-1.5 h-11 w-full rounded-xl border border-border-hairline bg-canvas px-3 text-sm text-ink outline-none focus:border-accent">
            {STATUS_OPTIONS.map((option) => <option key={option.value} value={option.value}>{option.label}</option>)}
          </select>
        </label>
        <label className="text-xs font-semibold text-ink-secondary">
          من تاريخ
          <input type="date" value={startDate} onChange={(event) => setStartDate(event.target.value)} className="mt-1.5 h-11 w-full rounded-xl border border-border-hairline bg-canvas px-3 text-sm text-ink outline-none focus:border-accent" />
        </label>
        <label className="text-xs font-semibold text-ink-secondary">
          إلى تاريخ
          <input type="date" value={endDate} onChange={(event) => setEndDate(event.target.value)} className="mt-1.5 h-11 w-full rounded-xl border border-border-hairline bg-canvas px-3 text-sm text-ink outline-none focus:border-accent" />
        </label>
        <div className="flex items-end gap-2">
          <button type="button" onClick={() => void loadReport({ status, startDate, endDate })} disabled={loading} className="inline-flex h-11 flex-1 items-center justify-center gap-2 rounded-full bg-accent px-4 text-xs font-bold text-accent-foreground disabled:opacity-60">
            <RefreshCw className={`h-4 w-4 ${loading ? "animate-spin" : ""}`} />
            {loading ? "جارٍ الحصر…" : "تحديث الحصر"}
          </button>
        </div>
      </div>

      {report && !report.persistent && (
        <p className="mt-4 rounded-xl border border-oxblood/30 bg-oxblood/5 px-4 py-3 text-xs leading-5 text-oxblood">
          تنبيه: قاعدة البيانات الدائمة غير مربوطة؛ الحصر يعتمد على سجل مؤقت وقد لا يشمل كل الطلبات. اربط قاعدة بيانات دائمة قبل الاعتماد عليه للتجهيز.
        </p>
      )}
      {error && <p role="alert" className="mt-4 rounded-xl border border-oxblood/30 bg-oxblood/5 px-4 py-3 text-sm text-oxblood">{error}</p>}

      {report && (
        <>
          <div className="mt-5 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            <Summary label="الفواتير المشمولة" value={number(report.orderCount)} />
            <Summary label="الأصناف المختلفة" value={number(groups.length)} />
            <Summary label="إجمالي الوزن المطلوب" value={`${number(report.totalWeightKg)} كجم`} />
            <Summary label="الوحدات والعبوات" value={`${number(report.totalUnits)} وحدة · ${number(report.totalPackages)} عبوة`} />
          </div>

          {report.unresolvedBundles.length > 0 && (
            <div role="alert" className="mt-4 rounded-xl border border-amber-500/40 bg-amber-50 px-4 py-3 text-xs leading-5 text-amber-900">
              <strong>مراجعة لازمة:</strong> تعذّر تحديد مقاس {report.unresolvedBundles.length.toLocaleString("ar-EG")} باقة من وصف الفاتورة؛ لم تُوزّع مكوناتها كي لا يظهر حصر ناقص بصمت. راجع أرقام الطلبات في ملف CSV أو أسفل القائمة.
              <ul className="mt-2 space-y-1">
                {report.unresolvedBundles.slice(0, 5).map((bundle, index) => <li key={`${bundle.orderNumber}-${index}`}>طلب {bundle.orderNumber}: {bundle.bundleNameAr} — {bundle.variantAr}</li>)}
              </ul>
            </div>
          )}

          <div className="mt-5 space-y-4">
            {loading && <p className="text-center text-xs text-ink-muted">جارٍ تحديث البيانات…</p>}
            {groups.length === 0 ? (
              <div className="rounded-xl border border-dashed border-border-hairline p-8 text-center text-sm text-ink-muted">لا توجد فواتير مطابقة للفلاتر المحددة.</div>
            ) : groups.map((group) => {
              const totalKg = group.lines.reduce((sum, line) => sum + line.weightKg, 0);
              const totalUnits = group.lines.reduce((sum, line) => sum + line.units, 0);
              const totalPackages = group.lines.reduce((sum, line) => sum + line.packages, 0);
              return (
                <article key={group.key} className="overflow-hidden rounded-xl border border-border-hairline">
                  <div className="flex flex-col justify-between gap-2 bg-subtle px-4 py-3 sm:flex-row sm:items-center">
                    <h3 className="font-serif text-base font-bold text-ink">{group.name}</h3>
                    <div className="flex flex-wrap gap-x-4 gap-y-1 text-xs text-ink-secondary">
                      {totalKg > 0 && <span className="tabular-price font-bold">{number(totalKg)} كجم مطلوب</span>}
                      {totalUnits > 0 && <span>{number(totalUnits)} وحدة</span>}
                      {totalPackages > 0 && <span>{number(totalPackages)} عبوة</span>}
                    </div>
                  </div>
                  <div className="overflow-x-auto">
                    <table className="w-full min-w-[760px] text-right text-xs">
                      <thead className="bg-canvas text-ink-muted">
                        <tr>
                          <th className="px-4 py-2.5 font-semibold">التقطيع / المقاس</th>
                          <th className="px-4 py-2.5 font-semibold">عدد العبوات</th>
                          <th className="px-4 py-2.5 font-semibold">الوحدات ({group.lines[0].unitLabelAr})</th>
                          <th className="px-4 py-2.5 font-semibold">الوزن المطلوب</th>
                          <th className="px-4 py-2.5 font-semibold">عدد الفواتير</th>
                          <th className="px-4 py-2.5 font-semibold">المصدر</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-border-hairline">
                        {group.lines.map((line) => (
                          <tr key={line.key}>
                            <td className="max-w-[320px] px-4 py-3 text-ink-secondary">{line.variantAr}</td>
                            <td className="tabular-price px-4 py-3 text-ink">{line.packages ? number(line.packages) : "—"}</td>
                            <td className="tabular-price px-4 py-3 text-ink">{line.units ? number(line.units) : "—"}</td>
                            <td className="tabular-price px-4 py-3 font-semibold text-ink">
                              {line.weightUnknown ? `غير مكتمل · المعروف ${number(line.weightKg)} كجم` : line.weightKg ? `${number(line.weightKg)} كجم` : "—"}
                            </td>
                            <td className="tabular-price px-4 py-3 text-ink">{number(line.ordersCount)}</td>
                            <td className="px-4 py-3 text-ink-muted">{line.fromBundles ? "يشمل الباقات" : "مباشر"}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </article>
              );
            })}
          </div>
        </>
      )}
    </section>
  );
}

function Summary({ label, value }: { label: string; value: string }) {
  return <div className="rounded-xl border border-border-hairline bg-canvas p-4"><p className="text-[11px] text-ink-muted">{label}</p><p className="mt-1 font-serif text-xl font-bold text-ink">{value}</p></div>;
}
