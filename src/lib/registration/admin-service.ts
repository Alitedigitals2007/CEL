import { and, desc, eq, inArray } from "drizzle-orm";
import { getDb } from "@/db";
import {
  participantGameEntries,
  participants,
  paymentReconciliations,
  paymentTransactions,
  registrations,
  seasonGames,
  seasonSettings,
  seasons,
  slotReservations,
  systemEvents,
} from "@/db/schema";
import { hasPermission } from "@/lib/auth/permissions";
import type { SessionAdmin } from "@/lib/auth/session";
import { logAudit } from "@/lib/auth/audit";
import type { ActionResult } from "@/lib/seasons/errors";
import { ServiceError } from "@/lib/seasons/errors";
import { normalizeConfig } from "@/lib/seasons/setup-mapping";
import {
  PaymentProviderError,
  canUseMockPayments,
  isPaystackConfigured,
  refundPaystackTransaction,
} from "@/lib/payments/paystack";
import { activateManualPayment, releaseExpiredReservations, verifyPayment } from "./registration-service";

export interface AdminRegistrationRow {
  id: string;
  seasonId: string;
  seasonName: string;
  seasonSlug: string;
  participantId: string;
  participantName: string;
  email: string;
  phone: string;
  whatsapp: string;
  celPlayerId: string;
  status: string;
  totalAmountKobo: number;
  paymentReference: string | null;
  activatedAt: Date | null;
  createdAt: Date;
  selections: { gameKey: string; gamingUsername: string }[];
  games: {
    gameKey: string;
    name: string;
    gamingUsername: string;
    status: string;
  }[];
  latestPaymentStatus: string | null;
  latestPaymentReference: string | null;
}

export async function listAdminRegistrations(filters?: {
  seasonId?: string;
  status?: string;
  search?: string;
}): Promise<AdminRegistrationRow[]> {
  try {
    const db = await getDb();
    const conditions = [];
    if (filters?.seasonId) conditions.push(eq(registrations.seasonId, filters.seasonId));
    if (filters?.status) {
      conditions.push(
        eq(
          registrations.status,
          filters.status as typeof registrations.$inferSelect.status,
        ),
      );
    }
    const rows = await db
      .select({ registration: registrations, participant: participants, season: seasons })
      .from(registrations)
      .innerJoin(participants, eq(registrations.participantId, participants.id))
      .innerJoin(seasons, eq(registrations.seasonId, seasons.id))
      .where(conditions.length > 0 ? and(...conditions) : undefined)
      .orderBy(desc(registrations.createdAt));

    if (rows.length === 0) return [];
    const registrationIds = rows.map((row) => row.registration.id);
    const [entryRows, paymentRows, gameRows] = await Promise.all([
      db
        .select()
        .from(participantGameEntries)
        .where(inArray(participantGameEntries.registrationId, registrationIds)),
      db
        .select()
        .from(paymentTransactions)
        .where(inArray(paymentTransactions.registrationId, registrationIds))
        .orderBy(desc(paymentTransactions.createdAt)),
      db.select().from(seasonGames),
    ]);
    const entriesByRegistration = new Map<string, typeof entryRows>();
    for (const entry of entryRows) {
      const list = entriesByRegistration.get(entry.registrationId) ?? [];
      list.push(entry);
      entriesByRegistration.set(entry.registrationId, list);
    }
    const paymentByRegistration = new Map<string, typeof paymentRows>();
    for (const payment of paymentRows) {
      const list = paymentByRegistration.get(payment.registrationId) ?? [];
      list.push(payment);
      paymentByRegistration.set(payment.registrationId, list);
    }
    const gameName = new Map(
      gameRows.map((game) => [`${game.seasonId}:${game.gameKey}`, game.name]),
    );

    const search = filters?.search?.trim().toLowerCase();
    const list: AdminRegistrationRow[] = [];
    for (const { registration, participant, season } of rows) {
      if (search) {
        const haystack = [
          participant.fullName,
          participant.email,
          participant.phone,
          participant.whatsapp,
          participant.celPlayerId,
          registration.paymentReference ?? "",
        ]
          .join(" ")
          .toLowerCase();
        if (!haystack.includes(search)) continue;
      }
      const payments = paymentByRegistration.get(registration.id) ?? [];
      const entries = entriesByRegistration.get(registration.id) ?? [];
      const entriesByKey = new Map(entries.map((entry) => [entry.gameKey, entry]));
      const games = registration.selections.map((selection) => {
        const entry = entriesByKey.get(selection.gameKey);
        return {
          gameKey: selection.gameKey,
          name: gameName.get(`${season.id}:${selection.gameKey}`) ?? selection.gameKey,
          gamingUsername: entry?.gamingUsername ?? selection.gamingUsername,
          status: entry?.status ?? "pending",
        };
      });
      list.push({
        id: registration.id,
        seasonId: season.id,
        seasonName: season.name,
        seasonSlug: season.slug,
        participantId: participant.id,
        participantName: participant.fullName,
        email: participant.email,
        phone: participant.phone,
        whatsapp: participant.whatsapp,
        celPlayerId: participant.celPlayerId,
        status: registration.status,
        totalAmountKobo: registration.totalAmountKobo,
        paymentReference: registration.paymentReference,
        activatedAt: registration.activatedAt,
        createdAt: registration.createdAt,
        selections: registration.selections,
        games,
        latestPaymentStatus: payments[0]?.status ?? null,
        latestPaymentReference: payments[0]?.reference ?? registration.paymentReference,
      });
    }
    return list;
  } catch (error) {
    console.error("[admin-registrations] failed to list registrations", error);
    return [];
  }
}

