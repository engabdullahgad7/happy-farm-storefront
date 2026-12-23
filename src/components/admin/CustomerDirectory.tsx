"use client";

import { useEffect, useState } from "react";
import { ChevronLeft, ChevronRight, RefreshCw, Search, UserRound, X } from "lucide-react";
import { formatEGP } from "@/lib/format";
import type { CustomerProfile, CustomerSummary } from "@/types/customer";
import type { OrderStatus } from "@/types/store";

const PAGE_SIZE = 50;
const STATUS_LABELS: Record<OrderStatus, string> = {
  pending_confirmation: "بانتظار التأكيد",
  confirmed: "مؤكّد",
  preparing: "قيد التجهيز والتقطيع",
  delivered: "تم التوصيل",
};

function formatDate(value: string): string {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "—";
  return new Intl.DateTimeFormat("ar-EG", {
    dateStyle: "medium",
    timeStyle: "short",
  }).format(date);
}

export function CustomerDirectory() {
  const [customers, setCustomers] = useState<CustomerSummary[]>([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [searchInput, setSearchInput] = useState("");
  const [search, setSearch] = useState("");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [selectedPhone, setSelectedPhone] = useState<string | null>(null);
  const [profile, setProfile] = useState<CustomerProfile | null>(null);
  const [profileLoading, setProfileLoading] = useState(false);
  const [refreshKey, setRefreshKey] = useState(0);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      setPage(1);
      setSearch(searchInput.trim());
    }, 250);
    return () => window.clearTimeout(timer);
  }, [searchInput]);

  useEffect(() => {
    let cancelled = false;
    const load = async () => {
      setLoading(true);
      setError(null);
      try {
        const params = new URLSearchParams({ page: String(page) });
        if (search) params.set("q", search);
        const response = await fetch(`/api/admin/customers?${params}`, { cache: "no-store" });
        const data = await response.json() as {
          customers?: CustomerSummary[];
          total?: number;
          error?: string;
        };
        if (!response.ok) {
          if (data.error === "database_required") {
            throw new Error("لا يمكن عرض دليل العملاء قبل ربط قاعدة بيانات دائمة.");
          }
          throw new Error("تعذر تحميل العملاء. حدّث الصفحة أو تحقق من اتصال قاعدة البيانات.");
        }
        if (!cancelled) {
          setCustomers(Array.isArray(data.customers) ? data.customers : []);
          setTotal(Number(data.total ?? 0));
        }
      } catch (cause) {
        if (!cancelled) {
          setCustomers([]);
          setTotal(0);
          setError(cause instanceof Error ? cause.message : "تعذر تحميل دليل العملاء.");
        }
      } finally {
        if (!cancelled) setLoading(false);
      }
    };
    void load();
    return () => { cancelled = true; };
  }, [page, search, refreshKey]);

  useEffect(() => {
    if (!selectedPhone) {
      setProfile(null);
      return;
    }
    let cancelled = false;
    const load = async () => {
      setProfileLoading(true);
      setProfile(null);
      try {
        const params = new URLSearchParams({ phone: selectedPhone });
        const response = await fetch(`/api/admin/customers?${params}`, { cache: "no-store" });
        const data = await response.json() as CustomerProfile & { error?: string };
        if (!response.ok) throw new Error("تعذر تحميل ملف العميل وسجل فواتيره.");
        if (!cancelled) setProfile(data);
      } catch (cause) {
        if (!cancelled) setError(cause instanceof Error ? cause.message : "تعذر تحميل ملف العميل.");
      } finally {
        if (!cancelled) setProfileLoading(false);
      }
    };
    void load();
    return () => { cancelled = true; };
  }, [selectedPhone]);

  const pageCount = Math.max(1, Math.ceil(total / PAGE_SIZE));

  return (
    <section className="mt-8 rounded-card border border-border-hairline bg-surface p-5 sm:p-8">
      <div className="flex flex-col justify-between gap-4 border-b border-border-hairline pb-5 sm:flex-row sm:items-end">
        <div>
          <p className="text-xs font-semibold text-accent">إدارة علاقات العملاء</p>
          <h2 className="mt-1 font-serif text-2xl font-bold text-ink">ملفات العملاء والفواتير</h2>
          <p className="mt-1 max-w-2xl text-xs leading-6 text-ink-secondary">
            البحث برقم الموبايل أو الاسم، ثم فتح الملف لمراجعة بيانات التواصل وسجل كل الطلبات والفواتير المحفوظة.
          </p>
        </div>
        <button
          type="button"
          onClick={() => { setPage(1); setRefreshKey((value) => value + 1); }}
          className="inline-flex min-h-[40px] items-center justify-center gap-2 rounded-full border border-border-hairline px-4 text-xs font-semibold text-ink hover:border-ink/40"
        >
          <RefreshCw className="h-3.5 w-3.5" /> تحديث
        </button>
      </div>

      <label className="relative mt-5 block max-w-xl">
        <Search className="pointer-events-none absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-muted" />
        <input
          value={searchInput}
          onChange={(event) => setSearchInput(event.target.value)}
          type="search"
          dir="auto"
          placeholder="ابحث بالاسم أو رقم الموبايل"
          className="h-11 w-full rounded-xl border border-border-hairline bg-canvas pr-10 pl-4 text-sm text-ink outline-none focus:border-accent"
        />
      </label>

      {error && (
        <div role="alert" className="mt-4 rounded-xl border border-oxblood/30 bg-oxblood/5 px-4 py-3 text-sm text-oxblood">
          {error}
        </div>
      )}

      <div className="mt-5 grid gap-5 xl:grid-cols-[minmax(300px,0.85fr)_minmax(0,1.4fr)]">
        <div className="min-w-0">
          <div className="mb-3 flex items-center justify-between text-xs text-ink-muted">
            <span>العملاء المسجلون</span>
            <span className="tabular-price">{total.toLocaleString("ar-EG")}</span>
          </div>

          {loading ? (
            <div className="rounded-xl border border-border-hairline bg-canvas p-7 text-center text-sm text-ink-muted">جارٍ تحميل العملاء…</div>
          ) : customers.length === 0 ? (
            <div className="rounded-xl border border-dashed border-border-hairline bg-canvas p-7 text-center text-sm text-ink-muted">
              {error ? "تحقق من اتصال قاعدة البيانات ثم أعد المحاولة." : "لا يوجد عملاء مطابقون للبحث."}
            </div>
          ) : (
            <div className="divide-y divide-border-hairline overflow-hidden rounded-xl border border-border-hairline">
              {customers.map((customer) => (
                <button
                  key={customer.phone}
                  type="button"
                  onClick={() => { setSelectedPhone(customer.phone); setError(null); }}
                  aria-pressed={selectedPhone === customer.phone}
                  className={`block w-full px-4 py-3 text-right transition-colors hover:bg-subtle ${selectedPhone === customer.phone ? "bg-accent/10" : "bg-canvas"}`}
                >
                  <span className="flex items-center justify-between gap-3">
                    <span className="min-w-0">
                      <span className="block truncate text-sm font-bold text-ink">{customer.name}</span>
                      <span dir="ltr" className="mt-1 block text-right text-xs text-ink-muted">{customer.phone}</span>
                    </span>
                    <span className="shrink-0 text-left">
                      <span className="block tabular-price text-xs font-bold text-ink">{formatEGP(customer.lifetimeEgp)}</span>
                      <span className="mt-1 block text-[11px] text-ink-muted">{customer.ordersCount.toLocaleString("ar-EG")} طلب</span>
                    </span>
                  </span>
                  <span className="mt-2 block text-[11px] text-ink-muted">آخر طلب/نشاط: {formatDate(customer.lastSeenAt)}</span>
                </button>
              ))}
            </div>
          )}

          {pageCount > 1 && (
            <div className="mt-3 flex items-center justify-between rounded-xl border border-border-hairline bg-canvas px-3 py-2">
              <button
                type="button"
                disabled={page <= 1 || loading}
                onClick={() => setPage((current) => Math.max(1, current - 1))}
                className="inline-flex min-h-[36px] items-center gap-1 rounded-full px-3 text-xs font-semibold text-ink disabled:opacity-40"
              ><ChevronRight className="h-4 w-4" /> السابق</button>
              <span className="text-xs text-ink-muted">صفحة {page.toLocaleString("ar-EG")} من {pageCount.toLocaleString("ar-EG")}</span>
              <button
                type="button"
                disabled={page >= pageCount || loading}
                onClick={() => setPage((current) => Math.min(pageCount, current + 1))}
                className="inline-flex min-h-[36px] items-center gap-1 rounded-full px-3 text-xs font-semibold text-ink disabled:opacity-40"
              >التالي <ChevronLeft className="h-4 w-4" /></button>
            </div>
          )}
        </div>

        <div className="min-w-0">
          {!selectedPhone ? (
            <div className="flex min-h-56 flex-col items-center justify-center rounded-xl border border-dashed border-border-hairline bg-canvas p-8 text-center">
              <UserRound className="h-8 w-8 text-accent" />
              <p className="mt-3 text-sm font-semibold text-ink">اختر عميلاً لعرض ملفه</p>
              <p className="mt-1 text-xs text-ink-muted">ستظهر هنا بياناته وسجل فواتيره كاملة.</p>
            </div>
          ) : profileLoading ? (
            <div className="rounded-xl border border-border-hairline bg-canvas p-8 text-center text-sm text-ink-muted">جارٍ تحميل الملف…</div>
          ) : profile ? (
            <CustomerProfilePanel profile={profile} onClose={() => setSelectedPhone(null)} />
          ) : (
            <div className="rounded-xl border border-border-hairline bg-canvas p-8 text-center text-sm text-ink-muted">
              تعذر تحميل ملف العميل.
            </div>
          )}
        </div>
      </div>
    </section>
  );
}

