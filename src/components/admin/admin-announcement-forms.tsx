"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import {
  createAnnouncementAction,
  deleteAnnouncementAction,
  publishAnnouncementAction,
} from "@/app/admin/admin-actions";
import { Button } from "@/components/ui/button";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { Checkbox, FormField, Input } from "@/components/ui/input";

export function CreateAnnouncementForm({ seasonId }: { seasonId?: string }) {
  const router = useRouter();
  const [title, setTitle] = React.useState("");
  const [slug, setSlug] = React.useState("");
  const [body, setBody] = React.useState("");
  const [audience, setAudience] = React.useState("public");
  const [isPublished, setIsPublished] = React.useState(false);
  const [isPinned, setIsPinned] = React.useState(false);
  const [busy, setBusy] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);

  const create = async () => {
    setBusy(true);
    setError(null);
    try {
      const result = await createAnnouncementAction({
        seasonId,
        title,
        slug: slug || undefined,
        body,
        audience,
        isPublished,
        isPinned,
      });
      if (!result.ok) {
        setError(result.error);
        return;
      }
      toast.success(`Announcement ${title} created`);
      router.refresh();
    } catch {
      setError("Could not create the announcement.");
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="panel rounded-2xl p-5">
      <h2 className="font-display text-lg font-semibold tracking-tight text-ink">Create announcement</h2>
      {error && (
        <div role="alert" className="mt-3 rounded-xl border border-danger/30 bg-danger/10 px-4 py-3 text-sm text-danger">
          {error}
        </div>
      )}
      <div className="mt-4 grid gap-4 sm:grid-cols-2">
        <FormField label="Title" htmlFor="announcement-title" required>
          <Input id="announcement-title" value={title} onChange={(e) => setTitle(e.target.value)} />
        </FormField>
        <FormField label="Slug" htmlFor="announcement-slug" optional>
          <Input id="announcement-slug" value={slug} onChange={(e) => setSlug(e.target.value)} />
        </FormField>
        <FormField label="Body" htmlFor="announcement-body" required className="sm:col-span-2">
          <Input id="announcement-body" value={body} onChange={(e) => setBody(e.target.value)} />
        </FormField>
        <FormField label="Audience" htmlFor="announcement-audience">
          <Input id="announcement-audience" value={audience} onChange={(e) => setAudience(e.target.value)} />
        </FormField>
        <div className="flex items-end gap-4 sm:col-span-2">
          <Checkbox
            id="announcement-published"
            label="Publish immediately"
            checked={isPublished}
            onChange={(e) => setIsPublished(e.target.checked)}
          />
          <Checkbox
            id="announcement-pinned"
            label="Pin announcement"
            checked={isPinned}
            onChange={(e) => setIsPinned(e.target.checked)}
          />
        </div>
      </div>
      <Button type="button" variant="primary" size="md" className="mt-5" loading={busy} onClick={create}>
        Create announcement
      </Button>
    </div>
  );
}

export function AnnouncementRowActions({
  announcementId,
  title,
  isPublished,
}: {
  announcementId: string;
  title: string;
  isPublished: boolean;
}) {
  const router = useRouter();
  const [publishBusy, setPublishBusy] = React.useState(false);
  const [deleteOpen, setDeleteOpen] = React.useState(false);
  const [deleteBusy, setDeleteBusy] = React.useState(false);

  const togglePublished = async (published: boolean) => {
    setPublishBusy(true);
    try {
      const result = await publishAnnouncementAction(announcementId, published);
      if (!result.ok) {
        toast.error(result.error);
        return;
      }
      toast.success(published ? "Announcement published" : "Announcement unpublished");
      router.refresh();
    } catch {
      toast.error("Could not update the announcement.");
    } finally {
      setPublishBusy(false);
    }
  };

  const remove = async () => {
    setDeleteBusy(true);
    try {
      const result = await deleteAnnouncementAction(announcementId);
      if (!result.ok) {
        toast.error(result.error);
        return;
      }
      toast.success(`Announcement ${title} deleted`);
      setDeleteOpen(false);
      router.refresh();
    } catch {
      toast.error("Could not delete the announcement.");
    } finally {
      setDeleteBusy(false);
    }
  };

  return (
    <div className="flex flex-wrap justify-end gap-2">
      <Button
        type="button"
        variant={isPublished ? "secondary" : "primary"}
        size="sm"
        loading={publishBusy}
        onClick={() => togglePublished(!isPublished)}
      >
        {isPublished ? "Unpublish" : "Publish"}
      </Button>
      <Button type="button" variant="danger-outline" size="sm" onClick={() => setDeleteOpen(true)}>
        Delete
      </Button>
      <ConfirmDialog
        open={deleteOpen}
        onOpenChange={setDeleteOpen}
        title={`Delete ${title}?`}
        description="Announcement history is removed permanently."
        confirmLabel="Delete announcement"
        tone="danger"
        loading={deleteBusy}
        onConfirm={remove}
      />
    </div>
  );
}