export interface AdminPaymentRow {
  id: string;
  reference: string;
  status: string;
  provider: string;
  amountKobo: number;
  currency: string;
  channel: string | null;
  paidAt: Date | null;
  createdAt: Date;
  seasonId: string;
  seasonName: string;
  registrationId: string;
  registrationStatus: string;
  participantId: string;
  participantName: string;
  participantEmail: string;
  celPlayerId: string;
}

export async function listAdminPayments(filters?: {
  seasonId?: string;
  status?: string;
  search?: string;
}): Promise<AdminPaymentRow[]> {
  try {
    const db = await getDb();
    const conditions = [];
    if (filters?.seasonId) conditions.push(eq(paymentTransactions.seasonId, filters.seasonId));
    if (filters?.status) {
      conditions.push(
        eq(
          paymentTransactions.status,
          filters.status as typeof paymentTransactions.$inferSelect.status,
        ),
      );
    }
    const rows = await db
      .select({
        payment: paymentTransactions,
        registration: registrations,
        participant: participants,
        season: seasons,
      })
      .from(paymentTransactions)
      .innerJoin(registrations, eq(paymentTransactions.registrationId, registrations.id))
      .innerJoin(participants, eq(paymentTransactions.participantId, participants.id))
      .innerJoin(seasons, eq(paymentTransactions.seasonId, seasons.id))
      .where(conditions.length > 0 ? and(...conditions) : undefined)
      .orderBy(desc(paymentTransactions.createdAt));

    const search = filters?.search?.trim().toLowerCase();
    return rows
      .filter(({ payment, participant }) => {
        if (!search) return true;
        return [payment.reference, participant.fullName, participant.email, participant.celPlayerId]
          .join(" ")
          .toLowerCase()
          .includes(search);
      })
      .map(({ payment, registration, participant, season }) => ({
        id: payment.id,
        reference: payment.reference,
        status: payment.status,
        provider: payment.provider,
        amountKobo: payment.amountKobo,
        currency: payment.currency,
        channel: payment.channel,
        paidAt: payment.paidAt,
        createdAt: payment.createdAt,
        seasonId: season.id,
        seasonName: season.name,
        registrationId: registration.id,
        registrationStatus: registration.status,
        participantId: participant.id,
        participantName: participant.fullName,
        participantEmail: participant.email,
        celPlayerId: participant.celPlayerId,
      }));
  } catch (error) {
    console.error("[admin-payments] failed to list payments", error);
    return [];
  }
}

