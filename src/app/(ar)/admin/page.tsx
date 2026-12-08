import { getCategories, getProducts } from "@/services/catalog";
import { AdminDashboardClient } from "@/components/admin/AdminDashboardClient";

export default async function AdminPage() {
  const [categories, products] = await Promise.all([
    getCategories(),
    getProducts(),
  ]);

  return (
    <AdminDashboardClient categories={categories} initialProducts={products} />
  );
}
