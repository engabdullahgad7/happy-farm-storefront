import type { Metadata } from "next";
import { getCategories, getProducts } from "@/services/catalog";
import { AdminDashboardClient } from "@/components/admin/AdminDashboardClient";

export const metadata: Metadata = {
  title: "لوحة إدارة المزرعة | المزرعة السعيدة — HAPPY FARM",
  description:
    "لوحة التحكم لإدارة بورصة الدواجن اليومية، الطلبات الواردة، وأسعار وتوفر الكتالوج الكامل.",
  robots: { index: false, follow: false },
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
