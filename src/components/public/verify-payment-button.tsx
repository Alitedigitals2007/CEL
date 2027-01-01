"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { RefreshCw } from "lucide-react";
import { toast } from "sonner";
import { verifyPaymentAction } from "@/app/(public)/register/actions";
import { Button } from "@/components/ui/button";

export function VerifyPaymentButton({ reference }: { reference: string }) {
  const router = useRouter();
  const [busy, setBusy] = React.useState(false);

  const verify = async () => {
    setBusy(true);
    try {
      const result = await verifyPaymentAction(reference);
      if (!result.ok) {
        toast.error(result.error);
        return;
      }
      if (result.data.status === "active") {
        toast.success("Payment confirmed — registration active");
      } else if (result.data.status === "pending") {
        toast.info("Payment is still pending with Paystack. Try again in a moment.");
      } else {
        toast.error("This payment was not successful.");
      }
      router.refresh();
    } catch {
      toast.error("Could not check the payment. Please try again.");
    } finally {
      setBusy(false);
    }
  };

  return (
    <Button type="button" variant="primary" size="lg" loading={busy} onClick={verify}>
      <RefreshCw aria-hidden="true" /> Check payment status
    </Button>
  );
}
