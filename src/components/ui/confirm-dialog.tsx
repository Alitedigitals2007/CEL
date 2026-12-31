"use client";

import * as React from "react";
import { AlertTriangle } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogTitle,
} from "@/components/ui/dialog";

export function ConfirmDialog({
  open,
  onOpenChange,
  title,
  description,
  confirmLabel = "Confirm",
  cancelLabel = "Cancel",
  tone = "primary",
  loading = false,
  onConfirm,
  children,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  title: React.ReactNode;
  description?: React.ReactNode;
  confirmLabel?: string;
  cancelLabel?: string;
  tone?: "primary" | "danger" | "brand";
  loading?: boolean;
  onConfirm: () => void;
  children?: React.ReactNode;
}) {
  const variant = tone === "danger" ? "danger" : tone === "brand" ? "brand" : "primary";
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-md">
        <div className="mb-4 flex size-11 items-center justify-center rounded-2xl border border-warning/30 bg-warning/10 text-warning">
          <AlertTriangle className="size-5" aria-hidden="true" />
        </div>
        <DialogTitle className="font-display text-xl font-semibold tracking-tight text-ink">
          {title}
        </DialogTitle>
        {description ? (
          <DialogDescription className="mt-2 text-sm leading-relaxed text-muted">
            {description}
          </DialogDescription>
        ) : (
          <DialogDescription className="sr-only">Confirmation required</DialogDescription>
        )}
        {children && <div className="mt-4">{children}</div>}
        <div className="mt-6 flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
          <Button variant="secondary" onClick={() => onOpenChange(false)} disabled={loading}>
            {cancelLabel}
          </Button>
          <Button variant={variant} onClick={onConfirm} loading={loading}>
            {confirmLabel}
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}
