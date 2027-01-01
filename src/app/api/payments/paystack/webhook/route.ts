import { and, eq, isNotNull } from "drizzle-orm";
import { getDb } from "@/db";
import { paymentWebhookEvents } from "@/db/schema";
import { verifyPaystackWebhookSignature, sanitizePaystackPayload } from "@/lib/payments/paystack";
import { handlePaymentWebhook } from "@/lib/registration/registration-service";
import { ServiceError } from "@/lib/seasons/errors";

export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  const rawBody = await request.text();
  if (!rawBody || rawBody.length > 1_000_000) {
    return Response.json({ error: "Invalid webhook payload" }, { status: 400 });
  }

  let payload: Record<string, unknown>;
  try {
    const parsed = JSON.parse(rawBody) as unknown;
    if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) {
      return Response.json({ error: "Invalid webhook payload" }, { status: 400 });
    }
    payload = parsed as Record<string, unknown>;
  } catch {
    return Response.json({ error: "Invalid JSON" }, { status: 400 });
  }

  const signature = request.headers.get("x-paystack-signature");
  const signatureValid = verifyPaystackWebhookSignature(rawBody, signature);
  const eventType = typeof payload.event === "string" ? payload.event : "unknown";
  const data =
    payload.data && typeof payload.data === "object" && !Array.isArray(payload.data)
      ? (sanitizePaystackPayload(payload.data as Record<string, unknown>) ?? {})
      : {};
  const reference = typeof data.reference === "string" ? data.reference : null;
  const eventId =
    data.id !== undefined && data.id !== null
      ? `${eventType}:${String(data.id)}`
      : typeof payload.id === "string"
        ? payload.id
        : null;

  const db = await getDb();
  const [eventRow] = await db
    .insert(paymentWebhookEvents)
    .values({
      provider: "paystack",
      eventId,
      eventType,
      reference,
      payload: sanitizePaystackPayload(payload) ?? {},
      signatureValid,
      error: signatureValid ? null : "Invalid webhook signature",
    })
    .returning();

  if (!signatureValid) {
    return Response.json({ error: "Invalid webhook signature" }, { status: 401 });
  }

  if (eventId) {
    const [duplicate] = await db
      .select({ id: paymentWebhookEvents.id })
      .from(paymentWebhookEvents)
      .where(
        and(
          eq(paymentWebhookEvents.provider, "paystack"),
          eq(paymentWebhookEvents.eventId, eventId),
          isNotNull(paymentWebhookEvents.processedAt),
        ),
      )
      .limit(1);
    if (duplicate && duplicate.id !== eventRow.id) {
      await db
        .update(paymentWebhookEvents)
        .set({ processedAt: new Date(), error: "Duplicate webhook ignored" })
        .where(eq(paymentWebhookEvents.id, eventRow.id));
      return Response.json({ received: true, duplicate: true });
    }
  }

  try {
    const result = await handlePaymentWebhook({ eventType, reference, data });
    await db
      .update(paymentWebhookEvents)
      .set({ processedAt: new Date(), error: null })
      .where(eq(paymentWebhookEvents.id, eventRow.id));
    return Response.json({ received: true, ...result });
  } catch (error) {
    const message =
      error instanceof ServiceError
        ? error.message
        : error instanceof Error
          ? error.message
          : "Webhook processing failed";
    await db
      .update(paymentWebhookEvents)
      .set({
        processedAt: error instanceof ServiceError ? new Date() : null,
        error: message,
      })
      .where(eq(paymentWebhookEvents.id, eventRow.id));
    if (error instanceof ServiceError) {
      return Response.json({ received: true, processed: false, message });
    }
    console.error("[paystack-webhook] processing failed", error);
    return Response.json({ error: "Webhook processing failed" }, { status: 500 });
  }
}
