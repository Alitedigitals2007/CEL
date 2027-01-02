"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import {
  adminMarkPaymentFailedAction,
  adminMarkPaymentPaidAction,
  adminRefundPaymentAction,
  adminReleaseReservationsAction,
  adminVerifyPaymentAction,
  cancelRegistrationAction,
} from "@/app/admin/registration-actions";
import { Button } from "@/components/ui/button";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { FormField, Input } from "@/components/ui/input";

export function CancelRegistrationButton({
  registrationId,
  participantName,
  status,
}: {
  registrationId: string;
  participantName: string;
  status: string;
}) {
  const router = useRouter();
  const [open, setOpen] = React.useState(false);
  const [reason, setReason] = React.useState("");
  const [busy, setBusy] = React.useState(false);

  const cancel = async () => {
    setBusy(true);
    try {
      const result = await cancelRegistrationAction(registrationId, reason.trim());
      if (!result.ok) {
        toast.error(result.error);
        return;
      }
      toast.success(`Registration cancelled for ${participantName}`);
      setOpen(false);
      router.refresh();
    } catch {
      toast.error("Could not cancel the registration.");
    } finally {
      setBusy(false);
    }
  };

  if (status === "cancelled" || status === "withdrawn") return null;

  return (
    <>
      <Button type="button" variant="danger-outline" size="sm" onClick={() => setOpen(true)}>
        Cancel
      </Button>
      <ConfirmDialog
        open={open}
        onOpenChange={setOpen}
        title={`Cancel registration for ${participantName}?`}
        description="Slots are released immediately and game entries are withdrawn. This cannot be undone automatically."
        confirmLabel="Cancel registration"
        tone="danger"
        loading={busy}
        onConfirm={cancel}
      >
        <FormField label="Reason" htmlFor={`cancel-reason-${registrationId}`} required>
          <Input
            id={`cancel-reason-${registrationId}`}
            value={reason}
            onChange={(event) => setReason(event.target.value)}
            placeholder="Duplicate entry, player request, payment issue…"
          />
        </FormField>
      </ConfirmDialog>
    </>
  );
}

export function AdminVerifyPaymentButton({ reference }: { reference: string }) {
  const router = useRouter();
  const [busy, setBusy] = React.useState(false);

  const verify = async () => {
    setBusy(true);
    try {
      const result = await adminVerifyPaymentAction(reference);
      if (!result.ok) {
        toast.error(result.error);
        return;
      }
      toast.success(`Payment ${reference} checked — ${result.data.status}`);
      router.refresh();
    } catch {
      toast.error("Could not check the payment.");
    } finally {
      setBusy(false);
    }
  };

  return (
    <Button type="button" variant="secondary" size="sm" loading={busy} onClick={verify}>
      Check with Paystack
    </Button>
  );
}

export function MarkPaymentPaidButton({ reference }: { reference: string }) {
  const router = useRouter();
  const [open, setOpen] = React.useState(false);
  const [note, setNote] = React.useState("");
  const [busy, setBusy] = React.useState(false);

  const mark = async () => {
    setBusy(true);
    try {
      const result = await adminMarkPaymentPaidAction(reference, note.trim());
      if (!result.ok) {
        toast.error(result.error);
        return;
      }
      toast.success(`Payment ${reference} marked paid`);
      setOpen(false);
      router.refresh();
    } catch {
      toast.error("Could not mark the payment as paid.");
    } finally {
      setBusy(false);
    }
  };

  return (
    <>
      <Button type="button" variant="success" size="sm" onClick={() => setOpen(true)}>
        Mark paid
      </Button>
      <ConfirmDialog
        open={open}
        onOpenChange={setOpen}
        title="Mark this payment as paid manually?"
        description="The registration and game entries will be activated immediately without checking Paystack. Use this only after confirming cash, bank transfer or another offline payment."
        confirmLabel="Mark as paid"
        tone="primary"
        loading={busy}
        onConfirm={mark}
      >
        <FormField label="Reconciliation note" htmlFor={`paid-note-${reference}`} required>
          <Input
            id={`paid-note-${reference}`}
            value={note}
            onChange={(event) => setNote(event.target.value)}
            placeholder="Cash payment received at venue, bank transfer confirmed…"
          />
        </FormField>
      </ConfirmDialog>
    </>
  );
}

