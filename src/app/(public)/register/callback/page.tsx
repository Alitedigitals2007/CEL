import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { CircleAlert } from "lucide-react";
import { Button } from "@/components/ui/button";
import { verifyPayment } from "@/lib/registration/registration-service";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Verifying payment",
  robots: { index: false, follow: false },
};

export default async function RegistrationCallbackPage({
  searchParams,
}: {
  searchParams: Promise<{ reference?: string; trxref?: string }>;
}) {
  const params = await searchParams;
  const reference = (params.reference ?? params.trxref ?? "").trim();
  if (!reference) redirect("/register");

  const result = await verifyPayment(reference);
  if (!result.ok) {
    return (
      <section className="mx-auto flex max-w-xl flex-col items-center px-4 py-20 text-center sm:px-6">
        <span className="flex size-14 items-center justify-center rounded-2xl border border-danger/30 bg-danger/10 text-danger">
          <CircleAlert className="size-6" aria-hidden="true" />
        </span>
        <h1 className="heading-display mt-5 text-3xl font-bold text-ink">
          We could not confirm your payment
        </h1>
        <p className="mt-3 text-sm leading-relaxed text-muted">{result.error}</p>
        <p className="mt-2 text-xs leading-relaxed text-faint">
          Reference: <span className="font-mono">{reference}</span>
        </p>
        <div className="mt-6 flex flex-wrap justify-center gap-3">
          <Button asChild variant="primary">
            <Link href={`/register/success?reference=${encodeURIComponent(reference)}`}>
              View payment status
            </Link>
          </Button>
          <Button asChild variant="secondary">
            <Link href="/register">Back to registration</Link>
          </Button>
        </div>
      </section>
    );
  }

  redirect(`/register/success?reference=${encodeURIComponent(reference)}`);
}
