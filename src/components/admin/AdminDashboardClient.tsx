"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import {
  Check,
  ClipboardList,
  Home,
  Database,
  ExternalLink,
  Lock,
  LogOut,
  Package,
  RefreshCw,
  Save,
  Search,
  ShieldCheck,
  ShoppingBag,
  Sparkles,
  Trash2,
  Users,
} from "lucide-react";
import type { CategoryMeta } from "@/data/products";
import type { OrderRecord, OrderStatus, Product } from "@/types/store";
import { applyProductOverrides } from "@/services/productOverrides";
import { saveCatalog, savePoultryBoard } from "@/lib/adminCatalogClient";
import {
  deleteAllOrders,
  deleteOrder,
  getOrders,
  updateOrderStatus,
} from "@/services/orders";
import { buildWhatsAppUrl, formatEGP } from "@/lib/format";
import { Button } from "@/components/ui/Button";
import { CustomerDirectory } from "@/components/admin/CustomerDirectory";
import { InventoryDemandPanel } from "@/components/admin/InventoryDemandPanel";

interface AdminDashboardClientProps {
  categories: CategoryMeta[];
  initialProducts: Product[];
  /**
   * Whether orders are backed by Postgres. Computed on the server and passed
   * in — importing the db layer here pulled `pg` into the browser bundle and
   * broke the build (tls/crypto/fs are not available client-side).
   */
  dbEnabled: boolean;
}

type AdminTab = "overview" | "poultry" | "orders" | "customers" | "demand" | "catalog" | "privacy";

const ADMIN_NAV_GROUPS: { label: string; tabs: { id: AdminTab; label: string; description: string; icon: typeof Home }[] }[] = [
  {
    label: "مركز العمل",
    tabs: [
      { id: "overview", label: "الرئيسية", description: "ملخص سريع وروابط أقسامك", icon: Home },
      { id: "orders", label: "الطلبات", description: "متابعة الطلبات الواردة", icon: ShoppingBag },
      { id: "demand", label: "حصر التجهيز", description: "تجميع احتياج كل يوم", icon: ClipboardList },
    ],
  },
  {
    label: "إدارة المتجر",
    tabs: [
      { id: "poultry", label: "أسعار اليوم", description: "تحديث بورصة الدواجن", icon: Sparkles },
      { id: "catalog", label: "الأصناف والأسعار", description: "إدارة المنيو والتوفر", icon: Package },
    ],
  },
  {
    label: "العملاء والبيانات",
    tabs: [
      { id: "customers", label: "العملاء", description: "الملفات وسجل الطلبات", icon: Users },
      { id: "privacy", label: "الخصوصية", description: "طلبات البيانات والحقوق", icon: ShieldCheck },
    ],
  },
];

const ADMIN_TAB_IDS = new Set<AdminTab>(["overview", "poultry", "orders", "customers", "demand", "catalog", "privacy"]);

const ORDER_STATUS_META: Record<
  OrderStatus,
  { labelAr: string; badgeClass: string }
> = {
  pending_confirmation: {
    labelAr: "بانتظار التأكيد",
    badgeClass: "border-accent/50 bg-accent/15 text-ink",
  },
  confirmed: {
    labelAr: "مؤكّد",
    badgeClass: "border-ink/30 bg-subtle text-ink",
  },
  preparing: {
    labelAr: "قيد التجهيز والتقطيع",
    badgeClass: "border-oxblood/40 bg-oxblood/10 text-oxblood",
  },
  delivered: {
    labelAr: "تم التوصيل",
    badgeClass: "border-border-hairline bg-subtle text-ink-muted",
  },
};

