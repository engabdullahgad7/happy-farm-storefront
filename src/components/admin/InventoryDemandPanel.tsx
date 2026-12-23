"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { ClipboardList, Download, FileText, MapPin, Printer, RefreshCw, X } from "lucide-react";
import type { DemandStatusFilter, DemandLine, OrderDemandReport } from "@/types/inventory";
import type { OrderRecord, OrderStatus } from "@/types/store";
import { formatEGP } from "@/lib/format";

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

const STATUS_LABELS: Record<OrderStatus, string> = {
  pending_confirmation: "بانتظار التأكيد",
  confirmed: "مؤكّد",
  preparing: "قيد التجهيز والتقطيع",
  delivered: "تم التوصيل",
};

function todayCairo(): string {
  const parts = new Intl.DateTimeFormat("en-GB", {
    timeZone: "Africa/Cairo",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(new Date());
  const part = (type: "year" | "month" | "day") => parts.find((entry) => entry.type === type)?.value ?? "";
  return `${part("year")}-${part("month")}-${part("day")}`;
}

function formatDate(value: string): string {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return value;
  return new Intl.DateTimeFormat("ar-EG", {
    timeZone: "Africa/Cairo",
    dateStyle: "full",
  }).format(date);
}

function formatDateTime(value: string): string {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "—";
  return new Intl.DateTimeFormat("ar-EG", {
    timeZone: "Africa/Cairo",
    dateStyle: "medium",
    timeStyle: "short",
  }).format(date);
}

function number(value: number): string {
  return value.toLocaleString("ar-EG", { maximumFractionDigits: 2 });
}

function csvCell(value: string | number): string {
  const text = String(value);
  return `"${text.replaceAll('"', '""')}"`;
}

function escapeHtml(value: string | number): string {
  return String(value).replace(/[&<>"']/g, (character) => ({
    "&": "&amp;",
    "<": "&lt;",
    ">": "&gt;",
    '"': "&quot;",
    "'": "&#39;",
  })[character] ?? character);
}

function buildDemandPrintHtml(report: ReportResponse, days: OrderDemandReport["days"]): string {
  const selectedOrderCount = days.reduce((sum, day) => sum + day.orderCount, 0);
  const selectedWeightKg = days.reduce((sum, day) => sum + day.totalWeightKg, 0);
  const selectedUnits = days.reduce((sum, day) => sum + day.totalUnits, 0);
  const selectedPackages = days.reduce((sum, day) => sum + day.totalPackages, 0);
  const statusLabel = STATUS_OPTIONS.find((option) => option.value === report.filters.status)?.label ?? report.filters.status;
  const dateRange = days.length === 1 ? days[0].date : `${report.filters.startDate ?? "البداية"} — ${report.filters.endDate ?? "النهاية"}`;
  const daySections = days.map((day) => {
    const groups = groupLines(day.lines);
    const productRows = groups.flatMap((group) => group.lines.map((line) => `
      <tr>
        <td><strong>${escapeHtml(line.productNameAr)}</strong></td>
        <td>${escapeHtml(line.variantAr || "—")}</td>
        <td class="num">${line.packages ? escapeHtml(number(line.packages)) : "—"}</td>
        <td class="num">${line.units ? `${escapeHtml(number(line.units))} ${escapeHtml(line.unitLabelAr)}` : "—"}</td>
        <td class="num">${line.weightUnknown ? `غير مكتمل · المعروف ${escapeHtml(number(line.weightKg))} كجم` : line.weightKg ? `${escapeHtml(number(line.weightKg))} كجم` : "—"}</td>
        <td class="num">${escapeHtml(number(line.ordersCount))}</td>
        <td>${line.fromBundles ? "مباشر + باقات" : "مباشر"}</td>
      </tr>`)).join("");
    const unresolved = day.unresolvedBundles.length ? `
      <div class="warning"><strong>باقات تحتاج مراجعة:</strong> ${day.unresolvedBundles.map((bundle) => `${escapeHtml(bundle.orderNumber)} — ${escapeHtml(bundle.bundleNameAr)} (${escapeHtml(bundle.variantAr)})`).join(" · ")}</div>` : "";
    return `
      <section class="day">
        <div class="day-head">
          <div><p class="eyebrow">حصر يومي</p><h2>${escapeHtml(formatDate(`${day.date}T12:00:00`))}</h2><p class="muted">${escapeHtml(day.date)}</p></div>
          <div class="day-totals"><span><b>${escapeHtml(number(day.orderCount))}</b> فاتورة</span><span><b>${escapeHtml(number(day.totalWeightKg))}</b> كجم</span><span><b>${escapeHtml(number(groups.length))}</b> صنف</span></div>
        </div>
        <div class="invoice-list"><strong>أرقام الفواتير:</strong> ${day.invoiceNumbers.map((numberValue) => `<span class="invoice">${escapeHtml(numberValue)}</span>`).join(" ") || "—"}</div>
        ${unresolved}
        ${productRows ? `<table><thead><tr><th>الصنف</th><th>التقطيع / المقاس</th><th>العبوات</th><th>الوحدات</th><th>الوزن المطلوب</th><th>عدد الفواتير</th><th>المصدر</th></tr></thead><tbody>${productRows}</tbody></table>` : `<p class="empty">لا توجد أصناف مسجلة لهذا اليوم.</p>`}
      </section>`;
  }).join("");

  return `<!doctype html>
<html lang="ar" dir="rtl"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>حصر التجهيز ${escapeHtml(dateRange)}</title>
<style>
@page{size:A4;margin:14mm}*{box-sizing:border-box}body{margin:0;background:#fff;color:#1d261f;font-family:Arial,"Noto Naskh Arabic",Tahoma,sans-serif;font-size:11px;line-height:1.65}header{border-bottom:2px solid #7a8a48;padding-bottom:14px;margin-bottom:18px}.brand{color:#718044;font-size:10px;font-weight:700;letter-spacing:.08em}.title{font-size:24px;margin:4px 0 3px}.muted{color:#6d756e;margin:0}.meta{display:flex;gap:18px;flex-wrap:wrap;margin-top:10px;color:#4b554d}.summary{display:grid;grid-template-columns:repeat(4,1fr);gap:8px;margin:14px 0}.metric{border:1px solid #d9ded8;border-radius:8px;padding:8px}.metric span{display:block;color:#727a73;font-size:9px}.metric strong{display:block;font-size:14px;margin-top:3px}.day{margin-top:16px}.day+.day{break-before:page}.day-head{display:flex;align-items:flex-end;justify-content:space-between;gap:16px;border-bottom:1px solid #d9ded8;padding-bottom:9px}.eyebrow{color:#718044;font-weight:700;font-size:9px;margin:0}.day h2{font-size:17px;margin:2px 0}.day-totals{display:flex;gap:12px;flex-wrap:wrap;color:#5d665f}.day-totals b{color:#1d261f}.invoice-list{margin:10px 0;line-height:2}.invoice{display:inline-block;border:1px solid #d9ded8;border-radius:99px;padding:0 8px;margin:2px;font-family:Arial,sans-serif;font-size:10px;direction:ltr}.warning{background:#fff7e5;border:1px solid #e6c97f;border-radius:6px;color:#694c12;padding:8px;margin:8px 0}table{border-collapse:collapse;width:100%;margin-top:8px}th,td{border:1px solid #d9ded8;padding:6px 7px;text-align:right;vertical-align:top}th{background:#f2f4ef;font-weight:700;color:#4d584e}tr{break-inside:avoid}.num{white-space:nowrap;text-align:center;font-variant-numeric:tabular-nums}.empty{padding:20px;text-align:center;color:#687168}.foot{margin-top:24px;padding-top:8px;border-top:1px solid #d9ded8;color:#7a827a;font-size:9px;text-align:center}.disclaimer{color:#667060;font-size:9px;margin-top:12px}@media print{body{-webkit-print-color-adjust:exact;print-color-adjust:exact}.day-head,table thead{break-after:avoid}.foot{position:fixed;bottom:-8mm;left:0;right:0}}
</style></head><body>
<header><div class="brand">HAPPY FARM · المزرعة السعيدة</div><h1 class="title">حصر التجهيز اليومي</h1><p class="muted">تقرير الأصناف والفواتير للفترة المحددة</p><div class="meta"><span><strong>الفترة:</strong> ${escapeHtml(dateRange)}</span><span><strong>حالة الطلبات:</strong> ${escapeHtml(statusLabel)}</span><span><strong>تاريخ الاستخراج:</strong> ${escapeHtml(new Intl.DateTimeFormat("ar-EG", { timeZone: "Africa/Cairo", dateStyle: "medium", timeStyle: "short" }).format(new Date()))}</span></div></header>
<div class="summary"><div class="metric"><span>عدد الفواتير</span><strong>${escapeHtml(number(selectedOrderCount))}</strong></div><div class="metric"><span>أيام بها طلبات</span><strong>${escapeHtml(number(days.length))}</strong></div><div class="metric"><span>إجمالي الوزن</span><strong>${escapeHtml(number(selectedWeightKg))} كجم</strong></div><div class="metric"><span>الوحدات والعبوات</span><strong>${escapeHtml(number(selectedUnits))} وحدة · ${escapeHtml(number(selectedPackages))} عبوة</strong></div></div>
${daySections}
<p class="disclaimer">هذا الحصر أداة تجهيز ومراجعة فقط، ولا يخصم تلقائياً من المخزون. راجع الباقات التي تظهر عليها علامة «تحتاج مراجعة» قبل اعتماد الكميات.</p><footer class="foot">المزرعة السعيدة · نسخة داخلية للتجهيز · جميع الأوقات بتوقيت القاهرة</footer>
<script>window.addEventListener('load',function(){setTimeout(function(){window.focus();window.print()},350)})</script></body></html>`;
}

function groupLines(lines: DemandLine[]) {
  const grouped = new Map<string, DemandLine[]>();
  for (const line of lines) {
    const key = `${line.productId}::${line.productNameAr}`;
    grouped.set(key, [...(grouped.get(key) ?? []), line]);
  }
  return [...grouped.entries()].map(([key, groupLines]) => ({
    key,
    name: groupLines[0].productNameAr,
    lines: groupLines,
  }));
}

export function InventoryDemandPanel() {
  const today = useMemo(() => todayCairo(), []);
  const [status, setStatus] = useState<DemandStatusFilter>("open");
  const [startDate, setStartDate] = useState(today);
  const [endDate, setEndDate] = useState(today);
  const [report, setReport] = useState<ReportResponse | null>(null);
  const [selectedInvoiceNumber, setSelectedInvoiceNumber] = useState<string | null>(null);
  const [selectedInvoice, setSelectedInvoice] = useState<OrderRecord | null>(null);
  const [invoiceLoading, setInvoiceLoading] = useState(false);
  const [invoiceError, setInvoiceError] = useState<string | null>(null);
  const invoiceRequest = useRef<AbortController | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [printError, setPrintError] = useState<string | null>(null);
  const reportMatchesFilters = Boolean(
    report &&
    report.filters.status === status &&
    report.filters.startDate === (startDate || null) &&
    report.filters.endDate === (endDate || null)
  );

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
    void loadReport({ status: "open", startDate: today, endDate: today });
  }, [loadReport, today]);

  useEffect(() => () => invoiceRequest.current?.abort(), []);

  const openInvoice = async (orderNumber: string) => {
    invoiceRequest.current?.abort();
    const controller = new AbortController();
    invoiceRequest.current = controller;
    setSelectedInvoiceNumber(orderNumber);
    setSelectedInvoice(null);
    setInvoiceError(null);
    setInvoiceLoading(true);
    try {
      const response = await fetch(`/api/admin/orders/${encodeURIComponent(orderNumber)}`, {
        cache: "no-store",
        signal: controller.signal,
      });
      const data = await response.json() as { order?: OrderRecord; error?: string };
      if (!response.ok || !data.order) throw new Error("تعذر تحميل تفاصيل الفاتورة.");
      setSelectedInvoice(data.order);
    } catch (cause) {
      if (!controller.signal.aborted) {
        setInvoiceError(cause instanceof Error ? cause.message : "تعذر تحميل الفاتورة.");
      }
    } finally {
      if (!controller.signal.aborted) setInvoiceLoading(false);
    }
  };

  const closeInvoice = () => {
    invoiceRequest.current?.abort();
    invoiceRequest.current = null;
    setSelectedInvoiceNumber(null);
    setSelectedInvoice(null);
    setInvoiceError(null);
    setInvoiceLoading(false);
  };

  const exportPdf = (days?: OrderDemandReport["days"]) => {
    if (!report) return;
    const selectedDays = days ?? report.days;
    if (selectedDays.length === 0) return;
    setPrintError(null);
    const printWindow = window.open("", "_blank");
    if (!printWindow) {
      setPrintError("اسمح بفتح نافذة جديدة من المتصفح لإعداد ملف PDF.");
      return;
    }
    printWindow.opener = null;
    printWindow.document.open();
    printWindow.document.write(buildDemandPrintHtml(report, selectedDays));
    printWindow.document.close();
  };

  const exportCsv = () => {
    if (!report) return;
    const rows: Array<Array<string | number>> = [
      ["التاريخ", "عدد الفواتير", "أرقام الفواتير", "الصنف", "التقطيع / المقاس", "عبوات", "وحدات", "وحدة البيع", "الوزن المطلوب بالكجم", "عدد الفواتير للصنف", "المصدر"],
    ];
    for (const day of report.days) {
      for (const line of day.lines) {
        rows.push([
          day.date,
          day.orderCount,
          day.invoiceNumbers.join("; "),
          line.productNameAr,
          line.variantAr,
          number(line.packages),
          number(line.units),
          line.unitLabelAr,
          line.weightUnknown ? `غير محدد؛ المعروف ${number(line.weightKg)}` : number(line.weightKg),
          number(line.ordersCount),
          line.fromBundles ? "يشمل الباقات" : "مباشر",
        ]);
      }
      for (const bundle of day.unresolvedBundles) {
        rows.push([
          day.date,
          day.orderCount,
          day.invoiceNumbers.join("; "),
          bundle.bundleNameAr,
          bundle.variantAr,
          "",
          number(bundle.quantity),
          "باقة غير مفصلة",
          "",
          "",
          `طلب ${bundle.orderNumber}`,
        ]);
      }
    }
    const csv = `\uFEFF${rows.map((row) => row.map(csvCell).join(",")).join("\r\n")}`;
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const anchor = document.createElement("a");
    anchor.href = url;
    anchor.download = `happy-farm-daily-demand-${report.filters.startDate ?? "start"}-${report.filters.endDate ?? "end"}.csv`;
    anchor.click();
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
  };

  return (
    <section className="mt-8 rounded-card border border-border-hairline bg-surface p-5 sm:p-8">
      <div className="flex flex-col justify-between gap-4 border-b border-border-hairline pb-5 sm:flex-row sm:items-end">
        <div>
          <p className="text-xs font-semibold text-accent">التجهيز وتوفير المنتجات</p>
          <h2 className="mt-1 flex items-center gap-2 font-serif text-2xl font-bold text-ink">
            <ClipboardList className="h-6 w-6 text-accent" />
            الحصر اليومي للأصناف والفواتير
          </h2>
          <p className="mt-1 max-w-3xl text-xs leading-6 text-ink-secondary">
            يعرض كل يوم منفصلًا: إجمالي الفواتير وأرقامها واحتياج كل صنف، مع فتح تفاصيل الفاتورة عند الضغط على رقمها. مكونات الباقات تُفكّ إلى الأصناف المحددة فيها.
          </p>
        </div>
        {report && (
          <div className="flex flex-wrap gap-2">
            <button type="button" onClick={() => exportPdf()} disabled={loading || !reportMatchesFilters || report.days.length === 0} className="inline-flex min-h-[42px] items-center justify-center gap-2 rounded-xl bg-ink px-4 text-xs font-bold text-canvas transition-colors hover:bg-ink/90 disabled:opacity-40">
              <Printer className="h-4 w-4" /> طباعة / حفظ PDF
            </button>
            <button type="button" onClick={exportCsv} disabled={loading || !reportMatchesFilters || report.days.length === 0} className="inline-flex min-h-[42px] items-center justify-center gap-2 rounded-xl border border-border-hairline px-4 text-xs font-semibold text-ink hover:border-ink/40 disabled:opacity-40">
              <Download className="h-4 w-4" /> تنزيل CSV
            </button>
          </div>
        )}
      </div>

      {report && <p className="mt-2 text-[10px] text-ink-muted">يفتح زر PDF نافذة الطباعة؛ اختر «حفظ كملف PDF» لتنزيله.</p>}
      {printError && <p role="alert" className="mt-3 rounded-lg border border-oxblood/30 bg-oxblood/5 px-3 py-2 text-xs text-oxblood">{printError}</p>}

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

      {report && !reportMatchesFilters && (
        <p className="mt-4 rounded-xl border border-accent/30 bg-accent/5 px-4 py-3 text-xs text-ink-secondary">غيّرت معايير الحصر؛ اضغط «تحديث الحصر» أولاً حتى تُصدّر نفس النطاق الذي اخترته.</p>
      )}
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
            <Summary label="الأيام التي بها فواتير" value={number(report.days.length)} />
            <Summary label="إجمالي الوزن للفترة" value={`${number(report.totalWeightKg)} كجم`} />
            <Summary label="الوحدات والعبوات للفترة" value={`${number(report.totalUnits)} وحدة · ${number(report.totalPackages)} عبوة`} />
          </div>

          {report.unresolvedBundles.length > 0 && (
            <div role="alert" className="mt-4 rounded-xl border border-amber-500/40 bg-amber-50 px-4 py-3 text-xs leading-5 text-amber-900">
              <strong>مراجعة لازمة:</strong> تعذّر تحديد مقاس {report.unresolvedBundles.length.toLocaleString("ar-EG")} باقة من وصف الفاتورة؛ لن تُوزّع مكوناتها حتى لا يظهر حصر ناقص بصمت. ستظهر أرقام الطلبات في اليوم المعني.
            </div>
          )}

          {loading && <p className="mt-4 text-center text-xs text-ink-muted">جارٍ تحديث البيانات…</p>}
          {report.days.length === 0 ? (
            <div className="mt-5 rounded-xl border border-dashed border-border-hairline p-8 text-center text-sm text-ink-muted">لا توجد فواتير في الفترة أو الحالة المحددة.</div>
          ) : (
            <div className="mt-5 space-y-5">
              {report.days.map((day) => (
                <DailyDemandCard key={day.date} day={day} pdfEnabled={!loading && reportMatchesFilters} onSelectInvoice={(orderNumber) => void openInvoice(orderNumber)} onExportPdf={(selectedDay) => exportPdf([selectedDay])} />
              ))}
            </div>
          )}
        </>
      )}

      {selectedInvoiceNumber && (
        <InvoiceDetails
          invoice={selectedInvoice}
          invoiceNumber={selectedInvoiceNumber}
          loading={invoiceLoading}
          error={invoiceError}
          onClose={closeInvoice}
        />
      )}
    </section>
  );
}

