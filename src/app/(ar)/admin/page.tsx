import type { Metadata } from "next";
import { getCategories, getProducts } from "@/services/catalog";
import { AdminDashboardClient } from "@/components/admin/AdminDashboardClient";
import { isPersistentStorage } from "@/lib/db";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "لوحة إدارة المزرعة | المزرعة السعيدة — HAPPY FARM",
  robots: { index: false, follow: false, nocache: true },
};

export default async function AdminPage() {
  const [categories, products] = await Promise.all([
    getCategories(),
    getProducts(),
  ]);

  // Resolved on the server: the browser cannot read DATABASE_URL_POOLED, so a
  // client-side check always reported "temporary storage" even when Postgres
  // was wired correctly.
  const dbEnabled = isPersistentStorage();

  return (
    <AdminDashboardClient
      categories={categories}
      initialProducts={products}
      dbEnabled={dbEnabled}
    />
  );
}