export function MarkPaymentFailedButton({ reference }: { reference: string }) {
  const router = useRouter();
  const [open, setOpen] = React.useState(false);
  const [note, setNote] = React.useState("");
  const [busy, setBusy] = React.useState(false);

  const mark = async () => {
    setBusy(true);
    try {
      const result = await adminMarkPaymentFailedAction(reference, note.trim());
      if (!result.ok) {
        toast.error(result.error);
        return;
      }
      toast.success(`Payment ${reference} marked failed`);
      setOpen(false);
      router.refresh();
    } catch {
      toast.error("Could not mark the payment failed.");
    } finally {
      setBusy(false);
    }
  };

  return (
    <>
      <Button type="button" variant="danger-outline" size="sm" onClick={() => setOpen(true)}>
        Mark failed
      </Button>
      <ConfirmDialog
        open={open}
        onOpenChange={setOpen}
        title="Mark this payment as failed?"
        description="Pending reservations are released and the registration is cancelled. Successful payments cannot be changed here."
        confirmLabel="Mark failed"
        tone="danger"
        loading={busy}
        onConfirm={mark}
      >
        <FormField label="Reconciliation note" htmlFor={`fail-note-${reference}`} required>
          <Input
            id={`fail-note-${reference}`}
            value={note}
            onChange={(event) => setNote(event.target.value)}
            placeholder="Customer could not pay, duplicate reference…"
          />
        </FormField>
      </ConfirmDialog>
    </>
  );
}

export function RefundPaymentButton({ reference }: { reference: string }) {
  const router = useRouter();
  const [open, setOpen] = React.useState(false);
  const [reason, setReason] = React.useState("");
  const [busy, setBusy] = React.useState(false);

  const refund = async () => {
    setBusy(true);
    try {
      const result = await adminRefundPaymentAction(reference, reason.trim());
      if (!result.ok) {
        toast.error(result.error);
        return;
      }
      toast.success(`Refund started for ${reference}`);
      setOpen(false);
      router.refresh();
    } catch {
      toast.error("Could not start the refund.");
    } finally {
      setBusy(false);
    }
  };

  return (
    <>
      <Button type="button" variant="danger-outline" size="sm" onClick={() => setOpen(true)}>
        Refund
      </Button>
      <ConfirmDialog
        open={open}
        onOpenChange={setOpen}
        title="Refund this payment?"
        description="A refund request is sent to Paystack for the full amount. Successful refunds appear as reversed payments."
        confirmLabel="Start refund"
        tone="danger"
        loading={busy}
        onConfirm={refund}
      >
        <FormField label="Reason" htmlFor={`refund-reason-${reference}`} required>
          <Input
            id={`refund-reason-${reference}`}
            value={reason}
            onChange={(event) => setReason(event.target.value)}
            placeholder="Player withdrew, duplicate payment, league cancellation…"
          />
        </FormField>
      </ConfirmDialog>
    </>
  );
}

export function ReleaseReservationsButton({ seasonId }: { seasonId?: string }) {
  const router = useRouter();
  const [busy, setBusy] = React.useState(false);

  const release = async () => {
    setBusy(true);
    try {
      const result = await adminReleaseReservationsAction(seasonId);
      if (!result.ok) {
        toast.error(result.error);
        return;
      }
      toast.success(
        `Released ${result.data.released} expired reservation(s); ${result.data.expiredRegistrations} registration(s) expired`,
      );
      router.refresh();
    } catch {
      toast.error("Could not release expired reservations.");
    } finally {
      setBusy(false);
    }
  };

  return (
    <Button type="button" variant="secondary" size="sm" loading={busy} onClick={release}>
      Release expired reservations
    </Button>
  );
}