function DailyDemandCard({ day, pdfEnabled, onSelectInvoice, onExportPdf }: { day: OrderDemandReport["days"][number]; pdfEnabled: boolean; onSelectInvoice: (orderNumber: string) => void; onExportPdf: (day: OrderDemandReport["days"][number]) => void }) {
  const groups = groupLines(day.lines);
  return (
    <section className="overflow-hidden rounded-2xl border border-border-hairline">
      <header className="flex flex-col justify-between gap-3 bg-subtle p-4 sm:flex-row sm:items-center sm:p-5">
        <div>
          <h3 className="font-serif text-lg font-bold text-ink">{formatDate(`${day.date}T12:00:00`)} <span className="text-xs font-medium text-ink-muted">({day.date})</span></h3>
          <div className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-xs text-ink-secondary">
            <span><strong className="tabular-price text-ink">{number(day.orderCount)}</strong> فاتورة</span>
            <span><strong className="tabular-price text-ink">{number(groups.length)}</strong> صنف</span>
            <span><strong className="tabular-price text-ink">{number(day.totalWeightKg)} كجم</strong> وزن مطلوب</span>
            {day.totalUnits > 0 && <span>{number(day.totalUnits)} وحدة</span>}
            {day.totalPackages > 0 && <span>{number(day.totalPackages)} عبوة</span>}
          </div>
        </div>
        <button type="button" onClick={() => onExportPdf(day)} disabled={!pdfEnabled} className="inline-flex min-h-9 shrink-0 items-center justify-center gap-2 self-start rounded-lg border border-border-hairline bg-surface px-3.5 text-[11px] font-semibold text-ink transition-colors hover:border-accent/60 disabled:cursor-not-allowed disabled:opacity-40 sm:self-auto">
          <FileText className="h-4 w-4 text-accent" /> PDF هذا اليوم
        </button>
      </header>

      <div className="border-b border-border-hairline p-4 sm:p-5">
        <p className="mb-2 text-xs font-bold text-ink">أرقام الفواتير — اضغط لفتح التفاصيل</p>
        <div className="flex flex-wrap gap-2">
          {day.invoiceNumbers.map((orderNumber) => (
            <button key={orderNumber} type="button" onClick={() => onSelectInvoice(orderNumber)} className="rounded-full border border-border-hairline bg-canvas px-3 py-1.5 font-mono text-xs font-bold text-accent transition-colors hover:border-accent hover:bg-accent/10" title={`فتح تفاصيل فاتورة ${orderNumber}`}>
              {orderNumber}
            </button>
          ))}
        </div>
      </div>

      {day.unresolvedBundles.length > 0 && (
        <div role="alert" className="border-b border-amber-500/30 bg-amber-50 px-4 py-3 text-xs text-amber-900">
          باقات تحتاج مراجعة: {day.unresolvedBundles.map((bundle) => `${bundle.orderNumber} (${bundle.bundleNameAr} — ${bundle.variantAr})`).join("، ")}
        </div>
      )}

      {groups.length > 0 ? <DemandProductGroups groups={groups} /> : <p className="p-5 text-center text-xs text-ink-muted">لا توجد أصناف في فواتير هذا اليوم.</p>}
    </section>
  );
}

