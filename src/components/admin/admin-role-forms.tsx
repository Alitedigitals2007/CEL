"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import {
  createCustomRoleAction,
  updateRolePermissionsAction,
} from "@/app/admin/admin-actions";
import { PERMISSIONS } from "@/lib/auth/permissions";
import { Button } from "@/components/ui/button";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { FormField, Input } from "@/components/ui/input";

const groups = Array.from(new Set(PERMISSIONS.map((p) => p.group)));

export function CreateRoleForm() {
  const router = useRouter();
  const [key, setKey] = React.useState("");
  const [name, setName] = React.useState("");
  const [description, setDescription] = React.useState("");
  const [selected, setSelected] = React.useState<string[]>([]);
  const [busy, setBusy] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);

  const toggle = (permissionKey: string) => {
    setSelected((prev) =>
      prev.includes(permissionKey)
        ? prev.filter((item) => item !== permissionKey)
        : [...prev, permissionKey],
    );
  };

  const create = async () => {
    setBusy(true);
    setError(null);
    try {
      const result = await createCustomRoleAction({
        key,
        name,
        description: description || undefined,
        permissionKeys: selected,
      });
      if (!result.ok) {
        setError(result.error);
        return;
      }
      toast.success(`Role ${name} created`);
      router.refresh();
    } catch {
      setError("Could not create the role.");
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="panel rounded-2xl p-5">
      <h2 className="font-display text-lg font-semibold tracking-tight text-ink">Create custom role</h2>
      {error && (
        <div role="alert" className="mt-3 rounded-xl border border-danger/30 bg-danger/10 px-4 py-3 text-sm text-danger">
          {error}
        </div>
      )}
      <div className="mt-4 grid gap-4 sm:grid-cols-3">
        <FormField label="Role key" htmlFor="role-key" required>
          <Input id="role-key" value={key} onChange={(e) => setKey(e.target.value)} placeholder="season_viewer" />
        </FormField>
        <FormField label="Role name" htmlFor="role-name" required>
          <Input id="role-name" value={name} onChange={(e) => setName(e.target.value)} placeholder="Season Viewer" />
        </FormField>
        <FormField label="Description" htmlFor="role-description" optional>
          <Input id="role-description" value={description} onChange={(e) => setDescription(e.target.value)} />
        </FormField>
      </div>
      <fieldset className="mt-5">
        <legend className="mb-2 text-[0.8rem] font-medium text-ink/90">Permissions</legend>
        {groups.map((group) => (
          <div key={group} className="mb-3">
            <p className="mb-1.5 text-xs font-semibold tracking-[0.12em] text-faint uppercase">{group}</p>
            <div className="flex flex-wrap gap-3">
              {PERMISSIONS.filter((p) => p.group === group).map((p) => (
                <label key={p.key} className="flex items-start gap-2 text-xs">
                  <input
                    type="checkbox"
                    checked={selected.includes(p.key)}
                    onChange={() => toggle(p.key)}
                  />
                  <span>
                    <span className="block font-medium text-ink">{p.name}</span>
                    <span className="block text-faint">{p.description}</span>
                  </span>
                </label>
              ))}
            </div>
          </div>
        ))}
      </fieldset>
      <Button type="button" variant="primary" size="md" className="mt-5" loading={busy} onClick={create}>
        Create role
      </Button>
    </div>
  );
}

export function EditRolePermissionsButton({
  roleId,
  isSystem,
  currentKeys,
}: {
  roleId: string;
  isSystem: boolean;
  currentKeys: string[];
}) {
  const router = useRouter();
  const [open, setOpen] = React.useState(false);
  const [selected, setSelected] = React.useState<string[]>(currentKeys);
  const [busy, setBusy] = React.useState(false);

  const save = async () => {
    setBusy(true);
    try {
      const result = await updateRolePermissionsAction(roleId, selected);
      if (!result.ok) {
        toast.error(result.error);
        return;
      }
      toast.success("Role permissions updated");
      setOpen(false);
      router.refresh();
    } catch {
      toast.error("Could not update role permissions.");
    } finally {
      setBusy(false);
    }
  };

  if (isSystem) return null;

  return (
    <>
      <Button type="button" variant="secondary" size="sm" onClick={() => setOpen(true)}>
        Edit permissions
      </Button>
      <ConfirmDialog
        open={open}
        onOpenChange={setOpen}
        title="Edit role permissions"
        description="Replace the selected permissions for this custom role."
        confirmLabel="Save permissions"
        loading={busy}
        onConfirm={save}
      >
        <fieldset className="max-h-64 overflow-y-auto">
          {PERMISSIONS.map((p) => (
            <label key={p.key} className="flex items-start gap-2 py-1 text-xs">
              <input
                type="checkbox"
                checked={selected.includes(p.key)}
                onChange={(event) =>
                  setSelected((prev) =>
                    event.target.checked ? [...prev, p.key] : prev.filter((k) => k !== p.key),
                  )
                }
              />
              <span>
                <span className="block font-medium text-ink">{p.name}</span>
              </span>
            </label>
          ))}
        </fieldset>
      </ConfirmDialog>
    </>
  );
}
