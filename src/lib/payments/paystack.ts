import { createHmac, randomBytes, timingSafeEqual } from "node:crypto";
import { resolveAppUrl } from "@/lib/app-url";

export type PaystackMode = "live" | "mock";
export type ProviderPaymentStatus = "success" | "failed" | "abandoned" | "pending" | "reversed";

export interface PaystackInitializeResult {
  authorizationUrl: string;
  accessCode: string;
  reference: string;
  raw: Record<string, unknown>;
}

export interface PaystackVerifyResult {
  status: ProviderPaymentStatus;
  amountKobo: number;
  currency: string;
  reference: string;
  paidAt: Date | null;
  channel: string | null;
  raw: Record<string, unknown>;
}

export class PaymentProviderError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "PaymentProviderError";
  }
}

const PAYSTACK_API = "https://api.paystack.co";

export function getPaystackMode(): PaystackMode {
  return process.env.PAYSTACK_SECRET_KEY?.trim() ? "live" : "mock";
}

export function isPaystackConfigured(): boolean {
  return getPaystackMode() === "live";
}

export function canUseMockPayments(): boolean {
  if (isPaystackConfigured()) return false;
  // Local development and demos run without live credentials. Set
  // PAYSTACK_SECRET_KEY before deployment so real payments are verified live.
  return process.env.CEL_DISABLE_MOCK_PAYMENTS !== "1";
}

export function getAppBaseUrl(): string {
  return resolveAppUrl(process.env.NEXT_PUBLIC_APP_URL).replace(/\/+$/, "");
}

export function generatePaymentReference(seasonNumber?: number): string {
  const prefix = seasonNumber ? `CEL-S${seasonNumber}` : "CEL";
  return `${prefix}-${Date.now().toString(36).toUpperCase()}-${randomBytes(6).toString("hex").toUpperCase()}`;
}

export async function initializePaystackTransaction(input: {
  email: string;
  amountKobo: number;
  reference: string;
  callbackUrl: string;
  metadata?: Record<string, unknown>;
}): Promise<PaystackInitializeResult> {
  if (getPaystackMode() === "mock") {
    if (!canUseMockPayments()) {
      throw new PaymentProviderError("Paystack is not configured.");
    }
    return {
      authorizationUrl: `${getAppBaseUrl()}/register/checkout/${encodeURIComponent(input.reference)}`,
      accessCode: `mock_${randomBytes(8).toString("hex")}`,
      reference: input.reference,
      raw: { mock: true },
    };
  }

  const secret = process.env.PAYSTACK_SECRET_KEY!.trim();
  let response: Response;
  try {
    response = await fetch(`${PAYSTACK_API}/transaction/initialize`, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${secret}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        email: input.email,
        amount: input.amountKobo,
        reference: input.reference,
        callback_url: input.callbackUrl,
        currency: "NGN",
        metadata: input.metadata ?? {},
      }),
      signal: AbortSignal.timeout(15_000),
      cache: "no-store",
    });
  } catch (error) {
    throw new PaymentProviderError(
      error instanceof Error && error.name === "TimeoutError"
        ? "Paystack did not respond in time. Please try again."
        : "Could not reach Paystack. Check your connection and try again.",
    );
  }

  const body = (await response.json().catch(() => null)) as {
    status?: boolean;
    message?: string;
    data?: { authorization_url?: string; access_code?: string; reference?: string };
  } | null;

  if (!response.ok || !body?.status || !body.data?.authorization_url || !body.data?.access_code) {
    throw new PaymentProviderError(body?.message || "Paystack could not start this payment.");
  }

  return {
    authorizationUrl: body.data.authorization_url,
    accessCode: body.data.access_code,
    reference: body.data.reference || input.reference,
    raw: body.data as Record<string, unknown>,
  };
}

export function normalizePaystackStatus(status: unknown): ProviderPaymentStatus {
  switch (String(status ?? "").toLowerCase()) {
    case "success":
      return "success";
    case "failed":
      return "failed";
    case "abandoned":
      return "abandoned";
    case "reversed":
      return "reversed";
    default:
      return "pending";
  }
}