export interface AdminPlayerRow {
  id: string;
  celPlayerId: string;
  fullName: string;
  email: string;
  phone: string;
  whatsapp: string;
  createdAt: Date;
  registrations: {
    id: string;
    seasonId: string;
    seasonName: string;
    status: string;
    totalAmountKobo: number;
    activatedAt: Date | null;
  }[];
  entries: {
    id: string;
    seasonName: string;
    gameKey: string;
    gameName: string;
    gamingUsername: string;
    status: string;
  }[];
}

export async function listAdminPlayers(filters?: {
  seasonId?: string;
  search?: string;
}): Promise<AdminPlayerRow[]> {
  try {
    const db = await getDb();
    const rows = await db
      .select({
        participant: participants,
        registration: registrations,
        season: seasons,
      })
      .from(participants)
      .leftJoin(registrations, eq(registrations.participantId, participants.id))
      .leftJoin(seasons, eq(registrations.seasonId, seasons.id))
      .orderBy(desc(participants.createdAt));

    const search = filters?.search?.trim().toLowerCase();
    const byId = new Map<string, AdminPlayerRow>();
    for (const { participant, registration, season } of rows) {
      if (
        filters?.seasonId &&
        registration?.seasonId !== filters.seasonId
      ) {
        continue;
      }
      if (search) {
        const haystack = [
          participant.fullName,
          participant.email,
          participant.phone,
          participant.whatsapp,
          participant.celPlayerId,
        ]
          .join(" ")
          .toLowerCase();
        if (!haystack.includes(search)) continue;
      }
      let current = byId.get(participant.id);
      if (!current) {
        current = {
          id: participant.id,
          celPlayerId: participant.celPlayerId,
          fullName: participant.fullName,
          email: participant.email,
          phone: participant.phone,
          whatsapp: participant.whatsapp,
          createdAt: participant.createdAt,
          registrations: [],
          entries: [],
        };
        byId.set(participant.id, current);
      }
      if (registration && season) {
        current.registrations.push({
          id: registration.id,
          seasonId: season.id,
          seasonName: season.name,
          status: registration.status,
          totalAmountKobo: registration.totalAmountKobo,
          activatedAt: registration.activatedAt,
        });
      }
    }

    const ids = [...byId.keys()];
    if (ids.length > 0) {
      const entryRows = await db
        .select({
          entry: participantGameEntries,
          seasonName: seasons.name,
          gameName: seasonGames.name,
        })
        .from(participantGameEntries)
        .innerJoin(seasons, eq(participantGameEntries.seasonId, seasons.id))
        .leftJoin(
          seasonGames,
          and(
            eq(seasonGames.seasonId, participantGameEntries.seasonId),
            eq(seasonGames.gameKey, participantGameEntries.gameKey),
          ),
        )
        .where(inArray(participantGameEntries.participantId, ids));
      for (const { entry, seasonName, gameName } of entryRows) {
        if (filters?.seasonId && entry.seasonId !== filters.seasonId) continue;
        const player = byId.get(entry.participantId);
        if (!player) continue;
        player.entries.push({
          id: entry.id,
          seasonName,
          gameKey: entry.gameKey,
          gameName: gameName ?? entry.gameKey,
          gamingUsername: entry.gamingUsername,
          status: entry.status,
        });
      }
    }

    return [...byId.values()]
      .filter((player) => !filters?.seasonId || player.registrations.length > 0 || player.entries.length > 0)
      .filter((player) => player.registrations.length > 0 || player.entries.length > 0);
  } catch (error) {
    console.error("[admin-players] failed to list players", error);
    return [];
  }
}

