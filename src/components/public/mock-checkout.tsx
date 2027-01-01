"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { FlaskConical, ShieldAlert } from "lucide-react";
import { toast } from "sonner";
import { completeMockPaymentAction } from "@/app/(public)/register/actions";
import { Button } from "@/components/ui/button";
import { formatNaira } from "@/lib/utils";

export function MockCheckout({
  reference,
  amountKobo,
  seasonLabel,
  participantName,
  games,
}: {
  reference: string;
  amountKobo: number;
  seasonLabel: string;
  participantName: string;
  games: { name: string; gamingUsername: string }[];
}) {
  const router = useRouter();
  const [busy, setBusy] = React.useState<"success" | "failed" | null>(null);
  const [error, setError] = React.useState<string | null>(null);

  const complete = async (outcome: "success" | "failed") => {
    setBusy(outcome);
    setError(null);
    const result = await completeMockPaymentAction({ reference, outcome });
    if (!result.ok) {
      setError(result.error);
      setBusy(null);
      return;
    }
    toast[outcome === "success" ? "success" : "error"](
      outcome === "success" ? "Test payment approved" : "Test payment declined",
    );
    router.push(`/register/callback?reference=${encodeURIComponent(reference)}`);
  };

  return (
    <div className="panel-strong rounded-3xl p-6 sm:p-8">
      <div className="flex items-start gap-3">
        <span className="flex size-11 shrink-0 items-center justify-center rounded-2xl border border-warning/30 bg-warning/10 text-warning">
          <FlaskConical className="size-5" aria-hidden="true" />
        </span>
        <div>
          <p className="eyebrow text-warning">Development checkout</p>
          <h2 className="heading-display mt-1 text-2xl font-bold text-ink">
            Simulate Paystack payment
          </h2>
          <p className="mt-2 text-sm leading-relaxed text-muted">
            No live Paystack key is configured, so CEL is showing a local payment simulator. The
            same server-side verification and activation flow runs when you approve the test
            payment.
          </p>
        </div>
      </div>

      <div className="mt-6 flex items-start gap-2.5 rounded-xl border border-warning/25 bg-warning/[0.06] px-4 py-3 text-xs leading-relaxed text-warning">
        <ShieldAlert className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
        <span>
          This simulator is for local development only. Set <code>PAYSTACK_SECRET_KEY</code> to
          collect real payments through Paystack.
        </span>
      </div>

      {error && (
        <div role="alert" className="mt-4 rounded-xl border border-danger/30 bg-danger/10 px-4 py-3 text-sm text-danger">
          {error}
        </div>
      )}

      <dl className="mt-6 space-y-3 rounded-2xl border border-line bg-night-950/50 p-5 text-sm">
        <div className="flex justify-between gap-4">
          <dt className="text-faint">Season</dt>
          <dd className="text-right font-medium text-ink">{seasonLabel}</dd>
        </div>
        <div className="flex justify-between gap-4">
          <dt className="text-faint">Player</dt>
          <dd className="text-right font-medium text-ink">{participantName}</dd>
        </div>
        <div className="flex justify-between gap-4">
          <dt className="text-faint">Reference</dt>
          <dd className="text-right font-mono text-xs text-muted">{reference}</dd>
        </div>
        <div className="border-t border-line pt-3">
          <dt className="text-faint">Games</dt>
          <dd className="mt-2 space-y-1.5">
            {games.map((game) => (
              <div key={game.gamingUsername} className="flex justify-between gap-4">
                <span className="text-ink/90">{game.name}</span>
                <span className="font-mono text-xs text-muted">{game.gamingUsername}</span>
              </div>
            ))}
          </dd>
        </div>
        <div className="flex items-center justify-between gap-4 border-t border-line pt-3">
          <dt className="font-semibold text-ink">Total</dt>
          <dd className="font-display text-xl font-bold text-ink">{formatNaira(amountKobo)}</dd>
        </div>
      </dl>

      <div className="mt-6 grid gap-3 sm:grid-cols-2">
        <Button
          type="button"
          variant="primary"
          size="lg"
          loading={busy === "success"}
          disabled={busy !== null}
          onClick={() => complete("success")}
        >
          Approve test payment
        </Button>
        <Button
          type="button"
          variant="secondary"
          size="lg"
          loading={busy === "failed"}
          disabled={busy !== null}
          onClick={() => complete("failed")}
        >
          Decline test payment
        </Button>
      </div>
    </div>
  );
}
