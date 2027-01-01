"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { LogOut, MessageCircle, Search } from "lucide-react";
import { toast } from "sonner";
import {
  playerLookupAction,
  playerSignOutAction,
} from "@/app/(public)/my-fixtures/actions";
import { Button } from "@/components/ui/button";
import { FormField, Input } from "@/components/ui/input";

export function PlayerLookupForm() {
  const router = useRouter();
  const [celPlayerId, setCelPlayerId] = React.useState("");
  const [error, setError] = React.useState<string | null>(null);
  const [submitting, setSubmitting] = React.useState(false);

  const onSubmit = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setError(null);
    setSubmitting(true);
    try {
      const result = await playerLookupAction({ celPlayerId });
      if (!result.ok) {
        setError(result.error);
        setSubmitting(false);
        return;
      }
      toast.success(`Welcome, ${result.data.name.split(" ")[0]}`);
      router.refresh();
    } catch {
      setError("Could not complete the lookup. Check your connection and try again.");
      setSubmitting(false);
    }
  };

  return (
    <form onSubmit={onSubmit} noValidate className="panel-strong rounded-3xl p-6 sm:p-8">
      <p className="eyebrow">Player portal</p>
      <h2 className="heading-display mt-2 text-2xl font-bold text-ink">
        Enter your CEL Player ID
      </h2>
      <p className="mt-2 max-w-lg text-sm leading-relaxed text-muted">
        Your CEL Player ID was issued when your registration payment was verified. It looks like{" "}
        <span className="font-mono text-ink">CEL-ABCD-EFGH-JKLM</span> and is shown on your
        registration success page.
      </p>
      {error && (
        <div role="alert" className="mt-4 rounded-xl border border-danger/30 bg-danger/10 px-4 py-3 text-sm text-danger">
          {error}
        </div>
      )}
      <div className="mt-5 flex flex-col gap-3 sm:flex-row sm:items-end">
        <FormField label="CEL Player ID" htmlFor="player-cel-id" className="flex-1">
          <Input
            id="player-cel-id"
            value={celPlayerId}
            onChange={(event) => setCelPlayerId(event.target.value.toUpperCase())}
            placeholder="CEL-XXXX-XXXX-XXXX"
            autoComplete="off"
            autoCapitalize="characters"
            spellCheck={false}
            className="font-mono tracking-[0.08em]"
            aria-invalid={Boolean(error) || undefined}
          />
        </FormField>
        <Button type="submit" variant="primary" size="lg" loading={submitting}>
          <Search aria-hidden="true" /> Open my portal
        </Button>
      </div>
    </form>
  );
}

export function ContactOpponentButton({
  opponentName,
  opponentWhatsapp,
  gameName,
  scheduledDate,
  deadlineAt,
}: {
  opponentName: string;
  opponentWhatsapp: string;
  gameName: string;
  scheduledDate: string;
  deadlineAt?: string | null;
}) {
  const [busy, setBusy] = React.useState(false);

  const contact = () => {
    setBusy(true);
    try {
      const digits = opponentWhatsapp.replace(/\D/g, "");
      if (!digits) {
        toast.error("Opponent contact details are unavailable for this fixture.");
        return;
      }
      const message =
        `Hi ${opponentName}, CEL ${gameName} fixture on ${scheduledDate}` +
        (deadlineAt ? ` (deadline ${deadlineAt})` : "") +
        ". Please confirm our match details.";
      const url = `https://wa.me/${digits}?text=${encodeURIComponent(message)}`;
      window.open(url, "_blank", "noopener,noreferrer");
    } catch {
      toast.error("Could not open WhatsApp. Please contact your opponent manually.");
    } finally {
      setBusy(false);
    }
  };

  return (
    <Button
      type="button"
      variant="secondary"
      size="sm"
      loading={busy}
      onClick={contact}
      disabled={!opponentWhatsapp}
    >
      <MessageCircle aria-hidden="true" /> Contact opponent
    </Button>
  );
}

export function PlayerSignOutButton() {
  const router = useRouter();
  const [busy, setBusy] = React.useState(false);

  const signOut = async () => {
    setBusy(true);
    try {
      await playerSignOutAction();
      toast.success("Player portal locked");
      router.refresh();
    } finally {
      setBusy(false);
    }
  };

  return (
    <Button type="button" variant="secondary" size="sm" loading={busy} onClick={signOut}>
      <LogOut aria-hidden="true" /> Lock portal
    </Button>
  );
}
