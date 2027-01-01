import type { Metadata } from "next";
import { KeyRound } from "lucide-react";
import { requirePermissionPage } from "@/lib/auth/session";
import { listRolesWithPermissions } from "@/lib/admin/admin-service";
import { CreateRoleForm, EditRolePermissionsButton } from "@/components/admin/admin-role-forms";
import { Badge } from "@/components/ui/badge";
import { EmptyState, Table, TableWrap, Td, Th } from "@/components/ui/feedback";

export const dynamic = "force-dynamic";

export const metadata: Metadata = { title: "Roles" };

export default async function AdminRolesPage() {
  await requirePermissionPage("roles.manage");
  const roles = await listRolesWithPermissions();

  return (
    <div className="space-y-7">
      <div>
        <p className="eyebrow">Access</p>
        <h1 className="heading-display mt-2 text-3xl font-bold text-ink sm:text-4xl">Roles</h1>
        <p className="mt-2 max-w-2xl text-sm text-muted">
          System roles are seeded by the platform. Custom roles can be created and permissioned here.
        </p>
      </div>

      {roles.length === 0 ? (
        <EmptyState icon={<KeyRound className="size-5" aria-hidden="true" />} title="No roles found" />
      ) : (
        <TableWrap>
          <Table>
            <thead>
              <tr>
                <Th>Role</Th>
                <Th>Key</Th>
                <Th>Permissions</Th>
                <Th className="text-right">Actions</Th>
              </tr>
            </thead>
            <tbody>
              {roles.map((role) => (
                <tr key={role.id} className="transition-colors hover:bg-white/[0.02]">
                  <Td>
                    <p className="truncate text-sm font-medium text-ink">{role.name}</p>
                    <p className="truncate text-xs text-faint">{role.description ?? "—"}</p>
                  </Td>
                  <Td>
                    <code className="text-[0.68rem] text-faint">{role.key}</code>
                  </Td>
                  <Td>
                    <div className="flex flex-wrap gap-1.5">
                      {role.permissionKeys.map((key) => (
                        <Badge key={key} variant="outline" size="sm">
                          {key}
                        </Badge>
                      ))}
                      {role.permissionKeys.length === 0 && <span className="text-xs text-faint">—</span>}
                    </div>
                  </Td>
                  <Td className="text-right">
                    <EditRolePermissionsButton
                      roleId={role.id}
                      isSystem={role.isSystem}
                      currentKeys={role.permissionKeys}
                    />
                  </Td>
                </tr>
              ))}
            </tbody>
          </Table>
        </TableWrap>
      )}

      <CreateRoleForm />
    </div>
  );
}