export function AdminDashboardClient({
  categories,
  initialProducts,
  dbEnabled,
}: AdminDashboardClientProps) {

  const [mounted, setMounted] = useState(false);
  const [authenticated, setAuthenticated] = useState(false);
  const [password, setPassword] = useState("");
  const [authError, setAuthError] = useState<string | null>(null);
  const [authLoading, setAuthLoading] = useState(false);
  const [locked, setLocked] = useState<{
    terminal: boolean;
    seconds: number;
    name?: string;
    phone?: string;
    whatsapp?: string;
  } | null>(null);

  const [activeTab, setActiveTab] = useState<AdminTab>("overview");
  const [products, setProducts] = useState<Product[]>(initialProducts);
  const [orders, setOrders] = useState<OrderRecord[]>([]);
  const [ordersPage, setOrdersPage] = useState(1);
  const [ordersTotal, setOrdersTotal] = useState(0);
  const [ordersTotalRevenueEgp, setOrdersTotalRevenueEgp] = useState(0);
  const [catalogQuery, setCatalogQuery] = useState("");
  const [toast, setToast] = useState<string | null>(null);

  // Fast-edit draft states
  const [poultryDrafts, setPoultryDrafts] = useState<
    Record<string, { priceText: string; inStock: boolean }>
  >({});
  const [catalogPriceDrafts, setCatalogPriceDrafts] = useState<
    Record<string, string>
  >({});
  const [savingPoultry, setSavingPoultry] = useState(false);
  const [savingProductId, setSavingProductId] = useState<string | null>(null);
  // Order cleanup: two-step confirmation, because a deleted order is gone.
  const [pendingDelete, setPendingDelete] = useState<string | "all" | null>(null);
  const [deletingOrder, setDeletingOrder] = useState(false);

  const loadOrders = useCallback(async (page: number) => {
    const result = await getOrders(page);
    setOrders(result.orders);
    setOrdersTotal(result.total);
    setOrdersTotalRevenueEgp(result.totalRevenueEgp);
    setOrdersPage(result.page);
  }, []);

  const handleDeleteOrder = async (orderNumber: string) => {
    if (pendingDelete !== orderNumber) {
      setPendingDelete(orderNumber);
      return;
    }
    setDeletingOrder(true);
    const removedOrder = orders.find((order) => order.orderNumber === orderNumber);
    const result = await deleteOrder(orderNumber);
    setOrders((current) => current.filter((o) => o.orderNumber !== orderNumber));
    if (result.local || result.server) {
      setOrdersTotal((current) => Math.max(0, current - 1));
      if (removedOrder) setOrdersTotalRevenueEgp((current) => Math.max(0, current - removedOrder.totalEgp));
    }
    setPendingDelete(null);
    setDeletingOrder(false);
    showToast(
      result.server
        ? "تم حذف الطلب من هذا الجهاز ومن السجل المركزي."
        : "تم حذف الطلب من هذا الجهاز. السجل المركزي غير مربوط حالياً."
    );
  };

  const handleDeleteAllOrders = async () => {
    if (pendingDelete !== "all") {
      setPendingDelete("all");
      return;
    }
    setDeletingOrder(true);
    const result = await deleteAllOrders();
    setOrders([]);
    setOrdersTotal(0);
    setOrdersTotalRevenueEgp(0);
    setPendingDelete(null);
    setDeletingOrder(false);
    showToast(
      result.server
        ? `تم حذف ${result.local} طلباً من هذا الجهاز ومن السجل المركزي.`
        : `تم حذف ${result.local} طلباً من هذا الجهاز. السجل المركزي غير مربوط حالياً.`
    );
  };

  const showToast = (msg: string) => {
    setToast(msg);
    setTimeout(() => setToast(null), 3000);
  };

  useEffect(() => {
    try {
      const rememberedTab = window.localStorage.getItem("happy-farm-admin:last-tab");
      if (rememberedTab && ADMIN_TAB_IDS.has(rememberedTab as AdminTab)) {
        setActiveTab(rememberedTab as AdminTab);
      }
    } catch {
      // Continue with the overview if browser storage is unavailable.
    }
    setMounted(true);

    const checkSession = async () => {
      try {
        const res = await fetch("/api/admin/auth", { cache: "no-store" });
        const data = await res.json() as { authenticated?: boolean };
        if (res.ok && data.authenticated) setAuthenticated(true);
      } catch { /* Stay locked */ }
    };
    checkSession();
  }, []);

  // Keep the manager's place between visits to the dashboard.
  useEffect(() => {
    if (!mounted || !authenticated) return;
    try {
      window.localStorage.setItem("happy-farm-admin:last-tab", activeTab);
    } catch {
      // Navigation still works when browser storage is unavailable.
    }
  }, [activeTab, authenticated, mounted]);

  // Load merged products + orders once authenticated
  useEffect(() => {
    if (!mounted || !authenticated) return;

    const merged = initialProducts;
    setProducts(merged);

    const pDrafts: Record<string, { priceText: string; inStock: boolean }> = {};
    const cDrafts: Record<string, string> = {};
    merged.forEach((p) => {
      cDrafts[p.id] = p.priceEgp !== null ? String(p.priceEgp) : "";
      if (p.pricingMode === "daily_market_rate" || p.category === "dairy") {
        pDrafts[p.id] = {
          priceText: p.priceEgp !== null ? String(p.priceEgp) : "",
          inStock: p.inStock,
        };
      }
    });
    setPoultryDrafts(pDrafts);
    setCatalogPriceDrafts(cDrafts);

    void loadOrders(1);
  }, [mounted, authenticated, initialProducts, loadOrders]);

  const poultryProducts = useMemo(
    () =>
      products.filter(
        (p) => p.category === "dairy" && p.pricingMode === "daily_market_rate"
      ),
    [products]
  );

  const filteredCatalog = useMemo(() => {
    const q = catalogQuery.trim().toLowerCase();
    if (!q) return products;
    return products.filter(
      (p) =>
        p.nameAr.toLowerCase().includes(q) ||
        (p.nameEn && p.nameEn.toLowerCase().includes(q))
    );
  }, [products, catalogQuery]);

  const categoryTitleMap = useMemo(
    () => new Map(categories.map((c) => [c.id, c.titleAr])),
    [categories]
  );

  const inStockCount = useMemo(
    () => products.filter((p) => p.inStock).length,
    [products]
  );

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setAuthError(null);
    setAuthLoading(true);

    try {
      const res = await fetch("/api/admin/auth", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ password }),
      });
      if (!res.ok) {
        const data = (await res.json().catch(() => ({}))) as {
          error?: string;
          retryAfterSeconds?: number;
          locked?: boolean;
          terminal?: boolean;
          support?: { name: string; phone: string; whatsapp: string } | null;
        };
        setAuthError(data.error || "بيانات الدخول غير صحيحة.");
        if (data.locked) {
          setLocked({
            terminal: Boolean(data.terminal),
            seconds: data.retryAfterSeconds ?? 30,
            name: data.support?.name,
            phone: data.support?.phone,
            whatsapp: data.support?.whatsapp,
          });
        }
        return;
      }
      setPassword("");
      setAuthenticated(true);
    } catch {
      setAuthError("تعذّر التحقق من بيانات الدخول حالياً.");
    } finally {
      setAuthLoading(false);
    }
  };

  const handleLogout = async () => {
    await fetch("/api/admin/auth", { method: "DELETE" }).catch(() => {});
    setAuthenticated(false);
  };

  const handleSavePoultryBoard = async () => {
    setSavingPoultry(true);
    try {
      const hasInvalidPrice = poultryProducts.some((product) => {
        const text = poultryDrafts[product.id]?.priceText.trim() ?? "";
        return text !== "" && (!Number.isFinite(Number(text)) || Number(text) <= 0);
      });
      if (hasInvalidPrice) {
        showToast("راجع أسعار الدواجن؛ لازم تكون أرقام صحيحة وأكبر من صفر.");
        return;
      }
      const updates = poultryProducts.map((p) => {
        const draft = poultryDrafts[p.id];
        const parsed =
          draft && draft.priceText.trim() !== ""
            ? Number(draft.priceText.trim())
            : null;
        return {
          id: p.id,
          priceEgp:
            parsed !== null && !Number.isNaN(parsed) && parsed > 0
              ? Math.round(parsed)
              : null,
          inStock: draft ? draft.inStock : p.inStock,
        };
      });

      const result = await savePoultryBoard(updates);
      const refreshed = applyProductOverrides(
        products,
        Object.fromEntries(updates.map((item) => [item.id, { ...item, updatedAt: new Date().toISOString() }]))
      );
      setProducts(refreshed);
      showToast(`تم حفظ أسعار ${result.count} أصناف دواجن في قاعدة البيانات.`);
    } catch (error) {
      console.error("[admin] poultry catalog save failed", error);
      showToast(error instanceof Error && error.message === "database_not_configured"
        ? "الحفظ الدائم مش متاح: لازم ربط قاعدة البيانات الأول. ما اتحفظش أي سعر."
        : "ماقدرناش نحفظ الأسعار. ما اتحفظش التعديل؛ جرّب تاني.");
    } finally {
      setSavingPoultry(false);
    }
  };

  const handleSaveCatalogItem = async (product: Product, nextInStock?: boolean) => {
    setSavingProductId(product.id);
    try {
      const rawText = catalogPriceDrafts[product.id] ?? "";
      const parsed = rawText.trim() === "" ? null : Number(rawText.trim());
      if (parsed !== null && (!Number.isFinite(parsed) || parsed <= 0)) {
        showToast("اكتب سعر صحيح أكبر من صفر، أو سيب الخانة فاضية.");
        return;
      }
      const validPrice = parsed !== null ? Math.round(parsed) : null;
      const finalStock =
        typeof nextInStock === "boolean" ? nextInStock : product.inStock;

      await saveCatalog({
        kind: "product",
        productId: product.id,
        priceEgp: validPrice,
        inStock: finalStock,
      });
      const refreshed = applyProductOverrides(products, {
        [product.id]: { priceEgp: validPrice, inStock: finalStock, updatedAt: new Date().toISOString() },
      });
      setProducts(refreshed);
      showToast(`تم حفظ تحديث "${product.nameAr}" في قاعدة البيانات.`);
    } catch (error) {
      console.error("[admin] catalog item save failed", error);
      showToast(error instanceof Error && error.message === "database_not_configured"
        ? "الحفظ الدائم مش متاح: لازم ربط قاعدة البيانات الأول. ما اتحفظش السعر."
        : "ماقدرناش نحفظ السعر. ما اتحفظش التعديل؛ جرّب تاني.");
    } finally {
      setSavingProductId(null);
    }
  };

  const handleStatusChange = async (orderNumber: string, status: OrderStatus) => {
    try {
      await updateOrderStatus(orderNumber, status);
      setOrders((prev) =>
        prev.map((o) => (o.orderNumber === orderNumber ? { ...o, status } : o))
      );
      showToast(`تم حفظ حالة الطلب ${orderNumber} في السجل المركزي.`);
    } catch {
      showToast("تعذر حفظ الحالة مركزياً. لم يتم اعتماد التغيير.");
    }
  };

  if (!mounted) {
    return (
      <div className="mx-auto max-w-5xl px-4 py-20 text-center text-sm text-ink-muted">
        جارٍ تحميل لوحة الإدارة...
      </div>
    );
  }

  // Protected Login Gate
  if (!authenticated) {
    return (
      <div className="mx-auto max-w-md px-4 py-16 sm:px-6 sm:py-24">
        <div className="rounded-card border border-border-hairline bg-surface p-7 sm:p-9">
          <div className="flex flex-col items-center text-center">
            <div className="flex h-12 w-12 items-center justify-center rounded-full border border-border-hairline bg-subtle text-accent">
              <Lock className="h-5 w-5" />
            </div>
            <p className="mt-4 text-xs font-semibold tracking-wider text-accent">
              إدارة المزرعة السعيدة — HAPPY FARM
            </p>
            <h1 className="mt-1 font-serif text-2xl font-bold text-ink">
              تسجيل الدخول للوحة التحكم
            </h1>
            <p className="mt-2 text-xs leading-relaxed text-ink-secondary">
              منطقة محمية خاصة بإدارة المزرعة السعيدة. أدخل كلمة المرور.
            </p>
          </div>

          {locked ? (
            <div className="mt-6 space-y-4">
              <div className="rounded-xl border border-oxblood/40 bg-oxblood/10 px-4 py-3">
                <p className="flex items-center gap-2 text-sm font-bold text-oxblood">
                  <Lock className="h-4 w-4" />
                  {locked.terminal ? "تم إغلاق الصفحة للأمان" : "تم إيقاف المحاولات مؤقتاً"}
                </p>
                <p className="mt-2 text-xs leading-relaxed text-ink-secondary">
                  {locked.terminal
                    ? "تكررت محاولات الدخول الخاطئة، فأُغلقت هذه الصفحة حمايةً لبيانات المزرعة. لا يمكن فتحها مرة أخرى إلا بالرجوع لمصمم ومطور الموقع."
                    : `انتظر ${locked.seconds >= 60 ? `${Math.ceil(locked.seconds / 60)} دقيقة` : `${locked.seconds} ثانية`} ثم أعد المحاولة.`}
                </p>
              </div>

              {locked.terminal && (
                <>
                  <p className="text-center text-xs font-semibold text-ink">
                    {locked.name || "المهندس عبدالله جاد"}
                  </p>
                  <a
                    href={`https://wa.me/${locked.whatsapp || "201153079081"}?text=${encodeURIComponent(
                      "السلام عليكم، لوحة تحكم المزرعة السعيدة اتقفلت وأحتاج فتحها."
                    )}`}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="flex h-11 w-full items-center justify-center gap-2 rounded-xl bg-accent text-sm font-bold text-canvas transition-opacity hover:opacity-90"
                  >
                    تواصل على واتساب — {locked.phone || "01153079081"}
                  </a>
                  <a
                    href={`tel:+${locked.whatsapp || "201153079081"}`}
                    className="flex h-11 w-full items-center justify-center gap-2 rounded-xl border border-border-hairline bg-surface text-sm font-semibold text-ink"
                  >
                    اتصال مباشر — {locked.phone || "01153079081"}
                  </a>
                </>
              )}

              {!locked.terminal && (
                <Button
                  type="button"
                  size="lg"
                  className="w-full"
                  onClick={() => {
                    setLocked(null);
                    setAuthError(null);
                  }}
                >
                  فهمت، سأحاول بعد انتهاء المدة
                </Button>
              )}

              <Link
                href="/"
                className="block text-center text-xs font-semibold text-ink-muted underline decoration-border-hairline underline-offset-4 hover:text-accent"
              >
                الرجوع إلى الموقع
              </Link>
            </div>
          ) : (
          <form onSubmit={handleLogin} className="mt-6 space-y-4">

            <div>
              <label
                htmlFor="admin-password"
                className="block text-xs font-semibold text-ink-secondary"
              >
                كلمة المرور
              </label>
              <input
                id="admin-password"
                type="password"
                required
                autoComplete="current-password"
                dir="ltr"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="••••••••"
                className="mt-1.5 h-11 w-full rounded-xl border border-border-hairline bg-canvas px-4 text-sm text-ink focus:border-accent focus:outline-none"
              />
            </div>

            {authError && (
              <p className="rounded-xl border border-oxblood/40 bg-oxblood/10 px-3.5 py-2.5 text-xs font-medium text-oxblood">
                {authError}
              </p>
            )}

            <Button
              type="submit"
              size="lg"
              disabled={authLoading}
              className="w-full"
            >
              {authLoading ? "جارٍ التحقق..." : "دخول لوحة الإدارة"}
            </Button>
          </form>
          )}
        </div>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-6xl px-4 pb-24 pt-8 sm:px-6 sm:pt-12">
      {/* Toast Notification */}
      {toast && (
        <div
          role="status"
          className="fixed bottom-5 left-1/2 z-50 flex -translate-x-1/2 items-center gap-2 rounded-full border border-accent bg-ink px-5 py-2.5 text-xs font-semibold text-canvas shadow-xl"
        >
          <Check className="h-4 w-4 text-accent" />
          <span>{toast}</span>
        </div>
      )}

      {/* Top Admin Header */}
      <div className="flex flex-col justify-between gap-4 border-b border-border-hairline pb-6 sm:flex-row sm:items-end">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <span className="inline-flex items-center gap-1.5 rounded-full border border-border-hairline bg-subtle px-3 py-1 text-[11px] font-semibold text-ink">
              <Database className="h-3.5 w-3.5 text-accent" />
              <span>
                {dbEnabled
                  ? "متصل بقاعدة البيانات — الطلبات محفوظة دائماً"
                  : "تحذير: الطلبات تُحفظ مؤقتاً حتى ربط قاعدة البيانات"}
              </span>
            </span>
          </div>
          <h1 className="mt-3 font-serif text-3xl font-bold text-ink sm:text-4xl">
            لوحة إدارة المزرعة السعيدة
          </h1>
          <p className="mt-1 text-sm text-ink-secondary">
            حدّث بورصة الدواجن في 10 ثوانٍ، راقب الطلبات الواردة، وتابع أسعار
            الـ 38 صنفاً من مكان واحد.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <Button href="/shop" variant="outline" size="sm">
            <ExternalLink className="h-3.5 w-3.5" />
            <span>عرض المتجر</span>
          </Button>
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={handleLogout}
          >
            <LogOut className="h-3.5 w-3.5" />
            <span>تسجيل الخروج</span>
          </Button>
        </div>
      </div>

      {/* KPI Strip */}
      <div className="mt-6 grid gap-4 sm:grid-cols-3">
        <div className="rounded-card border border-border-hairline bg-surface p-5">
          <p className="text-xs text-ink-muted">الطلبات المسجّلة</p>
          <p className="tabular-price mt-1 font-serif text-3xl font-bold text-ink">
            {ordersTotal}
          </p>
        </div>
        <div className="rounded-card border border-border-hairline bg-surface p-5">
          <p className="text-xs text-ink-muted">إجمالي قيمة الطلبات</p>
          <p className="tabular-price mt-1 font-serif text-3xl font-bold text-ink">
            {formatEGP(ordersTotalRevenueEgp)}
          </p>
        </div>
        <div className="rounded-card border border-border-hairline bg-surface p-5">
          <p className="text-xs text-ink-muted">الأصناف المتوفرة حالياً</p>
          <p className="tabular-price mt-1 font-serif text-3xl font-bold text-ink">
            {inStockCount} / {products.length}
          </p>
        </div>
      </div>

      {/* Workspace: simple grouped navigation that adapts to desktop and mobile */}
      <div className="mt-7 grid min-w-0 gap-5 lg:grid-cols-[220px_minmax(0,1fr)] lg:items-start">
        <nav
          role="tablist"
          aria-label="أقسام لوحة الإدارة"
          className="sticky top-0 z-30 -mx-4 flex gap-2 overflow-x-auto border-y border-border-hairline bg-canvas/95 px-4 py-2 backdrop-blur-sm sm:-mx-6 sm:px-6 lg:static lg:mx-0 lg:block lg:space-y-5 lg:overflow-visible lg:rounded-2xl lg:border lg:bg-surface lg:p-3 lg:shadow-sm"
        >
          {ADMIN_NAV_GROUPS.map((group) => (
            <div key={group.label} className="contents lg:block">
              <p className="hidden px-3 pb-1 text-[10px] font-bold tracking-wide text-ink-muted lg:block">{group.label}</p>
              <div className="flex shrink-0 gap-2 lg:flex-col">
                {group.tabs.map(({ id, label, description, icon: Icon }) => {
                  const count = id === "orders" ? ordersTotal : id === "catalog" ? products.length : null;
                  return (
                    <button
                      key={id}
                      id={`tab-${id}`}
                      type="button"
                      role="tab"
                      aria-controls={`panel-${id}`}
                      aria-selected={activeTab === id}
                      aria-label={description}
                      onClick={() => setActiveTab(id)}
                      className={`group inline-flex min-h-10 shrink-0 items-center gap-2 rounded-full border px-3.5 text-xs font-semibold transition-all duration-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent lg:min-h-[54px] lg:w-full lg:justify-start lg:rounded-xl lg:px-3 ${
                        activeTab === id
                          ? "border-accent bg-accent text-accent-foreground shadow-sm lg:shadow-none"
                          : "border-border-hairline bg-surface text-ink-secondary hover:border-accent/60 hover:bg-subtle hover:text-ink lg:border-transparent lg:bg-transparent"
                      }`}
                    >
                      <span className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-full lg:h-9 lg:w-9 ${activeTab === id ? "bg-canvas/20" : "bg-subtle text-accent group-hover:bg-accent/10"}`}>
                        <Icon className="h-4 w-4" />
                      </span>
                      <span className="whitespace-nowrap text-right lg:min-w-0 lg:flex-1 lg:whitespace-normal">
                        <span className="block">{label}</span>
                        <span className={`hidden pt-0.5 text-[10px] font-normal lg:block ${activeTab === id ? "text-accent-foreground/75" : "text-ink-muted"}`}>{description}</span>
                      </span>
                      {count !== null && <span className={`hidden rounded-full px-2 py-0.5 text-[10px] tabular-price lg:inline-flex ${activeTab === id ? "bg-canvas/20" : "bg-subtle text-ink-muted"}`}>{count.toLocaleString("ar-EG")}</span>}
                    </button>
                  );
                })}
              </div>
            </div>
          ))}
        </nav>

        <main
          id={`panel-${activeTab}`}
          role="tabpanel"
          aria-labelledby={`tab-${activeTab}`}
          tabIndex={0}
          className="min-w-0 space-y-5 focus-visible:outline-none"
        >
          {activeTab === "overview" && (
            <section className="space-y-5">
              <div className="relative overflow-hidden rounded-2xl border border-border-hairline bg-gradient-to-br from-ink to-ink/90 p-5 text-canvas shadow-sm sm:p-7">
                <div className="pointer-events-none absolute -left-8 -top-12 h-44 w-44 rounded-full border border-canvas/10" />
                <div className="pointer-events-none absolute -left-2 -top-6 h-32 w-32 rounded-full border border-canvas/10" />
                <div className="relative flex flex-col justify-between gap-5 sm:flex-row sm:items-end">
                  <div>
                    <p className="text-xs font-semibold text-accent">مركز إدارة المزرعة</p>
                    <h2 className="mt-1 font-serif text-2xl font-bold sm:text-3xl">أهلاً بك، يومك مرتب من هنا</h2>
                    <p className="mt-2 text-xs text-canvas/70">
                      {new Intl.DateTimeFormat("ar-EG", { weekday: "long", day: "numeric", month: "long", timeZone: "Africa/Cairo" }).format(new Date())}
                      <span className="mx-2">·</span>
                      اختَر مهمة وابدأ مباشرة.
                    </p>
                  </div>
                  <button type="button" onClick={() => setActiveTab("orders")} className="inline-flex min-h-11 items-center justify-center gap-2 rounded-xl bg-accent px-4 text-xs font-bold text-ink transition-transform duration-200 hover:-translate-y-0.5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-canvas">
                    <ShoppingBag className="h-4 w-4" />
                    مراجعة الطلبات
                    <span className="rounded-full bg-ink/10 px-2 py-0.5 tabular-price">{ordersTotal.toLocaleString("ar-EG")}</span>
                  </button>
                </div>
              </div>

              <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
                {[
                  { id: "orders" as const, icon: ShoppingBag, title: "الطلبات الواردة", hint: "راجع الحالات وتواصل مع العملاء", value: `${ordersTotal.toLocaleString("ar-EG")} طلب` },
                  { id: "poultry" as const, icon: Sparkles, title: "أسعار اليوم", hint: "حدّث أسعار الدواجن وتوفرها", value: "تحديث سريع" },
                  { id: "demand" as const, icon: ClipboardList, title: "حصر التجهيز", hint: "اعرف الأصناف المطلوبة لكل يوم", value: "الفواتير والتجميع" },
                  { id: "catalog" as const, icon: Package, title: "الأصناف والأسعار", hint: "ابحث وعدّل السعر أو التوفر", value: `${products.length.toLocaleString("ar-EG")} صنف` },
                  { id: "customers" as const, icon: Users, title: "دليل العملاء", hint: "ملفات العملاء وسجل فواتيرهم", value: "بحث سريع" },
                  { id: "privacy" as const, icon: ShieldCheck, title: "الخصوصية والبيانات", hint: "تابع طلبات التصدير والحذف", value: "مركز الخصوصية" },
                ].map(({ id, icon: Icon, title, hint, value }) => (
                  <button key={id} type="button" onClick={() => setActiveTab(id)} className="group flex min-h-[128px] flex-col justify-between rounded-2xl border border-border-hairline bg-surface p-4 text-right shadow-sm transition-all duration-200 hover:-translate-y-0.5 hover:border-accent/60 hover:shadow-md focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent sm:p-5">
                    <span className="flex w-full items-start justify-between gap-3">
                      <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-accent/10 text-accent transition-colors group-hover:bg-accent group-hover:text-ink"><Icon className="h-5 w-5" /></span>
                      <span className="text-[10px] font-semibold text-ink-muted">{value}</span>
                    </span>
                    <span className="mt-4 block">
                      <span className="block text-sm font-bold text-ink">{title}</span>
                      <span className="mt-1 block text-[11px] leading-relaxed text-ink-secondary">{hint}</span>
                    </span>
                  </button>
                ))}
              </div>

              <div className="rounded-2xl border border-border-hairline bg-surface p-4 sm:p-5">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <h3 className="font-serif text-lg font-bold text-ink">آخر الطلبات</h3>
                    <p className="mt-0.5 text-[11px] text-ink-muted">نظرة سريعة قبل الدخول إلى القائمة الكاملة</p>
                  </div>
                  <button type="button" onClick={() => setActiveTab("orders")} className="text-xs font-bold text-accent underline underline-offset-4">كل الطلبات ←</button>
                </div>
                {orders.slice(0, 4).length ? (
                  <div className="mt-3 divide-y divide-border-hairline">
                    {orders.slice(0, 4).map((order) => (
                      <button key={order.orderNumber} type="button" onClick={() => setActiveTab("orders")} className="flex w-full flex-wrap items-center justify-between gap-2 py-3 text-right transition-colors hover:bg-subtle/60">
                        <span className="min-w-0"><span className="block truncate text-xs font-bold text-ink">{order.customerName} <span className="font-mono text-accent">· {order.orderNumber}</span></span><span className="mt-1 block text-[10px] text-ink-muted">{ORDER_STATUS_META[order.status].labelAr}</span></span>
                        <span className="tabular-price text-xs font-bold text-ink">{formatEGP(order.totalEgp)}</span>
                      </button>
                    ))}
                  </div>
                ) : (
                  <p className="mt-3 rounded-xl bg-subtle px-4 py-5 text-center text-xs text-ink-muted">لا توجد طلبات مسجلة حتى الآن. ستظهر هنا فور وصول أول طلب.</p>
                )}
              </div>
            </section>
          )}

      {/* Customer directory and invoice history */}
      {activeTab === "customers" && <CustomerDirectory />}

      {/* Fulfillment demand aggregated from open or selected invoices */}
      {activeTab === "demand" && <InventoryDemandPanel />}

      {/* TAB 4: حقوق صاحب البيانات — البند ١٦ */}
      {activeTab === "privacy" && <CustomerPrivacyPanel />}

      {/* TAB 1: 10-Second Daily Poultry Board */}
      {activeTab === "poultry" && (
        <section className="rounded-card border border-border-hairline bg-surface p-5 sm:p-7">
          <div className="flex flex-col justify-between gap-4 border-b border-border-hairline pb-5 sm:flex-row sm:items-center">
            <div>
              <p className="text-xs font-semibold text-accent">
                تحديث صباحي في 10 ثوانٍ
              </p>
              <h2 className="mt-1 font-serif text-2xl font-bold text-ink">
                لوحة أسعار الدواجن الطازجة اليوم
              </h2>
              <p className="mt-1 text-xs text-ink-secondary">
                أدخل سعر الكيلو لكل صنف (أو اتركه فارغاً ليظهر في المتجر كـ
                &quot;حسب سعر بورصة اليوم&quot;).
              </p>
            </div>
            <Button
              type="button"
              size="lg"
              disabled={savingPoultry}
              onClick={handleSavePoultryBoard}
            >
              <Save className="h-4 w-4" />
              <span>
                {savingPoultry
                  ? "جارٍ الحفظ..."
                  : "حفظ ونشر أسعار الدواجن الآن"}
              </span>
            </Button>
          </div>

          <div className="mt-6 divide-y divide-border-hairline">
            {poultryProducts.map((item) => {
              const draft = poultryDrafts[item.id] ?? {
                priceText: item.priceEgp !== null ? String(item.priceEgp) : "",
                inStock: item.inStock,
              };
              return (
                <div
                  key={item.id}
                  className="flex flex-col justify-between gap-4 py-4 sm:flex-row sm:items-center"
                >
                  <div>
                    <p className="text-base font-bold text-ink">{item.nameAr}</p>
                    <p className="mt-0.5 text-xs text-ink-muted">
                      {item.shortDescAr}
                    </p>
                  </div>

                  <div className="flex flex-wrap items-center gap-3">
                    <div className="flex items-center gap-2">
                      <input
                        type="number"
                        min={0}
                        step={1}
                        dir="ltr"
                        aria-label={`سعر ${item.nameAr}`}
                        value={draft.priceText}
                        onChange={(e) =>
                          setPoultryDrafts((prev) => ({
                            ...prev,
                            [item.id]: { ...draft, priceText: e.target.value },
                          }))
                        }
                        placeholder="سعر اليوم"
                        className="tabular-price h-11 w-32 rounded-xl border border-border-hairline bg-canvas px-3 text-center text-sm font-bold text-ink placeholder:text-xs placeholder:font-normal placeholder:text-ink-muted focus:border-accent focus:outline-none"
                      />
                      <span className="text-xs text-ink-muted">ج.م / كجم</span>
                    </div>

                    <button
                      type="button"
                      onClick={() =>
                        setPoultryDrafts((prev) => ({
                          ...prev,
                          [item.id]: { ...draft, inStock: !draft.inStock },
                        }))
                      }
                      className={`h-10 rounded-full border px-4 text-xs font-semibold transition-colors ${
                        draft.inStock
                          ? "border-accent/50 bg-accent/15 text-ink"
                          : "border-border-hairline bg-subtle text-ink-muted"
                      }`}
                    >
                      {draft.inStock ? "متوفر اليوم" : "غير متوفر"}
                    </button>
                  </div>
                </div>
              );
            })}
          </div>

          <div className="mt-6 flex flex-wrap items-center justify-between gap-3 border-t border-border-hairline pt-5">
            <Link
              href="/shop?category=dairy"
              className="text-xs font-semibold text-accent underline underline-offset-4"
            >
              معاينة قسم الدواجن في المتجر الآن ←
            </Link>
            <Button
              type="button"
              size="md"
              disabled={savingPoultry}
              onClick={handleSavePoultryBoard}
            >
              <Save className="h-4 w-4" />
              <span>حفظ أسعار البورصة</span>
            </Button>
          </div>
        </section>
      )}

      {/* TAB 2: Orders Management */}
      {activeTab === "orders" && (
        <section className="space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="font-serif text-2xl font-bold text-ink">
              الطلبات الواردة ({ordersTotal.toLocaleString("ar-EG")})
            </h2>
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => void loadOrders(ordersPage)}
                className="inline-flex items-center gap-1.5 rounded-full border border-border-hairline bg-surface px-4 py-2 text-xs font-semibold text-ink hover:border-ink/40"
              >
                <RefreshCw className="h-3.5 w-3.5" />
                <span>تحديث</span>
              </button>
              {ordersTotal > 0 && (
                <button
                  type="button"
                  onClick={handleDeleteAllOrders}
                  onBlur={() => setPendingDelete(null)}
                  disabled={deletingOrder}
                  className={`inline-flex min-h-[36px] items-center gap-1.5 rounded-full border px-4 text-xs font-semibold transition-colors disabled:opacity-60 ${
                    pendingDelete === "all"
                      ? "border-red-600 bg-red-600 text-white"
                      : "border-red-500/40 bg-red-500/[0.08] text-red-600 hover:border-red-500"
                  }`}
                >
                  <Trash2 className="h-3.5 w-3.5" />
                  <span>
                    {pendingDelete === "all"
                      ? "اضغط مرة أخرى للتأكيد — حذف الكل"
                      : "حذف كل الطلبات"}
                  </span>
                </button>
              )}
            </div>
          </div>

          {/* Real orders only — no seeded demo rows, so the empty state matters. */}
          {orders.length === 0 && (
            <div className="rounded-card border border-dashed border-border-hairline bg-surface p-8 text-center">
              <p className="font-serif text-lg font-bold text-ink">
                لا توجد طلبات حتى الآن
              </p>
              <p className="mx-auto mt-1.5 max-w-sm text-[13px] leading-relaxed text-ink-secondary">
                كل طلب جديد من الموقع يظهر هنا فوراً برقم الطلب والتفاصيل. يمكنك أيضاً
                تحديث القائمة من زر «تحديث» بالأعلى.
              </p>
            </div>
          )}

          {orders.map((order) => {
            const statusInfo = ORDER_STATUS_META[order.status];
            const customerPhoneIntl = order.phone.startsWith("0")
              ? `2${order.phone}`
              : order.phone;
            const replyWa = buildWhatsAppUrl(
              `أهلاً أستاذ ${order.customerName}، معك فريق المزرعة السعيدة (HAPPY FARM) بخصوص طلبك رقم ${order.orderNumber} بإجمالي ${formatEGP(
                order.totalEgp
              )}.`,
              customerPhoneIntl
            );

            return (
              <article
                key={order.orderNumber}
                className="rounded-card border border-border-hairline bg-surface p-6"
              >
                <div className="flex flex-col justify-between gap-4 border-b border-border-hairline pb-4 sm:flex-row sm:items-center">
                  <div>
                    <div className="flex flex-wrap items-center gap-2.5">
                      <span className="tabular-price font-serif text-lg font-bold text-ink">
                        {order.orderNumber}
                      </span>
                      <span
                        className={`rounded-full border px-3 py-0.5 text-[11px] font-semibold ${statusInfo.badgeClass}`}
                      >
                        {statusInfo.labelAr}
                      </span>
                      <span className="rounded-full border border-border-hairline bg-subtle px-3 py-0.5 text-[11px] font-medium text-ink-secondary">
                        {order.paymentLabelAr}
                      </span>
                    </div>
                    <p className="mt-1.5 text-sm font-semibold text-ink">
                      {order.customerName} ·{" "}
                      <span className="tabular-price" dir="ltr">
                        {order.phone}
                      </span>
                    </p>
                    <p className="mt-0.5 text-xs text-ink-muted">
                      {order.zoneNameAr} — {order.address}
                    </p>
                    <p className="mt-0.5 text-xs text-ink-secondary">
                      العنوان: {order.address}
                    </p>
                  </div>

                  <div className="flex flex-wrap items-center gap-2.5">
                    <select
                      aria-label={`تغيير حالة الطلب ${order.orderNumber}`}
                      value={order.status}
                      onChange={(e) =>
                        handleStatusChange(
                          order.orderNumber,
                          e.target.value as OrderStatus
                        )
                      }
                      className="h-10 rounded-full border border-border-hairline bg-canvas px-4 text-xs font-semibold text-ink focus:border-accent focus:outline-none"
                    >
                      <option value="pending_confirmation">بانتظار التأكيد</option>
                      <option value="confirmed">مؤكّد</option>
                      <option value="preparing">قيد التجهيز والتقطيع</option>
                      <option value="delivered">تم التوصيل</option>
                    </select>

                    <Button
                      href={replyWa}
                      target="_blank"
                      rel="noopener noreferrer"
                      variant="outline"
                      size="sm"
                    >
                      واتساب العميل
                    </Button>

                    {/* Two-step delete: first tap arms it, second tap removes. */}
                    <button
                      type="button"
                      onClick={() => handleDeleteOrder(order.orderNumber)}
                      onBlur={() => setPendingDelete(null)}
                      disabled={deletingOrder}
                      aria-label={`حذف الطلب ${order.orderNumber}`}
                      className={`inline-flex min-h-[36px] items-center gap-1.5 rounded-full border px-4 text-xs font-semibold transition-colors disabled:opacity-60 ${
                        pendingDelete === order.orderNumber
                          ? "border-red-600 bg-red-600 text-white"
                          : "border-red-500/40 bg-red-500/[0.08] text-red-600 hover:border-red-500"
                      }`}
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                      <span>
                        {pendingDelete === order.orderNumber
                          ? "تأكيد الحذف"
                          : "حذف"}
                      </span>
                    </button>
                  </div>
                </div>

                {/* Order Items */}
                <div className="mt-4 space-y-2 text-xs">
                  {order.items.map((item, idx) => (
                    <div
                      key={`${order.orderNumber}-${idx}`}
                      className="flex items-center justify-between gap-3"
                    >
                      <span className="text-ink-secondary">
                        <strong className="text-ink">{item.nameAr}</strong> (
                        {item.variantSummaryAr}) × {item.quantity}
                      </span>
                      <span className="tabular-price font-semibold text-ink">
                        {item.unitPriceEgp !== null
                          ? formatEGP(item.unitPriceEgp * item.quantity)
                          : "بسعر اليوم"}
                      </span>
                    </div>
                  ))}
                  {order.notes && (
                    <p className="pt-1 text-xs text-oxblood">
                      ملاحظة العميل: {order.notes}
                    </p>
                  )}
                </div>

                <div className="mt-4 flex items-center justify-between border-t border-border-hairline pt-3">
                  <span className="text-xs text-ink-muted">
                    الشحن:{" "}
                    {order.deliveryFeeEgp === 0
                      ? "مجاني"
                      : formatEGP(order.deliveryFeeEgp)}
                  </span>
                  <span className="tabular-price font-serif text-xl font-bold text-ink">
                    الإجمالي: {formatEGP(order.totalEgp)}
                  </span>
                </div>
              </article>
            );
          })}

          {ordersTotal > 50 && (
            <div className="flex flex-wrap items-center justify-between gap-3 rounded-card border border-border-hairline bg-surface px-4 py-3">
              <p className="text-xs text-ink-muted">
                عرض {((ordersPage - 1) * 50 + 1).toLocaleString("ar-EG")}–{Math.min(ordersPage * 50, ordersTotal).toLocaleString("ar-EG")} من {ordersTotal.toLocaleString("ar-EG")} طلباً
              </p>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  disabled={ordersPage <= 1}
                  onClick={() => void loadOrders(ordersPage - 1)}
                  className="rounded-full border border-border-hairline px-3 py-2 text-xs font-semibold text-ink disabled:opacity-40"
                >السابق</button>
                <span className="text-xs text-ink-muted">{ordersPage.toLocaleString("ar-EG")} / {Math.ceil(ordersTotal / 50).toLocaleString("ar-EG")}</span>
                <button
                  type="button"
                  disabled={ordersPage >= Math.ceil(ordersTotal / 50)}
                  onClick={() => void loadOrders(ordersPage + 1)}
                  className="rounded-full border border-border-hairline px-3 py-2 text-xs font-semibold text-ink disabled:opacity-40"
                >التالي</button>
              </div>
            </div>
          )}
        </section>
      )}

      {/* TAB 3: Full 38-Item Catalog Price & Stock Manager */}
      {activeTab === "catalog" && (
        <section className="rounded-card border border-border-hairline bg-surface p-5 sm:p-6">
          <div className="flex flex-col justify-between gap-4 border-b border-border-hairline pb-5 sm:flex-row sm:items-center">
            <div>
              <h2 className="font-serif text-2xl font-bold text-ink">
                أسعار وتوفر المنيو الكامل ({products.length} صنفاً)
              </h2>
              <p className="mt-1 text-xs text-ink-secondary">
                عدّل أي سعر أو أوقف صنفاً مؤقتاً وسينعكس التحديث على المتجر
                فوراً.
              </p>
            </div>
            <div className="relative w-full sm:w-72">
              <Search className="pointer-events-none absolute right-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-muted" />
              <input
                type="search"
                value={catalogQuery}
                onChange={(e) => setCatalogQuery(e.target.value)}
                placeholder="ابحث باسم الصنف..."
                className="h-10 w-full rounded-full border border-border-hairline bg-canvas pr-10 pl-4 text-xs text-ink placeholder:text-ink-muted focus:border-accent focus:outline-none"
              />
            </div>
          </div>

          <div className="mt-4 divide-y divide-border-hairline">
            {filteredCatalog.map((item) => (
              <div
                key={item.id}
                className="flex flex-col justify-between gap-3 py-3.5 sm:flex-row sm:items-center"
              >
                <div>
                  <span className="text-[11px] font-semibold text-accent">
                    {categoryTitleMap.get(item.category)}
                  </span>
                  <p className="text-sm font-bold text-ink">{item.nameAr}</p>
                </div>

                <div className="flex flex-wrap items-center gap-2.5">
                  <input
                    type="number"
                    min={0}
                    dir="ltr"
                    aria-label={`تعديل سعر ${item.nameAr}`}
                    value={catalogPriceDrafts[item.id] ?? ""}
                    onChange={(e) =>
                      setCatalogPriceDrafts((prev) => ({
                        ...prev,
                        [item.id]: e.target.value,
                      }))
                    }
                    placeholder="سعر اليوم"
                    className="tabular-price h-9 w-24 rounded-xl border border-border-hairline bg-canvas px-2.5 text-center text-xs font-bold text-ink focus:border-accent focus:outline-none"
                  />
                  <span className="text-[11px] text-ink-muted">
                    ج.م / {item.unitLabelAr}
                  </span>

                  <button
                    type="button"
                    onClick={() => handleSaveCatalogItem(item, !item.inStock)}
                    className={`h-9 rounded-full border px-3 text-[11px] font-semibold transition-colors ${
                      item.inStock
                        ? "border-accent/50 bg-accent/15 text-ink"
                        : "border-border-hairline bg-subtle text-ink-muted"
                    }`}
                  >
                    {item.inStock ? "متوفر" : "نفذت الكمية"}
                  </button>

                  <button
                    type="button"
                    disabled={savingProductId === item.id}
                    onClick={() => handleSaveCatalogItem(item)}
                    className="inline-flex h-9 items-center gap-1 rounded-full bg-ink px-3.5 text-xs font-semibold text-canvas transition-opacity hover:opacity-90"
                  >
                    <Save className="h-3.5 w-3.5" />
                    <span>
                      {savingProductId === item.id ? "..." : "حفظ"}
                    </span>
                  </button>
                </div>
              </div>
            ))}
          </div>
        </section>
      )}
        </main>
      </div>
    </div>
  );
}

/**
 * حقوق صاحب البيانات — البند ١٦ (أطوّر).
 *
 * زرارين بحق: تصدير كل حاجة محفوظة عن العميل، وحذف هويته من الطلبات
 * وحذفه من جدول العملاء. الحذف بيطلب سبب، وبيتسجّل في سجل الإدارة.
 * مش بيستخدم confirm() — التأكيد inline وقابل للإلغاء.
 */
function CustomerPrivacyPanel() {
  const [phone, setPhone] = useState("");
  const [reason, setReason] = useState("");
  const [busy, setBusy] = useState<"export" | "delete" | null>(null);
  const [confirming, setConfirming] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const runExport = async () => {
    setBusy("export");
    setError(null);
    setMessage(null);
    try {
      const res = await fetch(
        `/api/admin/customers/privacy?phone=${encodeURIComponent(phone.trim())}`,
        { cache: "no-store" }
      );
      if (!res.ok) throw new Error(await res.text());
      const data = await res.json();
      const blob = new Blob([JSON.stringify(data, null, 2)], { type: "application/json" });
      const a = document.createElement("a");
      a.href = URL.createObjectURL(blob);
      a.download = `customer-${phone.trim()}-data.json`;
      a.click();
      setTimeout(() => URL.revokeObjectURL(a.href), 3000);
      setMessage("تم تصدير بيانات العميل كملف JSON.");
    } catch {
      setError("التصدير فشل — تأكد من الرقم ومن اتصال قاعدة البيانات.");
    } finally {
      setBusy(null);
    }
  };

  const runDelete = async () => {
    setBusy("delete");
    setError(null);
    setMessage(null);
    try {
      const res = await fetch("/api/admin/customers/privacy", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ phone: phone.trim(), reason: reason.trim() }),
      });
      if (!res.ok) throw new Error(await res.text());
      const data = (await res.json()) as {
        ordersAnonymised: number;
        customerDeleted: boolean;
      };
      setMessage(
        `تم الحذف: ${data.ordersAnonymised} طلب اتشالت منه الهوية` +
          (data.customerDeleted ? "، والعميل اتشال من الجدول." : "، والعميل مكنش موجود في الجدول.")
      );
      setConfirming(false);
      setReason("");
    } catch {
      setError("الحذف فشل — مفيش تغيير حصل. جرّب تاني أو راجع السجل.");
    } finally {
      setBusy(null);
    }
  };

  const valid = phone.trim().length >= 8;

  return (
    <section className="mt-8 rounded-card border border-border-hairline bg-surface p-6 sm:p-8">
      <div className="border-b border-border-hairline pb-5">
        <p className="text-xs font-semibold text-accent">قانون حماية البيانات · م ٢ و٣٧</p>
        <h2 className="mt-1 font-serif text-2xl font-bold text-ink">حقوق صاحب البيانات</h2>
        <p className="mt-2 max-w-2xl text-sm leading-7 text-ink-secondary">
          كل طلب بخصوص بياناتك لازم يتحوّل لإجراء فعلي — مش رد على واتساب.
          التصدير بيدي نسخة كاملة، والحذف بيشيل الاسم والموبايل والعنوان من
          الطلبات وبيحذف العميل، والطلبات نفسها بتفضل للدفاتر والضمان.
        </p>
      </div>

      <div className="mt-5 grid gap-4 sm:grid-cols-2">
        <label className="block">
          <span className="mb-1 block text-xs font-semibold text-ink">موبايل العميل</span>
          <input
            type="tel"
            inputMode="tel"
            value={phone}
            onChange={(e) => setPhone(e.target.value)}
            placeholder="01xxxxxxxxx"
            dir="ltr"
            className="w-full rounded-lg border border-border-hairline bg-canvas px-3 py-2 text-sm text-ink outline-none focus:border-accent"
          />
        </label>
        <label className="block">
          <span className="mb-1 block text-xs font-semibold text-ink">سبب الطلب (اختياري)</span>
          <input
            type="text"
            value={reason}
            onChange={(e) => setReason(e.target.value)}
            placeholder="طلب حذف من العميل"
            className="w-full rounded-lg border border-border-hairline bg-canvas px-3 py-2 text-sm text-ink outline-none focus:border-accent"
          />
        </label>
      </div>

      <div className="mt-5 flex flex-wrap gap-2">
        <button
          type="button"
          onClick={runExport}
          disabled={!valid || busy !== null}
          className="inline-flex min-h-[44px] items-center gap-2 rounded-full border border-border-hairline px-5 text-sm font-semibold text-ink disabled:opacity-50"
        >
          <Save className="h-4 w-4" />
          {busy === "export" ? "بيصدّر…" : "صدّر بيانات العميل"}
        </button>

        {!confirming ? (
          <button
            type="button"
            onClick={() => setConfirming(true)}
            disabled={!valid || busy !== null}
            className="inline-flex min-h-[44px] items-center gap-2 rounded-full border border-red-300/60 px-5 text-sm font-semibold text-red-700 disabled:opacity-50"
          >
            <Trash2 className="h-4 w-4" />
            احذف بيانات العميل
          </button>
        ) : (
          <span className="inline-flex flex-wrap items-center gap-2 rounded-full border border-red-300/60 px-3 py-1">
            <span className="text-xs font-semibold text-red-700">
              متأكد؟ الحذف مبيرجعش.
            </span>
            <button
              type="button"
              onClick={runDelete}
              disabled={busy !== null}
              className="rounded-full bg-red-700 px-3 py-1 text-xs font-bold text-white disabled:opacity-50"
            >
              {busy === "delete" ? "بيحذف…" : "أيوه، احذف"}
            </button>
            <button
              type="button"
              onClick={() => setConfirming(false)}
              className="rounded-full border border-border-hairline px-3 py-1 text-xs font-semibold text-ink"
            >
              إلغاء
            </button>
          </span>
        )}
      </div>

      {message ? (
        <p role="status" className="mt-4 rounded-lg bg-emerald-50 px-3 py-2 text-sm text-emerald-800">
          {message}
        </p>
      ) : null}
      {error ? (
        <p role="alert" className="mt-4 rounded-lg bg-red-50 px-3 py-2 text-sm text-red-800">
          {error}
        </p>
      ) : null}
    </section>
  );
}

