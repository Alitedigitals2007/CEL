import type { Metadata } from "next";
import Link from "next/link";
import {
  CircleAlert,
  Clock3,
  CheckCircle2,
  CalendarDays,
  UserRound,
  ArrowRight,
  Gamepad2,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { verifyPayment, getRegistrationSummaryByReference, type VerifyPaymentOutcome } from "@/lib/registration/registration-service";
import { formatDateTime } from "@/lib/datetime";
import { formatNaira } from "@/lib/utils";
import { CelPlayerIdCard } from "@/components/public/cel-player-id-card";
import { VerifyPaymentButton } from "@/components/public/verify-payment-button";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Register",
  robots: { index: false, follow: false },
};

const STATUS_COPY: Record<string, { label: string; tone: string }> = {
  pending_payment: { label: "Payment pending", tone: "text-warning" },
  active: { label: "Registration active", tone: "text-success" },
  cancelled: { label: "Registration cancelled", tone: "text-danger" },
  expired: { label: "Reservation expired", tone: "text-danger" },
  withdrawn: { label: "Registration withdrawn", tone: "text-muted" },
};

export default async function RegistrationCallbackPage({
  searchParams,
}: {
  searchParams: Promise<{ reference?: string; trxref?: string }>;
}) {
  const params = await searchParams;
  const rawRef = (params.reference ?? params.trxref ?? "") as string | string[] | undefined;
  const reference = (Array.isArray(rawRef) ? (rawRef[rawRef.length - 1] ?? "") : rawRef ?? "").trim();

  if (!reference) {
    return (
      <section className="mx-auto flex max-w-xl flex-col items-center px-4 py-20 text-center sm:px-6">
        <span className="flex size-14 items-center justify-center rounded-2xl border border-warning/30 bg-warning/10 text-warning">
          <CircleAlert className="size-6" aria-hidden="true" />
        </span>
        <h1 className="heading-display mt-5 text-3xl font-bold text-ink">Registration reference not found</h1>
        <p className="mt-3 text-sm leading-relaxed text-muted">Check the link in your payment confirmation, or start a new registration if you have not completed payment yet.</p>
        <Button asChild variant="primary" className="mt-6">
          <Link href="/register">Go to registration</Link>
        </Button>
      </section>
    );
  }

  let result: VerifyPaymentOutcome;
  try {
    result = await verifyPayment(reference);
  } catch (err) {
    console.error("[callback] verifyPayment threw:", err);
    result = { ok: false, error: "Could not verify the payment. Please try again." };
  }

  if (!result.ok) {
    return (
      <section className="mx-auto flex max-w-xl flex-col items-center px-4 py-20 text-center sm:px-6">
        <span className="flex size-14 items-center justify-center rounded-2xl border border-warning/30 bg-warning/10 text-warning">
          <CircleAlert className="size-6" aria-hidden="true" />
        </span>
        <h1 className="heading-display mt-5 text-3xl font-bold text-ink">We could not confirm your payment</h1>
        <p className="mt-3 text-sm leading-relaxed text-muted">{result.error}</p>
        <p className="mt-2 text-xs leading-relaxed text-faint">Reference: <span className="font-mono">{reference}</span></p>
        <div className="mt-6 flex flex-wrap justify-center gap-3">
          <Button asChild variant="primary"><Link href={`/register/success?reference=${encodeURIComponent(reference)}`}>View payment status</Link></Button>
          <Button asChild variant="secondary"><Link href="/register">Back to registration</Link></Button>
        </div>
      </section>
    );
  }

  const registrationSummary = await getRegistrationSummaryByReference(reference);

  const active = registrationSummary?.registrationStatus === "active";
  const pending = registrationSummary?.registrationStatus === "pending_payment";
  const statusMeta = STATUS_COPY[registrationSummary?.registrationStatus ?? ""] ?? { label: registrationSummary?.registrationStatus ?? "Unknown", tone: "text-muted" };
  const seasonLabel = `${registrationSummary?.season.name}${registrationSummary?.season.edition ? ` · ${registrationSummary?.season.edition}` : ""}`;
  const participant = registrationSummary?.participant;
  const celPlayerId = participant?.celPlayerId ?? "N/A";
  const playerName = participant?.fullName ?? "N/A";
  const email = participant?.email ?? "N/A";

  return (
    <section className="relative overflow-hidden">
      <div className="pointer-events-none absolute inset-0 -z-10">
        <div className="bg-grid mask-fade-b absolute inset-0 opacity-50" />
        <div className="absolute -top-32 left-1/2 size-[28rem] -translate-x-1/2 rounded-full bg-brand/20 blur-[120px]" />
      </div>

      <div className="mx-auto max-w-4xl px-4 py-12 sm:px-6 sm:py-16 lg:px-8">
        <div className="text-center">
          <Badge variant={active ? "success" : pending ? "warning" : "danger"} size="lg" dot>
            {statusMeta.label}
          </Badge>
          <h1 className="heading-display mt-4 text-3xl font-bold text-ink sm:text-5xl">
            {active ? (
              <>
                You&apos;re in.
                <br /> Your slot is locked.
              </>
            ) : pending ? (
              <>
                Payment pending.
                <br /> Your slot is held.
              </>
            ) : (
              <>
                Payment not completed.
                <br /> You can try again.
              </>
            )}
          </h1>
          <p className="mx-auto mt-4 max-w-2xl text-sm leading-relaxed text-muted sm:text-base">
            {active
              ? `Your registration for ${seasonLabel} is active. Keep your CEL Player ID private — you will use it to access your player portal.`
              : pending
                ? `We have not received a successful payment confirmation for ${seasonLabel} yet. If you just paid, check the status below.`
                : `This registration for ${seasonLabel} was not activated. Reserved slots have been released. You can register again while slots remain.`}
          </p>
        </div>

        {active && (
          <div className="mt-8">
            <CelPlayerIdCard celPlayerId={celPlayerId} playerName={playerName} />
          </div>
        )}

        <div className="mt-6 grid gap-5 lg:grid-cols-[1.1fr_0.9fr]">
          <div className="panel rounded-3xl p-6">
            <h2 className="font-display flex items-center gap-2 text-lg font-semibold text-ink">
              <Gamepad2 className="size-4.5 text-volt" aria-hidden="true" /> Selected games
            </h2>
            <ul className="mt-4 space-y-2.5">
              {(registrationSummary?.selections ?? []).map((game) => (
                <li key={game.gameKey} className="flex items-center justify-between gap-4 rounded-2xl border border-line bg-night-950/40 px-4 py-3">
                  <span>
                    <span className="block text-sm font-medium text-ink">{game.name}</span>
                    <span className="block font-mono text-xs text-faint">{game.gamingUsername}</span>
                  </span>
                  <span className="font-display text-sm font-semibold text-ink">{formatNaira(game.feeKobo)}</span>
                </li>
              ))}
            </ul>
            <div className="mt-4 flex items-center justify-between border-t border-line pt-4 text-sm">
              <span className="text-faint">Total</span>
              <span className="font-display text-xl font-bold text-ink">{formatNaira(registrationSummary?.amountKobo ?? 0)}</span>
            </div>
          </div>

          <aside className="space-y-4">
            <div className="panel rounded-3xl p-6">
              <h2 className="font-display text-lg font-semibold text-ink">Registration details</h2>
              <dl className="mt-3 space-y-2.5 text-sm">
                <div className="flex justify-between gap-4">
                  <dt className="text-faint">Season</dt>
                  <dd>{seasonLabel}</dd>
                </div>
                <div className="flex justify-between gap-4">
                  <dt className="text-faint">Player</dt>
                  <dd>{playerName}</dd>
                </div>
                <div className="flex justify-between gap-4">
                  <dt className="text-faint">Email</dt>
                  <dd>{email}</dd>
                </div>
                <div className="flex justify-between gap-4">
                  <dt className="text-faint">Reference</dt>
                  <dd>{reference}</dd>
                </div>
                {registrationSummary?.paidAt && (
                  <div className="flex justify-between gap-4">
                    <dt className="text-faint">Paid</dt>
                    <dd className="text-right text-xs text-muted">{formatDateTime(registrationSummary?.paidAt)}</dd>
                  </div>
                )}
                {registrationSummary?.activatedAt && (
                  <div className="flex justify-between gap-4">
                    <dt className="text-faint">Activated</dt>
                    <dd className="text-right text-xs text-muted">{formatDateTime(registrationSummary?.activatedAt)}</dd>
                  </div>
                )}
              </dl>
              {pending && (
                <div className="mt-5 space-y-3">
                  <p className="flex items-start gap-2 rounded-xl border border-warning/25 bg-warning/[0.06] px-3.5 py-2.5 text-xs leading-relaxed text-warning">
                    <Clock3 className="mt-0.5 size-3.5 shrink-0" aria-hidden="true" />
                    If you have completed payment, check the status. Unpaid slot holds are released automatically when they expire.
                  </p>
                  <VerifyPaymentButton reference={reference} />
                </div>
              )}
            </div>

            {active ? (
              <div className="panel rounded-3xl p-6">
                <h2 className="font-display text-lg font-semibold text-ink">What happens next</h2>
                <ul className="mt-4 space-y-3 text-sm text-muted">
                  <li className="flex items-start gap-2.5">
                    <CheckCircle2 className="mt-0.5 size-4 shrink-0 text-volt" aria-hidden="true" />
                    Your game entries are confirmed for {seasonLabel}.
                  </li>
                  <li className="flex items-start gap-2.5">
                    <CalendarDays className="mt-0.5 size-4 shrink-0 text-volt" aria-hidden="true" />
                    Groups and fixtures will be published in your player portal when released.
                  </li>
                  <li className="flex items-start gap-2.5">
                    <UserRound className="mt-0.5 size-4 shrink-0 text-volt" aria-hidden="true" />
                    Use your CEL Player ID on the My Fixtures page to view your matches.
                  </li>
                </ul>
                <div className="mt-5 flex flex-wrap gap-3">
                  <Button asChild variant="primary">
                    <Link href="/my-fixtures">
                      Open My Fixtures <ArrowRight aria-hidden="true" />
                    </Link>
                  </Button>
                  <Button asChild variant="secondary">
                    <Link href={`/seasons/${registrationSummary?.season.slug}`}>View season hub</Link>
                  </Button>
                </div>
              </div>
            ) : pending ? (
              <div className="flex flex-wrap gap-3">
                <Button asChild variant="secondary">
                  <Link href={`/seasons/${registrationSummary?.season.slug}`}>Season hub</Link>
                </Button>
              </div>
            ) : (
              <Button asChild variant="primary" size="lg">
                <Link href="/register">Start a new registration</Link>
              </Button>
            )}
          </aside>
        </div>
      </div>
    </section>
  );
}