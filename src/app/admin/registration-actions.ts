"use server";

import { getSessionAdmin } from "@/lib/auth/session";
import {
  cancelRegistration,
  markPaymentFailed,
  markPaymentPaidManually,
  refundPayment,
  runReservationCleanup,
  verifyPaymentAsAdmin,
} from "@/lib/registration/admin-service";
import type { ActionResult } from "@/lib/seasons/errors";

async function requireActor() {
  const admin = await getSessionAdmin();
  if (!admin) {
    return { ok: false as const, error: "Your session has expired. Please sign in again." };
  }
  return { ok: true as const, admin };
}

export async function cancelRegistrationAction(
  registrationId: string,
  reason: string,
): Promise<ActionResult<{ status: string }>> {
  const auth = await requireActor();
  if (!auth.ok) return { ok: false, error: auth.error };
  return cancelRegistration(auth.admin, registrationId, reason);
}

export async function adminVerifyPaymentAction(
  reference: string,
): Promise<ActionResult<{ status: string }>> {
  const auth = await requireActor();
  if (!auth.ok) return { ok: false, error: auth.error };
  return verifyPaymentAsAdmin(auth.admin, reference);
}

export async function adminMarkPaymentPaidAction(
  reference: string,
  note: string,
): Promise<ActionResult<{ status: string }>> {
  const auth = await requireActor();
  if (!auth.ok) return { ok: false, error: auth.error };
  return markPaymentPaidManually(auth.admin, reference, note);
}

export async function adminMarkPaymentFailedAction(
  reference: string,
  note: string,
): Promise<ActionResult<{ status: string }>> {
  const auth = await requireActor();
  if (!auth.ok) return { ok: false, error: auth.error };
  return markPaymentFailed(auth.admin, reference, note);
}

export async function adminRefundPaymentAction(
  reference: string,
  reason: string,
): Promise<ActionResult<{ status: string }>> {
  const auth = await requireActor();
  if (!auth.ok) return { ok: false, error: auth.error };
  return refundPayment(auth.admin, reference, reason);
}

export async function adminReleaseReservationsAction(
  seasonId?: string,
): Promise<ActionResult<{ released: number; expiredRegistrations: number }>> {
  const auth = await requireActor();
  if (!auth.ok) return { ok: false, error: auth.error };
  return runReservationCleanup(auth.admin, seasonId);
}
