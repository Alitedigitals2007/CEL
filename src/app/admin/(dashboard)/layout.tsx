import type { Metadata } from "next";
import { cookies } from "next/headers";
import { requireAdminPage } from "@/lib/auth/session";
import { AdminShell } from "@/components/admin/admin-shell";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: {
    default: "Admin console",
    template: "%s · CEL Admin",
  },
  robots: { index: false, follow: false },
};

export default async function AdminDashboardLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const admin = await requireAdminPage();
  const cookieStore = await cookies();
  const initialCollapsed = cookieStore.get("cel_admin_sidebar")?.value === "collapsed";
  return (
    <AdminShell
      initialCollapsed={initialCollapsed}
      admin={{
        id: admin.id,
        name: admin.name,
        email: admin.email,
        isSuperAdmin: admin.isSuperAdmin,
        roles: admin.roles,
        permissions: admin.permissions,
      }}
    >
      {children}
    </AdminShell>
  );
}
