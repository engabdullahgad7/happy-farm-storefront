import type { Metadata } from "next";
import AdminPage from "../admin/page";

export const metadata: Metadata = {
  title: "لوحة إدارة المزرعة | المزرعة السعيدة — HAPPY FARM",
  description:
    "لوحة التحكم لإدارة بورصة الدواجن اليومية، الطلبات الواردة، وأسعار وتوفر الكتالوج الكامل.",
  robots: { index: false, follow: false, nocache: true },
};

/**
 * Private entry point for the farm's dashboard.
 *
 * The dashboard answers on this phone-number path instead of a guessable
 * /admin URL: the middleware rewrites the path here, and any direct hit on
 * /admin is redirected back to the storefront so the old door is closed.
 */
export default function PrivateDashboardPage() {
  return <AdminPage />;
}