export async function cancelRegistration(
  actor: SessionAdmin,
  registrationId: string,
  reason: string,
): Promise<ActionResult<{ status: string }>> {
  if (!hasPermission(actor, "registrations.manage")) {
    return { ok: false, error: "You do not have permission to manage registrations." };
  }
  const note = reason.trim();
  if (note.length < 3) {
    return { ok: false, error: "Enter a short reason for cancelling this registration." };
  }
  try {
    const db = await getDb();
    await db.transaction(async (tx) => {
      const [row] = await tx
        .select({ registration: registrations, participant: participants, season: seasons })
        .from(registrations)
        .innerJoin(participants, eq(registrations.participantId, participants.id))
        .innerJoin(seasons, eq(registrations.seasonId, seasons.id))
        .where(eq(registrations.id, registrationId))
        .limit(1);
      if (!row) throw new ServiceError("Registration not found.", "registration_not_found");
      if (row.registration.status === "cancelled") return;
      const now = new Date();
      await tx
        .update(registrations)
        .set({ status: "cancelled", updatedAt: now })
        .where(eq(registrations.id, registrationId));
      await tx
        .update(slotReservations)
        .set({ status: "released", updatedAt: now })
        .where(
          and(
            eq(slotReservations.registrationId, registrationId),
            eq(slotReservations.status, "active"),
          ),
        );
      await tx
        .update(participantGameEntries)
        .set({ status: "withdrawn", updatedAt: now })
        .where(eq(participantGameEntries.registrationId, registrationId));
      await tx
        .update(paymentTransactions)
        .set({ status: "abandoned", updatedAt: now })
        .where(
          and(
            eq(paymentTransactions.registrationId, registrationId),
            inArray(paymentTransactions.status, ["initialized", "pending"]),
          ),
        );
      await tx.insert(systemEvents).values({
        type: "registration.cancelled",
        message: `Registration cancelled by admin ${actor.name}`,
        payload: { registrationId, reason: note, adminId: actor.id },
        createdAt: now,
      });
      await logAudit(
        {
          adminId: actor.id,
          seasonId: row.season.id,
          action: "registration.cancelled",
          entityType: "registration",
          entityId: registrationId,
          summary: `Cancelled registration for ${row.participant.fullName} (${row.participant.email}) in ${row.season.name}`,
          metadata: { reason: note, previousStatus: row.registration.status },
        },
        tx as unknown as Parameters<typeof logAudit>[1],
      );
    });
    return { ok: true, data: { status: "cancelled" } };
  } catch (error) {
    if (error instanceof ServiceError) return { ok: false, error: error.message };
    console.error("[admin-registrations] cancel failed", error);
    return { ok: false, error: "Could not cancel the registration. Please try again." };
  }
}

export async function verifyPaymentAsAdmin(
  actor: SessionAdmin,
  reference: string,
): Promise<ActionResult<{ status: string }>> {
  if (!hasPermission(actor, "payments.manage")) {
    return { ok: false, error: "You do not have permission to manage payments." };
  }
  try {
    const db = await getDb();
    const [tx] = await db
      .select()
      .from(paymentTransactions)
      .where(eq(paymentTransactions.reference, reference))
      .limit(1);
    if (!tx) return { ok: false, error: "Payment reference not found." };

    const result = await verifyPayment(reference);
    const status = result.ok ? result.data.status : "error";
    await db.insert(paymentReconciliations).values({
      seasonId: tx.seasonId,
      adminId: actor.id,
      reference,
      status,
      note: result.ok
        ? `Verified from admin console (${result.data.status})`
        : result.error,
      amountDifferenceKobo: 0,
    });
    await logAudit({
      adminId: actor.id,
      seasonId: tx.seasonId,
      action: "payment.reconciled",
      entityType: "payment",
      entityId: tx.id,
      summary: result.ok
        ? `Checked payment ${reference} — status ${result.data.status}`
        : `Payment verification failed for ${reference}: ${result.error}`,
      metadata: { reference, status },
    });
    if (!result.ok) return result;
    return { ok: true, data: { status } };
  } catch (error) {
    console.error("[admin-payments] verify failed", error);
    return { ok: false, error: "Could not verify the payment. Please try again." };
  }
}