function DemandProductGroups({ groups }: { groups: ReturnType<typeof groupLines> }) {
  return (
    <div className="space-y-4 p-4 sm:p-5">
      {groups.map((group) => {
        const totalKg = group.lines.reduce((sum, line) => sum + line.weightKg, 0);
        const totalUnits = group.lines.reduce((sum, line) => sum + line.units, 0);
        const totalPackages = group.lines.reduce((sum, line) => sum + line.packages, 0);
        return (
          <article key={group.key} className="overflow-hidden rounded-xl border border-border-hairline">
            <div className="flex flex-col justify-between gap-2 bg-canvas px-4 py-3 sm:flex-row sm:items-center">
              <h4 className="font-serif text-sm font-bold text-ink">{group.name}</h4>
              <div className="flex flex-wrap gap-x-4 gap-y-1 text-xs text-ink-secondary">
                {totalKg > 0 && <span className="tabular-price font-bold">{number(totalKg)} كجم مطلوب</span>}
                {totalUnits > 0 && <span>{number(totalUnits)} وحدة</span>}
                {totalPackages > 0 && <span>{number(totalPackages)} عبوة</span>}
              </div>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full min-w-[760px] text-right text-xs">
                <thead className="bg-subtle text-ink-muted">
                  <tr>
                    <th className="px-4 py-2.5 font-semibold">التقطيع / المقاس</th>
                    <th className="px-4 py-2.5 font-semibold">عدد العبوات</th>
                    <th className="px-4 py-2.5 font-semibold">الوحدات</th>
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
                      <td className="tabular-price px-4 py-3 text-ink">{line.units ? `${number(line.units)} ${line.unitLabelAr}` : "—"}</td>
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
  );
}

function InvoiceDetails({
  invoice,
  invoiceNumber,
  loading,
  error,
  onClose,
}: {
  invoice: OrderRecord | null;
  invoiceNumber: string;
  loading: boolean;
  error: string | null;
  onClose: () => void;
}) {
  return (
    <div role="presentation" onMouseDown={(event) => { if (event.target === event.currentTarget) onClose(); }} className="fixed inset-0 z-[100] flex items-center justify-center bg-ink/60 p-3 sm:p-6">
      <section role="dialog" aria-modal="true" aria-labelledby="invoice-detail-title" className="max-h-[92vh] w-full max-w-2xl overflow-y-auto rounded-2xl border border-border-hairline bg-surface p-5 shadow-2xl sm:p-7">
        <div className="flex items-start justify-between gap-4 border-b border-border-hairline pb-4">
          <div>
            <p className="text-xs font-semibold text-accent">تفاصيل الفاتورة</p>
            <h3 id="invoice-detail-title" className="mt-1 font-mono text-xl font-bold text-ink">#{invoice?.orderNumber ?? invoiceNumber}</h3>
            {invoice && <p className="mt-1 text-xs text-ink-muted">{formatDateTime(invoice.createdAt)}</p>}
          </div>
          <button type="button" onClick={onClose} aria-label="إغلاق تفاصيل الفاتورة" className="rounded-full border border-border-hairline p-2 text-ink-muted hover:text-ink"><X className="h-4 w-4" /></button>
        </div>

        {loading ? (
          <p className="py-12 text-center text-sm text-ink-muted">جارٍ تحميل تفاصيل الفاتورة…</p>
        ) : error ? (
          <p role="alert" className="mt-4 rounded-lg border border-oxblood/30 bg-oxblood/5 p-4 text-sm text-oxblood">{error}</p>
        ) : invoice ? (
          <>
            <div className="mt-4 grid gap-3 sm:grid-cols-2">
              <Detail label="العميل" value={invoice.customerName} />
              <Detail label="رقم الهاتف" value={invoice.phone} direction="ltr" />
              {invoice.secondaryPhone && <Detail label="هاتف إضافي" value={invoice.secondaryPhone} direction="ltr" />}
              <Detail label="حالة الطلب" value={STATUS_LABELS[invoice.status]} />
              <Detail label="طريقة الدفع" value={invoice.paymentLabelAr} />
              <Detail label="المنطقة" value={invoice.zoneNameAr} />
              <div className="sm:col-span-2"><Detail label="عنوان التوصيل" value={invoice.address} /></div>
              {invoice.locationUrl && <a href={invoice.locationUrl} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1.5 text-xs font-semibold text-accent underline underline-offset-2"><MapPin className="h-3.5 w-3.5" /> فتح موقع التوصيل على الخريطة</a>}
            </div>

            <div className="mt-5">
              <h4 className="border-b border-border-hairline pb-2 text-sm font-bold text-ink">الأصناف</h4>
              <div className="mt-2 divide-y divide-border-hairline">
                {invoice.items.map((item, index) => (
                  <div key={`${invoice.orderNumber}-${index}`} className="flex items-start justify-between gap-3 py-3 text-xs">
                    <div className="min-w-0">
                      <p className="font-semibold text-ink">{item.nameAr} <span className="font-normal text-ink-muted">× {number(item.quantity)}</span></p>
                      <p className="mt-0.5 text-ink-muted">{item.variantSummaryAr}</p>
                      {item.butcherNote && <p className="mt-1 text-oxblood">ملاحظة التقطيع: {item.butcherNote}</p>}
                    </div>
                    <span className="shrink-0 tabular-price font-semibold text-ink">{item.unitPriceEgp === null ? "حسب سعر اليوم" : formatEGP(item.unitPriceEgp * item.quantity)}</span>
                  </div>
                ))}
              </div>
            </div>

            <div className="mt-3 space-y-2 border-t border-border-hairline pt-3 text-xs">
              <Money label="المجموع الفرعي" amount={invoice.subtotalEgp} />
              <Money label="التوصيل" amount={invoice.deliveryFeeEgp} />
              <div className="flex items-center justify-between border-t border-border-hairline pt-2 text-sm font-bold text-ink"><span>الإجمالي</span><span className="tabular-price">{formatEGP(invoice.totalEgp)}</span></div>
              {invoice.notes && <p className="rounded-lg bg-subtle p-3 text-ink-secondary">ملاحظة العميل: {invoice.notes}</p>}
            </div>
          </>
        ) : null}
      </section>
    </div>
  );
}

function Detail({ label, value, direction }: { label: string; value: string; direction?: "ltr" }) {
  return <div className="min-w-0 rounded-lg border border-border-hairline bg-canvas p-3"><p className="text-[10px] text-ink-muted">{label}</p><p dir={direction} className="mt-1 break-words text-xs font-semibold text-ink">{value || "—"}</p></div>;
}

function Money({ label, amount }: { label: string; amount: number }) {
  return <div className="flex items-center justify-between text-ink-secondary"><span>{label}</span><span className="tabular-price">{formatEGP(amount)}</span></div>;
}

function Summary({ label, value }: { label: string; value: string }) {
  return <div className="rounded-xl border border-border-hairline bg-canvas p-4"><p className="text-[11px] text-ink-muted">{label}</p><p className="mt-1 font-serif text-xl font-bold text-ink">{value}</p></div>;
}
