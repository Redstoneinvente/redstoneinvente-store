import type { Metadata } from "next";
import { requireAdmin } from "@/lib/admin-auth";
import { AdminNav } from "./nav";

export const metadata: Metadata = { title: "Admin", robots: { index: false, follow: false } };

export default async function AdminLayout({ children }: { children: React.ReactNode }) {
  await requireAdmin();
  return (
    <div className="wrap admin">
      <AdminNav />
      {children}
    </div>
  );
}
