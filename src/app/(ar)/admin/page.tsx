import type { Metadata } from "next";
import { getCategories, getProducts } from "@/services/catalog";
import { AdminDashboardClient } from "@/components/admin/AdminDashboardClient";

export const metadata: Metadata = {
  title: "لوحة إدارة المزرعة | المزرعة السعيدة — HAPPY FARM",
  robots: { index: false, follow: false, nocache: true },
};

export default async function AdminPage() {
  const [categories, products] = await Promise.all([
    getCategories(),
    getProducts(),
  ]);

  return (
    <AdminDashboardClient categories={categories} initialProducts={products} />
  );
}
