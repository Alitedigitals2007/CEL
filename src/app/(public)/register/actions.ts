"use server";

import {
  completeMockPayment,
  initializeRegistration,
  verifyPayment,
  type InitializeRegistrationResult,
  type VerifyPaymentOutcome,
} from "@/lib/registration/registration-service";
import { mockPaymentOutcomeSchema } from "@/lib/validation/registration";
import type { ActionResult } from "@/lib/seasons/errors";

export async function initializeRegistrationAction(
  input: unknown,
): Promise<InitializeRegistrationResult> {
  return initializeRegistration(input);
}

export async function verifyPaymentAction(reference: string): Promise<VerifyPaymentOutcome> {
  if (typeof reference !== "string" || reference.trim().length === 0) {
    return { ok: false, error: "Missing payment reference." };
  }
  return verifyPayment(reference.trim());
}

export async function completeMockPaymentAction(
  input: unknown,
): Promise<ActionResult<{ status: string }>> {
  const parsed = mockPaymentOutcomeSchema.safeParse(input);
  if (!parsed.success) {
    return { ok: false, error: "Invalid test payment request." };
  }
  return completeMockPayment(parsed.data.reference, parsed.data.outcome);
}