export async function markPaymentPaidManually(
  actor: SessionAdmin,
  reference: string,
  note: string,
): Promise<ActionResult<{ status: string }>> {
  if (!hasPermission(actor, "payments.manage")) {
    return { ok: false, error: "You do not have permission to manage payments." };
  }
  const trimmed = note.trim();
  if (trimmed.length < 3) {
    return { ok: false, error: "Enter a short note explaining how this payment was received." };
  }
  try {
    const db = await getDb();
    const [payment] = await db
      .select()
      .from(paymentTransactions)
      .where(eq(paymentTransactions.reference, reference))
      .limit(1);
    if (!payment) return { ok: false, error: "Payment reference not found." };

    const result = await activateManualPayment(reference, {
      adminId: actor.id,
      adminName: actor.name,
      note: trimmed,
    });
    if (!result.ok) return result;

    await db.insert(paymentReconciliations).values({
      seasonId: payment.seasonId,
      adminId: actor.id,
      reference,
      status: "success",
      note: `Marked paid manually: ${trimmed}`,
      amountDifferenceKobo: 0,
    });

    await logAudit({
      adminId: actor.id,
      seasonId: payment.seasonId,
      action: "payment.marked_paid_manually",
      entityType: "payment",
      entityId: payment.id,
      summary: `Marked payment ${reference} as paid manually`,
      metadata: { reference, note: trimmed },
    });

    return { ok: true, data: { status: "success" } };
  } catch (error) {
    console.error("[admin-payments] manual paid error", error);
    return { ok: false, error: "Could not mark the payment as paid. Please try again." };
  }
}

export async function markPaymentFailed(
  actor: SessionAdmin,
  reference: string,
  note: string,
): Promise<ActionResult<{ status: string }>> {
  if (!hasPermission(actor, "payments.manage")) {
    return { ok: false, error: "You do not have permission to manage payments." };
  }
  const trimmed = note.trim();
  if (trimmed.length < 3) {
    return { ok: false, error: "Enter a short note explaining this reconciliation." };
  }
  try {
    const db = await getDb();
    await db.transaction(async (tx) => {
      const [payment] = await tx
        .select()
        .from(paymentTransactions)
        .where(eq(paymentTransactions.reference, reference))
        .limit(1);
      if (!payment) throw new ServiceError("Payment reference not found.", "payment_not_found");
      if (payment.status === "success") {
        throw new ServiceError(
          "A successful payment cannot be marked failed from this screen.",
          "payment_successful",
        );
      }
      const now = new Date();
      await tx
        .update(paymentTransactions)
        .set({ status: "failed", updatedAt: now })
        .where(eq(paymentTransactions.id, payment.id));
      await tx
        .update(slotReservations)
        .set({ status: "released", updatedAt: now })
        .where(
          and(
            eq(slotReservations.registrationId, payment.registrationId),
            eq(slotReservations.status, "active"),
          ),
        );
      await tx
        .update(registrations)
        .set({ status: "cancelled", updatedAt: now })
        .where(
          and(
            eq(registrations.id, payment.registrationId),
            eq(registrations.status, "pending_payment"),
          ),
        );
      await tx.insert(paymentReconciliations).values({
        seasonId: payment.seasonId,
        adminId: actor.id,
        reference,
        status: "failed",
        note: trimmed,
        amountDifferenceKobo: 0,
      });
      await logAudit(
        {
          adminId: actor.id,
          seasonId: payment.seasonId,
          action: "payment.marked_failed",
          entityType: "payment",
          entityId: payment.id,
          summary: `Marked payment ${reference} as failed`,
          metadata: { reference, note: trimmed },
        },
        tx as unknown as Parameters<typeof logAudit>[1],
      );
    });
    return { ok: true, data: { status: "failed" } };
  } catch (error) {
    if (error instanceof ServiceError) return { ok: false, error: error.message };
    console.error("[admin-payments] mark failed error", error);
    return { ok: false, error: "Could not update the payment. Please try again." };
  }
}