function CustomerProfilePanel({ profile, onClose }: { profile: CustomerProfile; onClose: () => void }) {
  const { customer, orders } = profile;
  return (
    <div className="rounded-xl border border-border-hairline bg-canvas p-4 sm:p-5">
      <div className="flex items-start justify-between gap-3 border-b border-border-hairline pb-4">
        <div className="min-w-0">
          <p className="text-xs font-semibold text-accent">ملف العميل</p>
          <h3 className="mt-1 truncate font-serif text-xl font-bold text-ink">{customer.name}</h3>
          <a dir="ltr" href={`tel:${customer.phone}`} className="mt-1 inline-block text-sm text-ink-secondary underline decoration-border-hairline underline-offset-4">{customer.phone}</a>
        </div>
        <button type="button" onClick={onClose} aria-label="إغلاق ملف العميل" className="rounded-full border border-border-hairline p-2 text-ink-muted hover:text-ink">
          <X className="h-4 w-4" />
        </button>
      </div>

      <div className="mt-4 grid grid-cols-2 gap-2 sm:grid-cols-4">
        <Metric label="عدد الطلبات" value={customer.ordersCount.toLocaleString("ar-EG")} />
        <Metric label="إجمالي الإنفاق" value={formatEGP(customer.lifetimeEgp)} />
        <Metric label="أول طلب" value={formatDate(customer.firstSeenAt)} />
        <Metric label="آخر طلب" value={formatDate(customer.lastSeenAt)} />
      </div>

      <div className="mt-4 rounded-xl border border-border-hairline bg-surface p-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h4 className="text-sm font-bold text-ink">نشاط الزيارة بموافقة العميل</h4>
          <span className="text-[11px] text-ink-muted">
            {profile.activity.consentedSessions.toLocaleString("ar-EG")} جلسة مسموح بربطها
          </span>
        </div>
        <p className="mt-1 text-[11px] text-ink-muted">
          آخر زيارة مسجلة: {profile.activity.lastVisitedAt ? formatDate(profile.activity.lastVisitedAt) : "لا توجد زيارة مرتبطة"}
        </p>
        {profile.activity.recentSearches.length > 0 && (
          <div className="mt-3 space-y-2 border-t border-border-hairline pt-3">
            <p className="text-[11px] font-semibold text-ink-secondary">أحدث عمليات البحث المسجلة</p>
            {profile.activity.recentSearches.map((search, index) => (
              <div key={`${search.createdAt}-${index}`} className="flex flex-wrap items-center justify-between gap-2 text-xs">
                <span className="text-ink">«{search.query}»</span>
                <span className="text-[10px] text-ink-muted">
                  {search.results === null ? "" : `${search.results.toLocaleString("ar-EG")} نتيجة · `}{formatDate(search.createdAt)}
                </span>
              </div>
            ))}
          </div>
        )}
      </div>

      <div className="mt-5 flex items-center justify-between border-b border-border-hairline pb-2">
        <h4 className="text-sm font-bold text-ink">سجل الفواتير والطلبات</h4>
        <span className="rounded-full border border-border-hairline px-2.5 py-1 text-[11px] text-ink-muted">{orders.length.toLocaleString("ar-EG")} فاتورة</span>
      </div>

      {orders.length === 0 ? (
        <p className="py-6 text-center text-sm text-ink-muted">لا توجد طلبات محفوظة لهذا العميل.</p>
      ) : (
        <div className="mt-3 max-h-[70vh] space-y-3 overflow-y-auto pr-1">
          {orders.map((order) => (
            <article key={order.orderNumber} className="rounded-xl border border-border-hairline bg-surface p-4">
              <div className="flex flex-wrap items-start justify-between gap-2 border-b border-border-hairline pb-3">
                <div>
                  <p className="font-mono text-sm font-bold text-ink">#{order.orderNumber}</p>
                  <p className="mt-1 text-[11px] text-ink-muted">{formatDate(order.createdAt)}</p>
                </div>
                <div className="text-left">
                  <p className="tabular-price text-sm font-bold text-ink">{formatEGP(order.totalEgp)}</p>
                  <p className="mt-1 rounded-full border border-border-hairline px-2 py-0.5 text-center text-[10px] text-ink-secondary">{STATUS_LABELS[order.status]}</p>
                </div>
              </div>

              <div className="mt-3 space-y-2">
                {order.items.map((item, index) => (
                  <div key={`${order.orderNumber}-${index}`} className="flex items-start justify-between gap-3 text-xs">
                    <span className="min-w-0 text-ink-secondary">{item.nameAr} <span className="text-ink-muted">× {item.quantity}</span><span className="block text-[10px] text-ink-muted">{item.variantSummaryAr}</span></span>
                    <span className="shrink-0 tabular-price text-ink">
                      {item.unitPriceEgp === null ? "حسب سعر اليوم" : formatEGP(item.unitPriceEgp * item.quantity)}
                    </span>
                  </div>
                ))}
              </div>

              <dl className="mt-3 grid grid-cols-2 gap-x-3 gap-y-2 border-t border-border-hairline pt-3 text-[11px]">
                <div><dt className="text-ink-muted">الهاتف</dt><dd dir="ltr" className="mt-0.5 text-right text-ink-secondary">{order.phone}</dd></div>
                {order.secondaryPhone && <div><dt className="text-ink-muted">هاتف إضافي</dt><dd dir="ltr" className="mt-0.5 text-right text-ink-secondary">{order.secondaryPhone}</dd></div>}
                <div><dt className="text-ink-muted">طريقة الدفع</dt><dd className="mt-0.5 text-ink-secondary">{order.paymentLabelAr}</dd></div>
                <div><dt className="text-ink-muted">المنطقة</dt><dd className="mt-0.5 text-ink-secondary">{order.zoneNameAr}</dd></div>
                <div className="col-span-2"><dt className="text-ink-muted">العنوان</dt><dd className="mt-0.5 break-words text-ink-secondary">{order.address}</dd></div>
                {order.locationUrl && <div className="col-span-2"><dt className="text-ink-muted">موقع التوصيل</dt><dd className="mt-0.5"><a href={order.locationUrl} target="_blank" rel="noreferrer" className="text-accent underline underline-offset-2">فتح الموقع على الخريطة</a></dd></div>}
                {order.notes && <div className="col-span-2"><dt className="text-ink-muted">ملاحظات العميل</dt><dd className="mt-0.5 break-words text-ink-secondary">{order.notes}</dd></div>}
                <div><dt className="text-ink-muted">التوصيل</dt><dd className="mt-0.5 text-ink-secondary">{formatEGP(order.deliveryFeeEgp)}</dd></div>
                {order.deliverySlotAr && <div><dt className="text-ink-muted">موعد/نوع التوصيل</dt><dd className="mt-0.5 text-ink-secondary">{order.deliverySlotAr}</dd></div>}
              </dl>
            </article>
          ))}
        </div>
      )}
    </div>
  );
}

function Metric({ label, value }: { label: string; value: string }) {
  return (
    <div className="min-w-0 rounded-lg border border-border-hairline bg-surface p-3">
      <p className="text-[10px] text-ink-muted">{label}</p>
      <p className="mt-1 truncate text-xs font-bold text-ink">{value}</p>
    </div>
  );
}
