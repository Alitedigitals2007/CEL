import type { Metadata } from "next";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { ArrowLeft } from "lucide-react";
import { MockCheckout } from "@/components/public/mock-checkout";
import { getRegistrationSummaryByReference } from "@/lib/registration/registration-service";
import { canUseMockPayments } from "@/lib/payments/paystack";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Test checkout",
  robots: { index: false, follow: false },
};

export default async function MockCheckoutPage({
  params,
}: {
  params: Promise<{ reference: string }>;
}) {
  if (!canUseMockPayments()) notFound();
  const { reference } = await params;
  const summary = await getRegistrationSummaryByReference(decodeURIComponent(reference));
  if (!summary) notFound();
  if (summary.registrationStatus === "active") {
    redirect(`/register/success?reference=${encodeURIComponent(summary.reference)}`);
  }
  if (summary.paymentStatus === "success" || summary.paymentStatus === "failed") {
    redirect(`/register/callback?reference=${encodeURIComponent(summary.reference)}`);
  }

  return (
    <section className="mx-auto max-w-2xl px-4 py-12 sm:px-6 sm:py-16 lg:px-8">
      <Link
        href="/register"
        className="inline-flex items-center gap-1.5 text-sm text-muted transition-colors hover:text-ink"
      >
        <ArrowLeft className="size-4" aria-hidden="true" /> Back to registration
      </Link>
      <div className="mt-6">
        <MockCheckout
          reference={summary.reference}
          amountKobo={summary.amountKobo}
          seasonLabel={summary.season.name}
          participantName={summary.participant.fullName}
          games={summary.selections.map((game) => ({
            name: game.name,
            gamingUsername: game.gamingUsername,
          }))}
        />
      </div>
    </section>
  );
}