export async function verifyPaystackTransaction(reference: string): Promise<PaystackVerifyResult> {
  const secret = process.env.PAYSTACK_SECRET_KEY?.trim();
  if (!secret) {
    throw new PaymentProviderError("Paystack is not configured.");
  }

  let response: Response;
  try {
    response = await fetch(`${PAYSTACK_API}/transaction/verify/${encodeURIComponent(reference)}`, {
      headers: {
        Authorization: `Bearer ${secret}`,
        "Cache-Control": "no-cache",
      },
      signal: AbortSignal.timeout(15_000),
      cache: "no-store",
    });
  } catch (error) {
    throw new PaymentProviderError(
      error instanceof Error && error.name === "TimeoutError"
        ? "Paystack did not respond in time. Please try again."
        : "Could not reach Paystack to verify this payment. Please try again.",
    );
  }

  const body = (await response.json().catch(() => null)) as {
    status?: boolean;
    message?: string;
    data?: Record<string, unknown>;
  } | null;

  if (!response.ok || !body?.status || !body.data) {
    throw new PaymentProviderError(body?.message || "Paystack could not verify this payment.");
  }

  const data = body.data;
  const paidAtValue = data.paid_at;
  return {
    status: normalizePaystackStatus(data.status),
    amountKobo: Number(data.amount ?? 0),
    currency: String(data.currency ?? "").toUpperCase(),
    reference: String(data.reference ?? reference),
    paidAt: paidAtValue ? new Date(String(paidAtValue)) : null,
    channel: data.channel ? String(data.channel) : null,
    raw: data,
  };
}

const SENSITIVE_KEYS = new Set([
  "authorization",
  "authorization_code",
  "card",
  "token",
  "email",
  "ip_address",
  "cvv",
  "expiry",
  "pin",
  "password",
]);

export function sanitizePaystackPayload(
  payload: Record<string, unknown> | null | undefined,
): Record<string, unknown> | null {
  if (!payload || typeof payload !== "object" || Array.isArray(payload)) return null;
  const safe: Record<string, unknown> = {};
  for (const [key, value] of Object.entries(payload)) {
    if (SENSITIVE_KEYS.has(key)) continue;
    if (Array.isArray(value)) {
      safe[key] = value.map((item) =>
        item && typeof item === "object" && !Array.isArray(item)
          ? sanitizePaystackPayload(item as Record<string, unknown>)
          : item,
      );
    } else if (value && typeof value === "object") {
      safe[key] = sanitizePaystackPayload(value as Record<string, unknown>);
    } else {
      safe[key] = value;
    }
  }
  return safe;
}
export async function refundPaystackTransaction(input: {
  transaction: string;
  reason?: string;
}): Promise<Record<string, unknown>> {
  const secret = process.env.PAYSTACK_SECRET_KEY?.trim();
  if (!secret) {
    throw new PaymentProviderError("Paystack is not configured.");
  }
  let response: Response;
  try {
    response = await fetch(`${PAYSTACK_API}/refund`, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${secret}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        transaction: input.transaction,
        reason: input.reason ?? "",
      }),
      signal: AbortSignal.timeout(15_000),
      cache: "no-store",
    });
  } catch (error) {
    throw new PaymentProviderError(
      error instanceof Error && error.name === "TimeoutError"
        ? "Paystack did not respond in time. Please try again."
        : "Could not reach Paystack to start the refund. Please try again.",
    );
  }
  const body = (await response.json().catch(() => null)) as {
    status?: boolean;
    message?: string;
    data?: Record<string, unknown>;
  } | null;
  if (!response.ok || !body?.status) {
    throw new PaymentProviderError(body?.message || "Paystack could not start the refund.");
  }
  return body.data ?? {};
}
export function verifyPaystackWebhookSignature(
  rawBody: string,
  signature: string | null | undefined,
): boolean {
  const secret = process.env.PAYSTACK_SECRET_KEY?.trim();
  if (!secret || !signature) return false;
  const expected = createHmac("sha512", secret).update(rawBody).digest("hex");
  const expectedBuffer = Buffer.from(expected, "utf8");
  const providedBuffer = Buffer.from(signature, "utf8");
  if (expectedBuffer.length !== providedBuffer.length) return false;
  return timingSafeEqual(expectedBuffer, providedBuffer);
}