export async function refundPayment(
  actor: SessionAdmin,
  reference: string,
  reason: string,
): Promise<ActionResult<{ status: string }>> {
  if (!hasPermission(actor, "payments.manage")) {
    return { ok: false, error: "You do not have permission to manage payments." };
  }
  const trimmed = reason.trim();
  if (trimmed.length < 3) {
    return { ok: false, error: "Enter a short reason for this refund." };
  }
  try {
    const db = await getDb();
    const [payment] = await db
      .select()
      .from(paymentTransactions)
      .where(eq(paymentTransactions.reference, reference))
      .limit(1);
    if (!payment) return { ok: false, error: "Payment reference not found." };
    if (payment.status !== "success") {
      return { ok: false, error: "Only successful payments can be refunded." };
    }

    const payload = payment.providerPayload ?? {};
    const initialization =
      (payload.initialization as Record<string, unknown> | undefined) ?? {};
    const verification =
      (payload.verification as Record<string, unknown> | undefined) ?? {};
    const providerTransactionId =
      String(initialization.id ?? verification.id ?? payment.reference) || payment.reference;

    if (isPaystackConfigured()) {
      await refundPaystackTransaction({
        transaction: providerTransactionId,
        reason: trimmed,
      });
    } else if (!canUseMockPayments()) {
      return { ok: false, error: "Paystack refunds are not available." };
    }

    const now = new Date();
    await db.transaction(async (tx) => {
      await tx
        .update(paymentTransactions)
        .set({
          status: "reversed",
          providerPayload: {
            ...payment.providerPayload,
            refund: { reason: trimmed, refundedAt: now.toISOString() },
          },
          updatedAt: now,
        })
        .where(eq(paymentTransactions.id, payment.id));
      await tx.insert(paymentReconciliations).values({
        seasonId: payment.seasonId,
        adminId: actor.id,
        reference,
        status: "refunded",
        note: trimmed,
        amountDifferenceKobo: 0,
      });
      await logAudit(
        {
          adminId: actor.id,
          seasonId: payment.seasonId,
          action: "payment.refunded",
          entityType: "payment",
          entityId: payment.id,
          summary: `Refund started for payment ${reference}`,
          metadata: { reference, reason: trimmed },
        },
        tx as unknown as Parameters<typeof logAudit>[1],
      );
    });
    return { ok: true, data: { status: "reversed" } };
  } catch (error) {
    if (error instanceof ServiceError) return { ok: false, error: error.message };
    if (error instanceof PaymentProviderError) {
      return { ok: false, error: error.message };
    }
    console.error("[admin-payments] refund failed", error);
    return { ok: false, error: "Could not start the refund. Please try again." };
  }
}

export async function runReservationCleanup(
  actor: SessionAdmin,
  seasonId?: string,
): Promise<ActionResult<{ released: number; expiredRegistrations: number }>> {
  if (!hasPermission(actor, "registrations.manage") && !hasPermission(actor, "payments.manage")) {
    return { ok: false, error: "You do not have permission to release reservations." };
  }
  try {
    const db = await getDb();
    const result = await db.transaction(async (tx) => {
      const released = await releaseExpiredReservations(tx, { seasonId });
      await logAudit(
        {
          adminId: actor.id,
          seasonId: seasonId ?? null,
          action: "reservations.expired_released",
          entityType: "slot_reservation",
          summary: `Released ${released.released} expired reservation(s)`,
          metadata: released,
        },
        tx as unknown as Parameters<typeof logAudit>[1],
      );
      return released;
    });
    return { ok: true, data: result };
  } catch (error) {
    console.error("[admin-registrations] reservation cleanup failed", error);
    return { ok: false, error: "Could not release expired reservations." };
  }
}

export async function getRegistrationSeasonOptions() {
  try {
    const db = await getDb();
    const rows = await db
      .select({ id: seasons.id, name: seasons.name, edition: seasons.edition, status: seasons.status })
      .from(seasons)
      .orderBy(desc(seasons.seasonNumber), desc(seasons.createdAt));
    return rows;
  } catch (error) {
    console.error("[admin-registrations] season options failed", error);
    return [];
  }
}

export async function listWebhookEvents(limit = 20) {
  try {
    const db = await getDb();
    const { paymentWebhookEvents } = await import("@/db/schema");
    return await db
      .select()
      .from(paymentWebhookEvents)
      .orderBy(desc(paymentWebhookEvents.createdAt))
      .limit(limit);
  } catch (error) {
    console.error("[admin-payments] webhook events failed", error);
    return [];
  }
}

export async function getSeasonPaymentConfig(seasonId: string) {
  const db = await getDb();
  const [row] = await db
    .select({ settings: seasonSettings.settings })
    .from(seasonSettings)
    .where(eq(seasonSettings.seasonId, seasonId))
    .limit(1);
  return normalizeConfig(row?.settings);
}
