"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import {
  assignRoleAction,
  createAdminAction,
  removeRoleAction,
  setAdminActiveAction,
} from "@/app/admin/admin-actions";
import { Button } from "@/components/ui/button";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { FormField, Input } from "@/components/ui/input";

export function AdminUserActions({
  adminId,
  isActive,
  assignedRoleIds,
  allRoles,
}: {
  adminId: string;
  isActive: boolean;
  assignedRoleIds: string[];
  allRoles: { id: string; name: string }[];
}) {
  const router = useRouter();
  const [selected, setSelected] = React.useState<string[]>(assignedRoleIds);
  const [busy, setBusy] = React.useState(false);
  const [deactivateOpen, setDeactivateOpen] = React.useState(false);

  const saveRoles = async () => {
    setBusy(true);
    try {
      for (const role of allRoles) {
        const currentlyAssigned = assignedRoleIds.includes(role.id);
        const nowSelected = selected.includes(role.id);
        if (nowSelected && !currentlyAssigned) {
          const result = await assignRoleAction(adminId, role.id);
          if (!result.ok) toast.error(result.error);
        } else if (!nowSelected && currentlyAssigned) {
          const result = await removeRoleAction(adminId, role.id);
          if (!result.ok) toast.error(result.error);
        }
      }
      toast.success("Roles updated");
      router.refresh();
    } catch {
      toast.error("Could not update roles.");
    } finally {
      setBusy(false);
    }
  };

  const toggleActive = async (active: boolean) => {
    setBusy(true);
    try {
      const result = await setAdminActiveAction(adminId, active);
      if (!result.ok) {
        toast.error(result.error);
        return;
      }
      toast.success(active ? "Administrator activated" : "Administrator deactivated");
      router.refresh();
    } catch {
      toast.error("Could not update the administrator.");
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="flex flex-wrap items-center justify-end gap-2">
      <select
        aria-label="Roles"
        multiple
        value={selected}
        onChange={(event) => {
          const values = Array.from(event.target.selectedOptions, (option) => option.value);
          setSelected(values);
        }}
        className="max-w-40 rounded-lg border border-line bg-night-900 px-2 py-1 text-xs text-ink"
      >
        {allRoles.map((role) => (
          <option key={role.id} value={role.id}>
            {role.name}
          </option>
        ))}
      </select>
      <Button type="button" variant="secondary" size="sm" loading={busy} onClick={saveRoles}>
        Save roles
      </Button>
      {isActive ? (
        <Button
          type="button"
          variant="danger-outline"
          size="sm"
          loading={busy}
          onClick={() => setDeactivateOpen(true)}
        >
          Deactivate
        </Button>
      ) : (
        <Button type="button" variant="secondary" size="sm" loading={busy} onClick={() => toggleActive(true)}>
          Activate
        </Button>
      )}
      <ConfirmDialog
        open={deactivateOpen}
        onOpenChange={setDeactivateOpen}
        title="Deactivate this administrator?"
        description="They will lose console access immediately. Active sessions are checked per request."
        confirmLabel="Deactivate"
        tone="danger"
        loading={busy}
        onConfirm={() => toggleActive(false)}
      />
    </div>
  );
}


export function CreateAdminForm({
  allRoles,
}: {
  allRoles: { id: string; name: string; key: string }[];
}) {
  // Super Admin role is never offered here — only a Super Admin can grant it
  // via the service layer; we filter it out for UX.
  const assignableRoles = allRoles.filter((r) => r.key !== "super_admin");
  const router = useRouter();
  const [name, setName] = React.useState("");
  const [email, setEmail] = React.useState("");
  const [password, setPassword] = React.useState("");
  const [selected, setSelected] = React.useState<string[]>([]);
  const [busy, setBusy] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);

  const toggle = (roleId: string) => {
    setSelected((prev) =>
      prev.includes(roleId)
        ? prev.filter((item) => item !== roleId)
        : [...prev, roleId],
    );
  };

  const create = async () => {
    setBusy(true);
    setError(null);
    try {
      const result = await createAdminAction({
        name,
        email,
        password,
        roleIds: selected,
      });
      if (!result.ok) {
        setError(result.error);
        return;
      }
      toast.success(`Administrator ${name} created`);
      router.refresh();
    } catch {
      setError("Could not create the administrator.");
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="panel rounded-2xl p-5">
      <h2 className="font-display text-lg font-semibold tracking-tight text-ink">Invite new administrator</h2>
      {error && (
        <div role="alert" className="mt-3 rounded-xl border border-danger/30 bg-danger/10 px-4 py-3 text-sm text-danger">
          {error}
        </div>
      )}
      <div className="mt-4 grid gap-4 sm:grid-cols-3">
        <FormField label="Name" htmlFor="admin-name" required>
          <Input id="admin-name" value={name} onChange={(e) => setName(e.target.value)} placeholder="Jane Doe" />
        </FormField>
        <FormField label="Email" htmlFor="admin-email" required>
          <Input id="admin-email" type="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="jane@campusel.gg" />
        </FormField>
        <FormField label="Password" htmlFor="admin-password" required>
          <Input id="admin-password" type="password" value={password} onChange={(e) => setPassword(e.target.value)} placeholder="Min 8 characters" />
        </FormField>
      </div>
      <fieldset className="mt-5">
        <legend className="mb-2 text-[0.8rem] font-medium text-ink/90">Initial roles</legend>
        <div className="flex flex-wrap gap-3">
          {assignableRoles.map((role) => (
              <label key={role.id} className="flex items-start gap-2 text-xs">
                <input
                  type="checkbox"
                  checked={selected.includes(role.id)}
                  onChange={() => toggle(role.id)}
                />
                <span>
                  <span className="block font-medium text-ink">{role.name}</span>
                </span>
              </label>
            ))}
        </div>
      </fieldset>
      <Button type="button" variant="primary" size="md" className="mt-5" loading={busy} onClick={create}>
        Create administrator
      </Button>
    </div>
  );
}