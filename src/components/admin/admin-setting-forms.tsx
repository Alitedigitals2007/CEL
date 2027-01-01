"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { deleteSettingAction, upsertSettingAction } from "@/app/admin/admin-actions";
import { Button } from "@/components/ui/button";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { FormField, Input } from "@/components/ui/input";

export function SettingForm() {
  const router = useRouter();
  const [key, setKey] = React.useState("");
  const [valueJson, setValueJson] = React.useState("{}");
  const [busy, setBusy] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);

  const save = async () => {
    setBusy(true);
    setError(null);
    try {
      const result = await upsertSettingAction({ key, valueJson });
      if (!result.ok) {
        setError(result.error);
        return;
      }
      toast.success(`Setting ${key} saved`);
      router.refresh();
    } catch {
      setError("Could not save the setting.");
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="panel rounded-2xl p-5">
      <h2 className="font-display text-lg font-semibold tracking-tight text-ink">Add or update setting</h2>
      {error && (
        <div role="alert" className="mt-3 rounded-xl border border-danger/30 bg-danger/10 px-4 py-3 text-sm text-danger">
          {error}
        </div>
      )}
      <div className="mt-4 grid gap-4 sm:grid-cols-3">
        <FormField label="Setting key" htmlFor="setting-key" required>
          <Input id="setting-key" value={key} onChange={(e) => setKey(e.target.value)} placeholder="platform.name" />
        </FormField>
        <FormField label="JSON value" htmlFor="setting-value" required className="sm:col-span-2">
          <Input
            id="setting-value"
            value={valueJson}
            onChange={(e) => setValueJson(e.target.value)}
            placeholder='{"name":"CEL"}'
          />
        </FormField>
      </div>
      <Button type="button" variant="primary" size="md" className="mt-4" loading={busy} onClick={save}>
        Save setting
      </Button>
    </div>
  );
}

export function DeleteSettingButton({ settingKey }: { settingKey: string }) {
  const router = useRouter();
  const [open, setOpen] = React.useState(false);
  const [busy, setBusy] = React.useState(false);

  const remove = async () => {
    setBusy(true);
    try {
      const result = await deleteSettingAction(settingKey);
      if (!result.ok) {
        toast.error(result.error);
        return;
      }
      toast.success(`Setting ${settingKey} deleted`);
      setOpen(false);
      router.refresh();
    } catch {
      toast.error("Could not delete the setting.");
    } finally {
      setBusy(false);
    }
  };

  return (
    <>
      <Button type="button" variant="danger-outline" size="sm" onClick={() => setOpen(true)}>
        Delete
      </Button>
      <ConfirmDialog
        open={open}
        onOpenChange={setOpen}
        title="Delete this platform setting?"
        description="This cannot be undone. The platform may rely on this value."
        confirmLabel="Delete setting"
        tone="danger"
        loading={busy}
        onConfirm={remove}
      />
    </>
  );
}
