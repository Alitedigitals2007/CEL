import type { Metadata } from "next";
import { UserCog } from "lucide-react";
import { requirePermissionPage } from "@/lib/auth/session";
import { listAdminsWithRoles, listRolesWithPermissions } from "@/lib/admin/admin-service";
import { AdminUserActions, CreateAdminForm } from "@/components/admin/admin-user-actions";
import { Badge } from "@/components/ui/badge";
import { EmptyState, Table, TableWrap, Td, Th } from "@/components/ui/feedback";
import { formatDateTime } from "@/lib/datetime";

export const dynamic = "force-dynamic";

export const metadata: Metadata = { title: "Admin Users" };

export default async function AdminUsersPage() {
  await requirePermissionPage("admins.manage");
  const admins = await listAdminsWithRoles();
  const roles = await listRolesWithPermissions();

  return (
    <div className="space-y-7">
      <div>
        <p className="eyebrow">People</p>
        <h1 className="heading-display mt-2 text-3xl font-bold text-ink sm:text-4xl">Admin Users</h1>
        <p className="mt-2 max-w-2xl text-sm text-muted">
          Administrators, their roles and account status. Role changes are audit-logged.
        </p>
      </div>

      <CreateAdminForm allRoles={roles.map((role) => ({ id: role.id, name: role.name, key: role.key }))} />
      {admins.length === 0 ? (
        <EmptyState icon={<UserCog className="size-5" aria-hidden="true" />} title="No administrators found" />
      ) : (
        <TableWrap>
          <Table>
            <thead>
              <tr>
                <Th>Administrator</Th>
                <Th>Roles</Th>
                <Th>Status</Th>
                <Th>Last sign-in</Th>
                <Th className="text-right">Actions</Th>
              </tr>
            </thead>
            <tbody>
              {admins.map((admin) => (
                <tr key={admin.id} className="transition-colors hover:bg-white/[0.02]">
                  <Td>
                    <p className="truncate text-sm font-medium text-ink">{admin.name}</p>
                    <p className="truncate text-xs text-faint">{admin.email}</p>
                  </Td>
                  <Td>
                    <div className="flex flex-wrap gap-1.5">
                      {admin.roles.map((role) => (
                        <Badge key={role.id} variant="outline" size="sm">
                          {role.name}
                        </Badge>
                      ))}
                      {admin.roles.length === 0 && <span className="text-xs text-faint">—</span>}
                    </div>
                  </Td>
                  <Td>
                    <Badge variant={admin.isActive ? "success" : "danger"} size="sm">
                      {admin.isActive ? "Active" : "Inactive"}
                    </Badge>
                  </Td>
                  <Td className="whitespace-nowrap text-xs text-muted">
                    {admin.lastLoginAt ? formatDateTime(admin.lastLoginAt) : "Never"}
                  </Td>
                  <Td className="text-right">
                    <AdminUserActions
                      adminId={admin.id}
                      isActive={admin.isActive}
                      assignedRoleIds={admin.roles.map((role) => role.id)}
                      allRoles={roles.map((role) => ({ id: role.id, name: role.name, key: role.key }))}
                    />
                  </Td>
                </tr>
              ))}
            </tbody>
          </Table>
        </TableWrap>
      )}
    </div>
  );
}
