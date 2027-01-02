import { randomBytes } from "node:crypto";
import { and, count, desc, eq, gt, inArray, lt, ne, or, sql } from "drizzle-orm";
import { getDb, type Database } from "@/db";
import {
  complaints,
  fixtures,
  officialResults,
  participantGameEntries,
  participants,
  paymentTransactions,
  registrations,
  resultSubmissions,
  seasonGames,
  seasonSettings,
  seasons,
  slotReservations,
  systemEvents,
  type RegistrationSelection,
} from "@/db/schema";
import { normalizeConfig } from "@/lib/seasons/setup-mapping";
import { notifyInApp } from "@/lib/notifications";
import type { SeasonStatus } from "@/db/schema/season-config";
import { PUBLIC_STATUSES } from "@/lib/seasons/public-queries";
import { ServiceError, zodFieldErrors, type ActionResult } from "@/lib/seasons/errors";
import { registrationSchema } from "@/lib/validation/registration";
import {
  PaymentProviderError,
  canUseMockPayments,
  generatePaymentReference,
  getAppBaseUrl,
  getPaystackMode,
  initializePaystackTransaction,
  sanitizePaystackPayload,
  verifyPaystackTransaction,
  type PaystackVerifyResult,
} from "@/lib/payments/paystack";

export type DatabaseOrTx =
  | Database
  | Parameters<Parameters<Database["transaction"]>[0]>[0];

const CEL_ALPHABET = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";

export function generateCelPlayerId(): string {
  const bytes = randomBytes(12);
  const chars = Array.from(bytes, (byte) => CEL_ALPHABET[byte & 31]).join("");
  return `CEL-${chars.slice(0, 4)}-${chars.slice(4, 8)}-${chars.slice(8, 12)}`;
}

export interface RegistrationSummary {
  reference: string;
  paymentStatus: string;
  registrationStatus: string;
  amountKobo: number;
  currency: string;
  paidAt: Date | null;
  activatedAt: Date | null;
  season: {
    id: string;
    name: string;
    slug: string;
    edition: string | null;
    seasonNumber: number;
    accentColor: string;
  };
  participant: {
    id: string;
    fullName: string;
    email: string;
    celPlayerId: string;
  };
  selections: {
    gameKey: string;
    name: string;
    gamingUsername: string;
    feeKobo: number;
  }[];
}

export type InitializeRegistrationResult =
  | { ok: true; data: { mode: "redirect"; reference: string; authorizationUrl: string } }
  | { ok: true; data: { mode: "activated"; reference: string } }
  | { ok: false; error: string; fieldErrors?: Record<string, string> };

async function loadRegistrationSeason(conn: DatabaseOrTx, seasonId: string) {
  const [season] = await conn.select().from(seasons).where(eq(seasons.id, seasonId)).limit(1);
  if (!season) throw new ServiceError("That season no longer exists.", "season_not_found");
  const [settingsRow] = await conn
    .select()
    .from(seasonSettings)
    .where(eq(seasonSettings.seasonId, seasonId))
    .limit(1);
  const games = await conn
    .select()
    .from(seasonGames)
    .where(eq(seasonGames.seasonId, seasonId))
    .orderBy(seasonGames.sortOrder);
  return { season, config: normalizeConfig(settingsRow?.settings), games };
}

/**
 * Expire unpaid slot reservations whose hold window has passed and release
 * abandoned registrations / payment attempts. Safe to call repeatedly.
 */
export async function releaseExpiredReservations(
  conn: DatabaseOrTx,
  options?: { seasonId?: string; now?: Date },
): Promise<{ released: number; expiredRegistrations: number }> {
  const now = options?.now ?? new Date();
  const conditions = [
    eq(slotReservations.status, "active"),
    lt(slotReservations.expiresAt, now),
  ];
  if (options?.seasonId) {
    conditions.push(eq(slotReservations.seasonId, options.seasonId));
  }

  const expired = await conn
    .update(slotReservations)
    .set({ status: "expired", updatedAt: now })
    .where(and(...conditions))
    .returning({ registrationId: slotReservations.registrationId });

  if (expired.length === 0) {
    return { released: 0, expiredRegistrations: 0 };
  }

  const registrationIds = [...new Set(expired.map((row) => row.registrationId))];
  const remaining = await conn
    .select({ registrationId: slotReservations.registrationId })
    .from(slotReservations)
    .where(
      and(
        inArray(slotReservations.registrationId, registrationIds),
        eq(slotReservations.status, "active"),
      ),
    )
    .groupBy(slotReservations.registrationId);

  const stillHolding = new Set(remaining.map((row) => row.registrationId));
  const fullyReleased = registrationIds.filter((id) => !stillHolding.has(id));

  if (fullyReleased.length === 0) {
    return { released: expired.length, expiredRegistrations: 0 };
  }

  const nowDate = now;
  const expiredRegs = await conn
    .update(registrations)
    .set({ status: "expired", updatedAt: nowDate })
    .where(
      and(
        inArray(registrations.id, fullyReleased),
        eq(registrations.status, "pending_payment"),
      ),
    )
    .returning({ id: registrations.id });

  await conn
    .update(paymentTransactions)
    .set({ status: "abandoned", updatedAt: nowDate })
    .where(
      and(
        inArray(paymentTransactions.registrationId, fullyReleased),
        inArray(paymentTransactions.status, ["initialized", "pending"]),
      ),
    );

  return { released: expired.length, expiredRegistrations: expiredRegs.length };
}

async function generateUniqueCelPlayerId(conn: DatabaseOrTx): Promise<string> {
  for (let attempt = 0; attempt < 12; attempt += 1) {
    const candidate = generateCelPlayerId();
    const [existing] = await conn
      .select({ id: participants.id })
      .from(participants)
      .where(eq(participants.celPlayerId, candidate))
      .limit(1);
    if (!existing) return candidate;
  }
  throw new ServiceError("Could not generate a player ID. Please try again.", "player_id_failed");
}

async function releaseRegistrationReservations(
  conn: DatabaseOrTx,
  registrationId: string,
  now = new Date(),
): Promise<void> {
  await conn
    .update(slotReservations)
    .set({ status: "released", updatedAt: now })
    .where(
      and(
        eq(slotReservations.registrationId, registrationId),
        eq(slotReservations.status, "active"),
      ),
    );
}

async function createEntriesForRegistration(
  conn: DatabaseOrTx,
  input: {
    seasonId: string;
    registrationId: string;
    participantId: string;
    selections: RegistrationSelection[];
    now: Date;
  },
): Promise<void> {
  const existing = await conn
    .select()
    .from(participantGameEntries)
    .where(eq(participantGameEntries.registrationId, input.registrationId));
  const byGame = new Map(existing.map((entry) => [entry.gameKey, entry]));

  for (const selection of input.selections) {
    const current = byGame.get(selection.gameKey);
    if (current) {
      await conn
        .update(participantGameEntries)
        .set({
          gamingUsername: selection.gamingUsername,
          status: "active",
          updatedAt: input.now,
        })
        .where(eq(participantGameEntries.id, current.id));
    } else {
      await conn.insert(participantGameEntries).values({
        seasonId: input.seasonId,
        registrationId: input.registrationId,
        participantId: input.participantId,
        gameKey: selection.gameKey,
        gamingUsername: selection.gamingUsername,
        status: "active",
        createdAt: input.now,
        updatedAt: input.now,
      });
    }
  }
}

export async function getRegistrationSummaryByReference(
  reference: string,
): Promise<RegistrationSummary | null> {
  const db = await getDb();
  const [row] = await db
    .select({
      tx: paymentTransactions,
      registration: registrations,
      participant: participants,
      season: seasons,
    })
    .from(paymentTransactions)
    .innerJoin(registrations, eq(paymentTransactions.registrationId, registrations.id))
    .innerJoin(participants, eq(paymentTransactions.participantId, participants.id))
    .innerJoin(seasons, eq(paymentTransactions.seasonId, seasons.id))
    .where(eq(paymentTransactions.reference, reference))
    .limit(1);
  if (!row) return null;

  const gameRows = await db
    .select()
    .from(seasonGames)
    .where(eq(seasonGames.seasonId, row.season.id));
  const gameMap = new Map(gameRows.map((game) => [game.gameKey, game]));

  const selections = row.registration.selections.map((selection) => {
    const game = gameMap.get(selection.gameKey);
    return {
      gameKey: selection.gameKey,
      name: game?.name ?? selection.gameKey,
      gamingUsername: selection.gamingUsername,
      feeKobo: game?.feeKobo ?? 0,
    };
  });

  return {
    reference: row.tx.reference,
    paymentStatus: row.tx.status,
    registrationStatus: row.registration.status,
    amountKobo: row.tx.amountKobo,
    currency: row.tx.currency,
    paidAt: row.tx.paidAt,
    activatedAt: row.registration.activatedAt,
    season: {
      id: row.season.id,
      name: row.season.name,
      slug: row.season.slug,
      edition: row.season.edition,
      seasonNumber: row.season.seasonNumber,
      accentColor: row.season.accentColor,
    },
    participant: {
      id: row.participant.id,
      fullName: row.participant.fullName,
      email: row.participant.email,
      celPlayerId: row.participant.celPlayerId,
    },
    selections,
  };
}

export async function initializeRegistration(
  input: unknown,
): Promise<InitializeRegistrationResult> {
  const parsed = registrationSchema.safeParse(input);
  if (!parsed.success) {
    return {
      ok: false,
      error: "Please check your registration details.",
      fieldErrors: zodFieldErrors(parsed.error),
    };
  }
  const data = parsed.data;
  const now = new Date();
  const selections: RegistrationSelection[] = data.games.map((game) => ({
    gameKey: game.gameKey,
    gamingUsername: game.gamingUsername,
  }));

  let prepared:
    | {
        mode: "redirect";
        reference: string;
        registrationId: string;
        participantId: string;
        seasonId: string;
        email: string;
        amountKobo: number;
        seasonNumber: number;
      }
    | {
        mode: "activated";
        reference: string;
      };

  try {
    prepared = await (await getDb()).transaction(async (tx) => {
      const { season, config, games } = await loadRegistrationSeason(tx, data.seasonId);
      if (season.status !== "registration_open") {
        throw new ServiceError(
          "Registration is not open for this season.",
          "registration_closed",
        );
      }
      if (config.branding?.isPublic === false) {
        throw new ServiceError("Registration is not available for this season.", "season_hidden");
      }

      const gameMap = new Map(games.map((game) => [game.gameKey, game]));
      for (const game of games) {
        if (game.gameKey) gameMap.set(game.gameKey, game);
      }
      for (const selection of selections) {
        const game = gameMap.get(selection.gameKey);
        if (!game) {
          throw new ServiceError("One of the selected games is not part of this season.", "game_not_found");
        }
        if (!game.enabled) {
          throw new ServiceError(`${game.name} is not open for registration this season.`, "game_disabled");
        }
      }

      await releaseExpiredReservations(tx, { seasonId: season.id, now });

      const email = data.email.toLowerCase();
      let [participant] = await tx
        .select()
        .from(participants)
        .where(eq(participants.email, email))
        .limit(1);
      let existingRegistration: typeof registrations.$inferSelect | null = null;
      if (participant) {
        const [registration] = await tx
          .select()
          .from(registrations)
          .where(
            and(
              eq(registrations.seasonId, season.id),
              eq(registrations.participantId, participant.id),
            ),
          )
          .limit(1);
        existingRegistration = registration ?? null;
        if (registration?.status === "active") {
          throw new ServiceError(
            "This email is already registered for this season. Use your CEL Player ID on the My Fixtures page.",
            "already_registered",
          );
        }
        if (registration?.status === "withdrawn") {
          throw new ServiceError(
            "This registration was withdrawn. Contact the organising team if you believe this is a mistake.",
            "registration_withdrawn",
          );
        }
        await tx
          .update(participants)
          .set({
            fullName: data.fullName,
            phone: data.phone,
            whatsapp: data.whatsapp,
            updatedAt: now,
          })
          .where(eq(participants.id, participant.id));
      } else {
        const celPlayerId = await generateUniqueCelPlayerId(tx);
        [participant] = await tx
          .insert(participants)
          .values({
            celPlayerId,
            fullName: data.fullName,
            email,
            phone: data.phone,
            whatsapp: data.whatsapp,
            createdAt: now,
            updatedAt: now,
          })
          .returning();
      }

      if (existingRegistration) {
        await releaseRegistrationReservations(tx, existingRegistration.id, now);
        await tx
          .update(paymentTransactions)
          .set({ status: "abandoned", updatedAt: now })
          .where(
            and(
              eq(paymentTransactions.registrationId, existingRegistration.id),
              inArray(paymentTransactions.status, ["initialized", "pending"]),
            ),
          );
      }

      // Capacity must be checked after releasing this registration's previous
      // hold so a returning player is not blocked by their own reservation.
      for (const selection of selections) {
        const game = gameMap.get(selection.gameKey)!;
        const capacity = Math.max(
          1,
          Math.min(game.capacity, config.registration.maxEntriesPerGame || game.capacity),
        );
        const [entryCount] = await tx
          .select({ value: count() })
          .from(participantGameEntries)
          .where(
            and(
              eq(participantGameEntries.seasonId, season.id),
              eq(participantGameEntries.gameKey, game.gameKey),
              eq(participantGameEntries.status, "active"),
            ),
          );
        const [reservationCount] = await tx
          .select({ value: count() })
          .from(slotReservations)
          .where(
            and(
              eq(slotReservations.seasonId, season.id),
              eq(slotReservations.gameKey, game.gameKey),
              eq(slotReservations.status, "active"),
              gt(slotReservations.expiresAt, now),
            ),
          );
        const taken = Number(entryCount?.value ?? 0) + Number(reservationCount?.value ?? 0);
        if (taken >= capacity) {
          throw new ServiceError(
            `${game.name} is full (${capacity} slots). Choose another game or try again later.`,
            "game_full",
          );
        }
      }

      // Prevent duplicate gaming usernames within a game for this season.
      const gameKeys = selections.map((selection) => selection.gameKey);
      const activeEntries = await tx
        .select({
          gameKey: participantGameEntries.gameKey,
          gamingUsername: participantGameEntries.gamingUsername,
        })
        .from(participantGameEntries)
        .where(
          and(
            eq(participantGameEntries.seasonId, season.id),
            inArray(participantGameEntries.gameKey, gameKeys),
            eq(participantGameEntries.status, "active"),
          ),
        );
      const activeUsernames = new Set(
        activeEntries.map((entry) => `${entry.gameKey}:${entry.gamingUsername.toLowerCase()}`),
      );
      const pendingConditions = [
        eq(registrations.seasonId, season.id),
        eq(registrations.status, "pending_payment"),
      ];
      if (existingRegistration) {
        pendingConditions.push(ne(registrations.id, existingRegistration.id));
      }
      const pendingRows = await tx
        .select({ selections: registrations.selections })
        .from(registrations)
        .where(and(...pendingConditions));
      const pendingUsernames = new Set<string>();
      for (const row of pendingRows) {
        for (const selection of row.selections) {
          pendingUsernames.add(`${selection.gameKey}:${selection.gamingUsername.toLowerCase()}`);
        }
      }
      for (const selection of selections) {
        const key = `${selection.gameKey}:${selection.gamingUsername.toLowerCase()}`;
        if (activeUsernames.has(key) || pendingUsernames.has(key)) {
          const game = gameMap.get(selection.gameKey);
          throw new ServiceError(
            `The in-game username “${selection.gamingUsername}” is already in use for ${game?.name ?? "this game"}. Choose a different username.`,
            "username_taken",
          );
        }
      }

      const totalAmountKobo = selections.reduce(
        (sum, selection) => sum + (gameMap.get(selection.gameKey)?.feeKobo ?? 0),
        0,
      );
      const reference = generatePaymentReference(season.seasonNumber);
      const reservationExpiresAt = new Date(
        now.getTime() + Math.max(1, config.registration.slotReservationMinutes) * 60_000,
      );

      let registrationId: string;
      if (existingRegistration) {
        await tx
          .update(registrations)
          .set({
            status: "pending_payment",
            totalAmountKobo,
            paymentReference: reference,
            termsAcceptedAt: now,
            activatedAt: null,
            selections,
            updatedAt: now,
          })
          .where(eq(registrations.id, existingRegistration.id));
        registrationId = existingRegistration.id;
      } else {
        const [created] = await tx
          .insert(registrations)
          .values({
            seasonId: season.id,
            participantId: participant.id,
            status: "pending_payment",
            totalAmountKobo,
            paymentReference: reference,
            termsAcceptedAt: now,
            selections,
            createdAt: now,
            updatedAt: now,
          })
          .returning({ id: registrations.id });
        registrationId = created.id;
      }

      await tx.insert(slotReservations).values(
        selections.map((selection) => ({
          seasonId: season.id,
          gameKey: selection.gameKey,
          registrationId,
          participantId: participant.id,
          status: "active" as const,
          expiresAt: reservationExpiresAt,
          createdAt: now,
          updatedAt: now,
        })),
      );

      await tx.insert(paymentTransactions).values({
        seasonId: season.id,
        registrationId,
        participantId: participant.id,
        reference,
        provider: "paystack",
        amountKobo: totalAmountKobo,
        currency: config.registration.currency || "NGN",
        status: "initialized",
        createdAt: now,
        updatedAt: now,
      });

      if (totalAmountKobo <= 0) {
        await tx
          .update(paymentTransactions)
          .set({
            status: "success",
            paidAt: now,
            channel: "free",
            providerPayload: { free: true },
            updatedAt: now,
          })
          .where(eq(paymentTransactions.reference, reference));
        await tx
          .update(registrations)
          .set({ status: "active", activatedAt: now, updatedAt: now })
          .where(eq(registrations.id, registrationId));
        await createEntriesForRegistration(tx, {
          seasonId: season.id,
          registrationId,
          participantId: participant.id,
          selections,
          now,
        });
        await tx
          .update(slotReservations)
          .set({ status: "converted", updatedAt: now })
          .where(
            and(
              eq(slotReservations.registrationId, registrationId),
              eq(slotReservations.status, "active"),
            ),
          );
        return { mode: "activated" as const, reference };
      }

      return {
        mode: "redirect" as const,
        reference,
        registrationId,
        participantId: participant.id,
        seasonId: season.id,
        email,
        amountKobo: totalAmountKobo,
        seasonNumber: season.seasonNumber,
      };
    });
  } catch (error) {
    if (error instanceof ServiceError) {
      return { ok: false, error: error.message };
    }
    console.error("[registration] initialize failed", error);
    return { ok: false, error: "Could not start your registration. Please try again." };
  }

  if (prepared.mode === "activated") {
    return { ok: true, data: { mode: "activated", reference: prepared.reference } };
  }

  try {
    const initialized = await initializePaystackTransaction({
      email: prepared.email,
      amountKobo: prepared.amountKobo,
      reference: prepared.reference,
      callbackUrl: `${getAppBaseUrl()}/register/callback?reference=${encodeURIComponent(prepared.reference)}`,
      metadata: {
        seasonId: prepared.seasonId,
        registrationId: prepared.registrationId,
        participantId: prepared.participantId,
      },
    });

    const db = await getDb();
    await db
      .update(paymentTransactions)
      .set({
        status: "pending",
        accessCode: initialized.accessCode,
        authorizationUrl: initialized.authorizationUrl,
        providerPayload: { initialization: initialized.raw },
        updatedAt: new Date(),
      })
      .where(eq(paymentTransactions.reference, prepared.reference));

    return {
      ok: true,
      data: {
        mode: "redirect",
        reference: prepared.reference,
        authorizationUrl: initialized.authorizationUrl,
      },
    };
  } catch (error) {
    const message =
      error instanceof PaymentProviderError
        ? error.message
        : "Could not start the payment. Please try again.";
    const db = await getDb();
    try {
      await db.transaction(async (tx) => {
        const now = new Date();
        await tx
          .update(paymentTransactions)
          .set({
            status: "failed",
            providerPayload: { error: message },
            updatedAt: now,
          })
          .where(eq(paymentTransactions.reference, prepared.reference));
        await releaseRegistrationReservations(tx, prepared.registrationId, now);
        await tx
          .update(registrations)
          .set({ status: "cancelled", updatedAt: now })
          .where(
            and(
              eq(registrations.id, prepared.registrationId),
              eq(registrations.status, "pending_payment"),
            ),
          );
      });
    } catch (cleanupError) {
      console.error("[registration] payment init cleanup failed", cleanupError);
    }
    return { ok: false, error: message };
  }
}

export async function completeMockPayment(
  reference: string,
  outcome: "success" | "failed",
): Promise<ActionResult<{ status: string }>> {
  if (!canUseMockPayments()) {
    return { ok: false, error: "Mock payments are not available." };
  }
  try {
    const db = await getDb();
    const [tx] = await db
      .select()
      .from(paymentTransactions)
      .where(eq(paymentTransactions.reference, reference))
      .limit(1);
    if (!tx) return { ok: false, error: "Payment reference not found." };
    if (tx.status === "success") {
      return { ok: true, data: { status: "success" } };
    }
    const now = new Date();
    if (outcome === "success") {
      await db
        .update(paymentTransactions)
        .set({
          status: "success",
          paidAt: now,
          channel: "mock",
          providerPayload: { mock: true, outcome: "success" },
          updatedAt: now,
        })
        .where(eq(paymentTransactions.reference, reference));
      return { ok: true, data: { status: "success" } };
    }

    await db.transaction(async (transaction) => {
      await transaction
        .update(paymentTransactions)
        .set({
          status: "failed",
          providerPayload: { mock: true, outcome: "failed" },
          updatedAt: now,
        })
        .where(eq(paymentTransactions.reference, reference));
      await releaseRegistrationReservations(transaction, tx.registrationId, now);
      await transaction
        .update(registrations)
        .set({ status: "cancelled", updatedAt: now })
        .where(
          and(
            eq(registrations.id, tx.registrationId),
            eq(registrations.status, "pending_payment"),
          ),
        );
    });
    return { ok: true, data: { status: "failed" } };
  } catch (error) {
    console.error("[registration] mock payment failed", error);
    return { ok: false, error: "Could not update the test payment." };
  }
}

async function activateRegistration(
  reference: string,
  provider: {
    amountKobo: number;
    currency: string;
    paidAt: Date | null;
    channel: string | null;
    raw: Record<string, unknown>;
  },
): Promise<void> {
  const db = await getDb();
  await db.transaction(async (tx) => {
    const now = new Date();
    const [row] = await tx
      .select({ tx: paymentTransactions, registration: registrations })
      .from(paymentTransactions)
      .innerJoin(registrations, eq(paymentTransactions.registrationId, registrations.id))
      .where(eq(paymentTransactions.reference, reference))
      .limit(1);
    if (!row) throw new ServiceError("Payment reference not found.", "payment_not_found");
    if (row.tx.status === "success" && row.registration.status === "active") {
      return;
    }
    if (row.registration.status === "withdrawn") {
      throw new ServiceError(
        "This registration was withdrawn and cannot be reactivated automatically.",
        "registration_withdrawn",
      );
    }

    const expectedAmount = row.registration.totalAmountKobo;
    // Tolerate an amount difference of up to 59 naira (5,900 kobo).
    const amountDelta = Math.abs(provider.amountKobo - row.tx.amountKobo);
    if (
      amountDelta > 5_900 ||
      provider.currency.toUpperCase() !== row.tx.currency.toUpperCase()
    ) {
      await tx
        .update(paymentTransactions)
        .set({
          providerPayload: {
            ...row.tx.providerPayload,
            verification: provider.raw,
            mismatch: {
              expectedAmountKobo: expectedAmount,
              providerAmountKobo: provider.amountKobo,
              expectedCurrency: row.tx.currency,
              providerCurrency: provider.currency,
            },
          },
          updatedAt: now,
        })
        .where(eq(paymentTransactions.id, row.tx.id));
      throw new ServiceError(
        "The payment amount or currency did not match your registration. Please contact support.",
        "amount_mismatch",
      );
    }

    await releaseExpiredReservations(tx, { seasonId: row.registration.seasonId, now });

    const { config, games } = await loadRegistrationSeason(tx, row.registration.seasonId);
    const gameMap = new Map(games.map((game) => [game.gameKey, game]));
    const selections = row.registration.selections;
    if (selections.length === 0) {
      throw new ServiceError("This registration has no selected games.", "empty_registration");
    }

    for (const selection of selections) {
      const game = gameMap.get(selection.gameKey);
      if (!game || !game.enabled) {
        throw new ServiceError(
          "One of the selected games is no longer available for registration.",
          "game_unavailable",
        );
      }
      const capacity = Math.max(
        1,
        Math.min(game.capacity, config.registration.maxEntriesPerGame || game.capacity),
      );
      const [entryCount] = await tx
        .select({ value: count() })
        .from(participantGameEntries)
        .where(
          and(
            eq(participantGameEntries.seasonId, row.registration.seasonId),
            eq(participantGameEntries.gameKey, game.gameKey),
            eq(participantGameEntries.status, "active"),
          ),
        );
      const [otherReservationCount] = await tx
        .select({ value: count() })
        .from(slotReservations)
        .where(
          and(
            eq(slotReservations.seasonId, row.registration.seasonId),
            eq(slotReservations.gameKey, game.gameKey),
            eq(slotReservations.status, "active"),
            gt(slotReservations.expiresAt, now),
            ne(slotReservations.registrationId, row.registration.id),
          ),
        );
      const taken = Number(entryCount?.value ?? 0) + Number(otherReservationCount?.value ?? 0);
      if (taken >= capacity) {
        throw new ServiceError(
          `${game.name} filled up before your payment was confirmed. Contact support for a refund or transfer.`,
          "slot_no_longer_available",
        );
      }
    }

    const activeEntries = await tx
      .select({
        id: participantGameEntries.id,
        registrationId: participantGameEntries.registrationId,
        gameKey: participantGameEntries.gameKey,
        gamingUsername: participantGameEntries.gamingUsername,
      })
      .from(participantGameEntries)
      .where(
        and(
          eq(participantGameEntries.seasonId, row.registration.seasonId),
          inArray(
            participantGameEntries.gameKey,
            selections.map((selection) => selection.gameKey),
          ),
          eq(participantGameEntries.status, "active"),
        ),
      );
    const activeUsernames = new Map(
      activeEntries.map((entry) => [
        `${entry.gameKey}:${entry.gamingUsername.toLowerCase()}`,
        entry,
      ]),
    );
    for (const selection of selections) {
      const key = `${selection.gameKey}:${selection.gamingUsername.toLowerCase()}`;
      const conflict = activeUsernames.get(key);
      if (conflict && conflict.registrationId !== row.registration.id) {
        const game = gameMap.get(selection.gameKey);
        throw new ServiceError(
          `The in-game username “${selection.gamingUsername}” for ${game?.name ?? "a game"} was just taken. Contact support to resolve this.`,
          "username_taken",
        );
      }
    }

    await tx
      .update(paymentTransactions)
      .set({
        status: "success",
        paidAt: provider.paidAt ?? now,
        channel: provider.channel,
        providerPayload: {
          ...row.tx.providerPayload,
          verification: provider.raw,
        },
        updatedAt: now,
      })
      .where(eq(paymentTransactions.id, row.tx.id));

    await tx
      .update(registrations)
      .set({
        status: "active",
        activatedAt: now,
        paymentReference: reference,
        updatedAt: now,
      })
      .where(eq(registrations.id, row.registration.id));

    await createEntriesForRegistration(tx, {
      seasonId: row.registration.seasonId,
      registrationId: row.registration.id,
      participantId: row.registration.participantId,
      selections,
      now,
    });

    await tx
      .update(slotReservations)
      .set({ status: "converted", updatedAt: now })
      .where(
        and(
          eq(slotReservations.registrationId, row.registration.id),
          eq(slotReservations.status, "active"),
        ),
      );

    await tx.insert(systemEvents).values({
      type: "registration.activated",
      message: `Registration activated for season ${row.registration.seasonId}`,
      payload: {
        registrationId: row.registration.id,
        paymentReference: reference,
        gameKeys: selections.map((selection) => selection.gameKey),
      },
      createdAt: now,
    });

    // Fire-and-forget in-app notification (inside transaction scope)
    try {
      await notifyInApp("registration.activated", `Registration activated for season ${row.registration.seasonId}`, {
        registrationId: row.registration.id,
        paymentReference: reference,
        gameKeys: selections.map((selection) => selection.gameKey),
      });
    } catch (e) {
      console.error("[registration] notification failed", e);
    }
  });
}

export type VerifyPaymentOutcome = ActionResult<{
  status: "active" | "pending" | "failed" | "expired" | "cancelled" | "withdrawn";
  summary: RegistrationSummary | null;
}>;

export async function verifyPayment(reference: string): Promise<VerifyPaymentOutcome> {
  if (!reference || reference.length > 160) {
    return { ok: false, error: "Missing payment reference." };
  }
  try {
    const db = await getDb();
    const [tx] = await db
      .select()
      .from(paymentTransactions)
      .where(eq(paymentTransactions.reference, reference))
      .limit(1);
    if (!tx) return { ok: false, error: "Payment reference not found." };

    const [registration] = await db
      .select()
      .from(registrations)
      .where(eq(registrations.id, tx.registrationId))
      .limit(1);
    if (!registration) return { ok: false, error: "Registration not found." };

    if (registration.status === "active") {
      const summary = await getRegistrationSummaryByReference(reference);
      return { ok: true, data: { status: "active", summary } };
    }

    if (tx.status === "success") {
      try {
        await activateRegistration(reference, {
          amountKobo: tx.amountKobo,
          currency: tx.currency,
          paidAt: tx.paidAt,
          channel: tx.channel,
          raw: tx.providerPayload ?? { system: true },
        });
      } catch (error) {
        if (error instanceof ServiceError) {
          return { ok: false, error: error.message };
        }
        throw error;
      }
      const summary = await getRegistrationSummaryByReference(reference);
      return { ok: true, data: { status: "active", summary } };
    }

    if (tx.status === "failed" || tx.status === "abandoned" || tx.status === "reversed") {
      const summary = await getRegistrationSummaryByReference(reference);
      return { ok: true, data: { status: "failed", summary } };
    }

    if (getPaystackMode() === "mock") {
      const summary = await getRegistrationSummaryByReference(reference);
      return { ok: true, data: { status: "pending", summary } };
    }

    let provider: PaystackVerifyResult;
    try {
      provider = await verifyPaystackTransaction(reference);
    } catch (error) {
      const message =
        error instanceof PaymentProviderError
          ? error.message
          : "Could not verify the payment with Paystack. Please try again.";
      return { ok: false, error: message };
    }

    if (provider.reference !== reference) {
      return { ok: false, error: "Payment reference mismatch. Please contact support." };
    }

    if (provider.status === "success") {
      try {
        await activateRegistration(reference, {
          amountKobo: provider.amountKobo,
          currency: provider.currency,
          paidAt: provider.paidAt,
          channel: provider.channel,
          raw: sanitizePaystackPayload(provider.raw) ?? {},
        });
      } catch (error) {
        if (error instanceof ServiceError) {
          return { ok: false, error: error.message };
        }
        throw error;
      }
      const summary = await getRegistrationSummaryByReference(reference);
      return { ok: true, data: { status: "active", summary } };
    }

    if (provider.status === "pending") {
      const summary = await getRegistrationSummaryByReference(reference);
      return { ok: true, data: { status: "pending", summary } };
    }

    const failureStatus =
      provider.status === "failed"
        ? "failed"
        : provider.status === "abandoned"
          ? "abandoned"
          : "reversed";
    const now = new Date();
    await db.transaction(async (transaction) => {
      await transaction
        .update(paymentTransactions)
        .set({
          status: failureStatus,
          providerPayload: {
            ...tx.providerPayload,
            verification: provider.raw,
          },
          updatedAt: now,
        })
        .where(eq(paymentTransactions.id, tx.id));
      await releaseRegistrationReservations(transaction, registration.id, now);
      await transaction
        .update(registrations)
        .set({ status: "cancelled", updatedAt: now })
        .where(
          and(
            eq(registrations.id, registration.id),
            eq(registrations.status, "pending_payment"),
          ),
        );
    });
    const summary = await getRegistrationSummaryByReference(reference);
    return { ok: true, data: { status: "failed", summary } };
  } catch (error) {
    if (error instanceof ServiceError) {
      return { ok: false, error: error.message };
    }
    console.error("[registration] verify payment failed", error);
    return { ok: false, error: "Could not verify the payment. Please try again." };
  }
}

/**
 * Mark a pending registration as paid without contacting Paystack (for cash,
 * bank transfer or other offline payments confirmed by an administrator).
 */
export async function activateManualPayment(
  reference: string,
  meta: { adminId: string; adminName: string; note: string },
): Promise<VerifyPaymentOutcome> {
  if (!reference || reference.length > 160) {
    return { ok: false, error: "Missing payment reference." };
  }
  try {
    const db = await getDb();
    const [txRow] = await db
      .select()
      .from(paymentTransactions)
      .where(eq(paymentTransactions.reference, reference))
      .limit(1);
    if (!txRow) return { ok: false, error: "Payment reference not found." };

    const [registration] = await db
      .select()
      .from(registrations)
      .where(eq(registrations.id, txRow.registrationId))
      .limit(1);
    if (!registration) return { ok: false, error: "Registration not found." };

    if (registration.status === "active") {
      const summary = await getRegistrationSummaryByReference(reference);
      return { ok: true, data: { status: "active", summary } };
    }
    if (registration.status !== "pending_payment") {
      return {
        ok: false,
        error: "Only registrations awaiting payment can be marked paid manually.",
      };
    }

    await activateRegistration(reference, {
      amountKobo: txRow.amountKobo,
      currency: txRow.currency,
      paidAt: new Date(),
      channel: "manual",
      raw: {
        manual: {
          note: meta.note,
          adminId: meta.adminId,
          adminName: meta.adminName,
          markedAt: new Date().toISOString(),
        },
      },
    });

    const summary = await getRegistrationSummaryByReference(reference);
    return { ok: true, data: { status: "active", summary } };
  } catch (error) {
    if (error instanceof ServiceError) {
      return { ok: false, error: error.message };
    }
    console.error("[registration] manual payment activation failed", error);
    return { ok: false, error: "Could not mark the payment as paid. Please try again." };
  }
}

export async function handlePaymentWebhook(input: {
  eventType: string;
  reference: string | null;
  data: Record<string, unknown>;
}): Promise<{ processed: boolean; message: string }> {
  const { eventType, reference, data } = input;
  if (!reference) return { processed: false, message: "Missing payment reference" };
  if (eventType !== "charge.success" && eventType !== "charge.failed") {
    return { processed: false, message: `Ignored event ${eventType}` };
  }

  const db = await getDb();
  const [tx] = await db
    .select()
    .from(paymentTransactions)
    .where(eq(paymentTransactions.reference, reference))
    .limit(1);
  if (!tx) {
    return { processed: false, message: "Unknown payment reference" };
  }

  if (eventType === "charge.failed") {
    if (tx.status === "success") {
      return { processed: true, message: "Payment already successful" };
    }
    const now = new Date();
    await db.transaction(async (transaction) => {
      await transaction
        .update(paymentTransactions)
        .set({
          status: "failed",
          providerPayload: { ...tx.providerPayload, webhook: data },
          updatedAt: now,
        })
        .where(eq(paymentTransactions.id, tx.id));
      await releaseRegistrationReservations(transaction, tx.registrationId, now);
      await transaction
        .update(registrations)
        .set({ status: "cancelled", updatedAt: now })
        .where(
          and(
            eq(registrations.id, tx.registrationId),
            eq(registrations.status, "pending_payment"),
          ),
        );
    });
    return { processed: true, message: "Payment marked failed" };
  }

  const amount = Number(data.amount ?? 0);
  const currency = String(data.currency ?? "").toUpperCase();
  if (amount !== tx.amountKobo || currency !== tx.currency.toUpperCase()) {
    throw new ServiceError(
      "Webhook amount or currency did not match the payment record.",
      "amount_mismatch",
    );
  }

  const [registration] = await db
    .select()
    .from(registrations)
    .where(eq(registrations.id, tx.registrationId))
    .limit(1);
  if (!registration) return { processed: false, message: "Registration not found" };

  try {
    await activateRegistration(reference, {
      amountKobo: amount,
      currency,
      paidAt: data.paid_at ? new Date(String(data.paid_at)) : null,
      channel: data.channel ? String(data.channel) : null,
      raw: sanitizePaystackPayload(data) ?? {},
    });
  } catch (error) {
    if (error instanceof ServiceError) {
      throw error;
    }
    throw error;
  }

  return { processed: true, message: "Payment verified and registration activated" };
}

export async function lookupParticipantByCelPlayerId(celPlayerId: string) {
  const db = await getDb();
  const normalized = celPlayerId.trim().toUpperCase();
  const [participant] = await db
    .select()
    .from(participants)
    .where(eq(participants.celPlayerId, normalized))
    .limit(1);
  if (!participant) return null;
  const [activeRegistration] = await db
    .select({ id: registrations.id })
    .from(registrations)
    .where(
      and(
        eq(registrations.participantId, participant.id),
        eq(registrations.status, "active"),
      ),
    )
    .limit(1);
  if (!activeRegistration) return null;
  return {
    id: participant.id,
    celPlayerId: participant.celPlayerId,
    fullName: participant.fullName,
  };
}

export interface PlayerPortalData {
  participant: {
    id: string;
    fullName: string;
    email: string;
    phone: string;
    whatsapp: string;
    celPlayerId: string;
  };
  registrations: {
    id: string;
    status: string;
    seasonId: string;
    seasonName: string;
    seasonSlug: string;
    seasonEdition: string | null;
    activatedAt: Date | null;
    games: {
      gameKey: string;
      name: string;
      gamingUsername: string;
      status: string;
    }[];
  }[];
  fixtures: {
    id: string;
    seasonId: string;
    gameKey: string;
    gameName: string;
    stage: string;
    roundNumber: number;
    scheduledDate: string;
    releaseAt: Date | null;
    deadlineAt: Date | null;
    status: string;
    opponentName: string | null;
    opponentUsername: string | null;
    opponentWhatsapp: string | null;
    home: boolean;
    seasonName: string;
    mySubmission: {
      id: string;
      homeScore: number;
      awayScore: number;
      status: string;
    } | null;
    opponentSubmission: {
      id: string;
      homeScore: number;
      awayScore: number;
      status: string;
    } | null;
    officialResult: { homeScore: number; awayScore: number } | null;
    hasOpenComplaint: boolean;
    evidenceRequired: boolean;
    complaintsEnabled: boolean;
  }[];
}

export async function getPlayerPortalData(
  participantId: string,
): Promise<PlayerPortalData | null> {
  const db = await getDb();
  const [participant] = await db
    .select()
    .from(participants)
    .where(eq(participants.id, participantId))
    .limit(1);
  if (!participant) return null;

  const registrationRows = await db
    .select({ registration: registrations, season: seasons })
    .from(registrations)
    .innerJoin(seasons, eq(registrations.seasonId, seasons.id))
    .where(eq(registrations.participantId, participantId))
    .orderBy(desc(registrations.createdAt));

  const gameRows = await db
    .select({
      seasonId: seasonGames.seasonId,
      gameKey: seasonGames.gameKey,
      name: seasonGames.name,
    })
    .from(seasonGames);
  const gameNameByKey = new Map(
    gameRows.map((game) => [`${game.seasonId}:${game.gameKey}`, game.name]),
  );

  const entryRows = await db
    .select()
    .from(participantGameEntries)
    .where(eq(participantGameEntries.participantId, participantId));
  const entriesByRegistration = new Map<
    string,
    PlayerPortalData["registrations"][number]["games"]
  >();
  for (const entry of entryRows) {
    const list = entriesByRegistration.get(entry.registrationId) ?? [];
    list.push({
      gameKey: entry.gameKey,
      name: gameNameByKey.get(`${entry.seasonId}:${entry.gameKey}`) ?? entry.gameKey,
      gamingUsername: entry.gamingUsername,
      status: entry.status,
    });
    entriesByRegistration.set(entry.registrationId, list);
  }

  const fixturesRows = await db
    .select({ fixture: fixtures, seasonName: seasons.name })
    .from(fixtures)
    .innerJoin(seasons, eq(fixtures.seasonId, seasons.id))
    .where(
      or(
        eq(fixtures.homeParticipantId, participantId),
        eq(fixtures.awayParticipantId, participantId),
      ),
    )
    .orderBy(fixtures.scheduledDate, fixtures.matchNumber);

  const opponentIds = [
    ...new Set(
      fixturesRows
        .map(({ fixture }) =>
          fixture.homeParticipantId === participantId
            ? fixture.awayParticipantId
            : fixture.homeParticipantId,
        )
        .filter((id): id is string => Boolean(id)),
    ),
  ];
  const opponentRows =
    opponentIds.length > 0
      ? await db
          .select({ id: participants.id, fullName: participants.fullName, whatsapp: participants.whatsapp })
          .from(participants)
          .where(inArray(participants.id, opponentIds))
      : [];
  const opponentNames = new Map(opponentRows.map((row) => [row.id, row.fullName]));
  const opponentWhatsapp = new Map(opponentRows.map((row) => [row.id, row.whatsapp]));

  const fixtureIds = fixturesRows.map(({ fixture }) => fixture.id);
  const seasonIds = [...new Set(fixturesRows.map(({ fixture }) => fixture.seasonId))];

  const [submissionRows, officialRows, openComplaintRows, seasonSettingRows] = await Promise.all([
    fixtureIds.length
      ? db
          .select({
            id: resultSubmissions.id,
            fixtureId: resultSubmissions.fixtureId,
            submittedByParticipantId: resultSubmissions.submittedByParticipantId,
            homeScore: resultSubmissions.homeScore,
            awayScore: resultSubmissions.awayScore,
            status: resultSubmissions.status,
            submittedAt: resultSubmissions.submittedAt,
          })
          .from(resultSubmissions)
          .where(inArray(resultSubmissions.fixtureId, fixtureIds))
          .orderBy(desc(resultSubmissions.submittedAt))
      : [],
    fixtureIds.length
      ? db
          .select({
            fixtureId: officialResults.fixtureId,
            homeScore: officialResults.homeScore,
            awayScore: officialResults.awayScore,
          })
          .from(officialResults)
          .where(
            and(inArray(officialResults.fixtureId, fixtureIds), eq(officialResults.isCurrent, true)),
          )
      : [],
    fixtureIds.length
      ? db
          .select({ fixtureId: complaints.fixtureId })
          .from(complaints)
          .where(and(inArray(complaints.fixtureId, fixtureIds), eq(complaints.status, "open")))
      : [],
    seasonIds.length
      ? db
          .select({ seasonId: seasonSettings.seasonId, settings: seasonSettings.settings })
          .from(seasonSettings)
          .where(inArray(seasonSettings.seasonId, seasonIds))
      : [],
  ]);

  const configBySeason = new Map(
    seasonSettingRows.map((row) => [row.seasonId, normalizeConfig(row.settings)]),
  );
  const officialByFixture = new Map(officialRows.map((row) => [row.fixtureId, row]));
  const openComplaintFixtures = new Set(openComplaintRows.map((row) => row.fixtureId));
  const submissionsByFixture = new Map<string, typeof submissionRows>();
  for (const submission of submissionRows) {
    const list = submissionsByFixture.get(submission.fixtureId) ?? [];
    list.push(submission);
    submissionsByFixture.set(submission.fixtureId, list);
  }

  const fixturesList: PlayerPortalData["fixtures"] = [];
  for (const { fixture, seasonName } of fixturesRows) {
    const isHome = fixture.homeParticipantId === participantId;
    const opponentId = isHome ? fixture.awayParticipantId : fixture.homeParticipantId;
    const submissions = submissionsByFixture.get(fixture.id) ?? [];
    const mine = submissions.find((s) => s.submittedByParticipantId === participantId);
    const theirs = submissions.find((s) => s.submittedByParticipantId === opponentId);
    const official = officialByFixture.get(fixture.id);
    const seasonConfig = configBySeason.get(fixture.seasonId);
    const released = ["released", "approved", "walkover", "awaiting_result", "result_submitted"].includes(fixture.status);
    fixturesList.push({
      id: fixture.id,
      seasonId: fixture.seasonId,
      gameKey: fixture.gameKey,
      gameName: gameNameByKey.get(`${fixture.seasonId}:${fixture.gameKey}`) ?? fixture.gameKey,
      stage: fixture.stage,
      roundNumber: fixture.roundNumber,
      scheduledDate: fixture.scheduledDate,
      releaseAt: fixture.releaseAt,
      deadlineAt: fixture.deadlineAt,
      status: fixture.status,
      opponentName: released && opponentId ? opponentNames.get(opponentId) ?? null : null,
      opponentUsername: null,
      opponentWhatsapp: released && opponentId ? opponentWhatsapp.get(opponentId) ?? null : null,
      home: isHome,
      seasonName,
      mySubmission: mine
        ? {
            id: mine.id,
            homeScore: mine.homeScore,
            awayScore: mine.awayScore,
            status: mine.status,
          }
        : null,
      opponentSubmission: theirs
        ? {
            id: theirs.id,
            homeScore: theirs.homeScore,
            awayScore: theirs.awayScore,
            status: theirs.status,
          }
        : null,
      officialResult: official
        ? { homeScore: official.homeScore, awayScore: official.awayScore }
        : null,
      hasOpenComplaint: openComplaintFixtures.has(fixture.id),
      evidenceRequired: seasonConfig?.results.evidenceRequired ?? true,
      complaintsEnabled: seasonConfig?.results.complaintsEnabled ?? true,
    });
  }

  return {
    participant: {
      id: participant.id,
      fullName: participant.fullName,
      email: participant.email,
      phone: participant.phone,
      whatsapp: participant.whatsapp,
      celPlayerId: participant.celPlayerId,
    },
    registrations: registrationRows.map(({ registration, season }) => ({
      id: registration.id,
      status: registration.status,
      seasonId: season.id,
      seasonName: season.name,
      seasonSlug: season.slug,
      seasonEdition: season.edition,
      activatedAt: registration.activatedAt,
      games: entriesByRegistration.get(registration.id) ?? [],
    })),
    fixtures: fixturesList,
  };
}

export interface RegistrationAvailabilityGame {
  gameKey: string;
  name: string;
  capacity: number;
  feeKobo: number;
  entries: number;
  reserved: number;
  remaining: number;
}

export async function getSeasonRegistrationAvailability(
  seasonId: string,
  config: { maxEntriesPerGame?: number } = {},
): Promise<Record<string, RegistrationAvailabilityGame>> {
  const db = await getDb();
  const now = new Date();
  const games = await db
    .select()
    .from(seasonGames)
    .where(eq(seasonGames.seasonId, seasonId))
    .orderBy(seasonGames.sortOrder);
  const [entryRows, reservationRows] = await Promise.all([
    db
      .select({ gameKey: participantGameEntries.gameKey, value: count() })
      .from(participantGameEntries)
      .where(
        and(
          eq(participantGameEntries.seasonId, seasonId),
          eq(participantGameEntries.status, "active"),
        ),
      )
      .groupBy(participantGameEntries.gameKey),
    db
      .select({ gameKey: slotReservations.gameKey, value: count() })
      .from(slotReservations)
      .where(
        and(
          eq(slotReservations.seasonId, seasonId),
          eq(slotReservations.status, "active"),
          gt(slotReservations.expiresAt, now),
        ),
      )
      .groupBy(slotReservations.gameKey),
  ]);
  const entriesByGame = new Map(entryRows.map((row) => [row.gameKey, Number(row.value)]));
  const reservedByGame = new Map(reservationRows.map((row) => [row.gameKey, Number(row.value)]));
  const out: Record<string, RegistrationAvailabilityGame> = {};
  for (const game of games) {
    const entries = entriesByGame.get(game.gameKey) ?? 0;
    const reserved = reservedByGame.get(game.gameKey) ?? 0;
    const capacity = Math.max(
      1,
      Math.min(game.capacity, config.maxEntriesPerGame || game.capacity),
    );
    out[game.gameKey] = {
      gameKey: game.gameKey,
      name: game.name,
      capacity,
      feeKobo: game.feeKobo,
      entries,
      reserved,
      remaining: Math.max(0, capacity - entries - reserved),
    };
  }
  return out;
}

export interface PublicRegisteredGame {
  gameKey: string;
  name: string;
  gamingUsername: string;
}

export interface PublicRegisteredPlayer {
  seasonId: string;
  seasonName: string;
  seasonSlug: string;
  games: PublicRegisteredGame[];
}

export async function listPublicRegisteredPlayers(
  seasonId?: string,
): Promise<PublicRegisteredPlayer[]> {
  const db = await getDb();
  const rows = await db
    .select({
      registration: registrations,
      participantId: participants.id,
      season: seasons,
      entry: participantGameEntries,
      gameName: seasonGames.name,
    })
    .from(registrations)
    .innerJoin(participants, eq(registrations.participantId, participants.id))
    .innerJoin(seasons, eq(registrations.seasonId, seasons.id))
    .leftJoin(
      participantGameEntries,
      and(
        eq(participantGameEntries.registrationId, registrations.id),
        eq(participantGameEntries.status, "active"),
      ),
    )
    .leftJoin(
      seasonGames,
      and(
        eq(seasonGames.seasonId, participantGameEntries.seasonId),
        eq(seasonGames.gameKey, participantGameEntries.gameKey),
      ),
    )
    .where(
      and(
        eq(registrations.status, "active"),
        inArray(seasons.status, PUBLIC_STATUSES as SeasonStatus[]),
        ...(seasonId ? [eq(registrations.seasonId, seasonId)] : []),
      ),
    )
    .orderBy(seasons.seasonNumber, participants.fullName);

  const players = new Map<string, PublicRegisteredPlayer>();
  for (const row of rows) {
    const key = `${row.registration.id}:${row.participantId}`;
    let player = players.get(key);
    if (!player) {
      player = {
        seasonId: row.season.id,
        seasonName: row.season.name,
        seasonSlug: row.season.slug,
        games: [],
      };
      players.set(key, player);
    }
    if (row.entry && row.gameName) {
      player.games.push({
        gameKey: row.entry.gameKey,
        name: row.gameName,
        gamingUsername: row.entry.gamingUsername,
      });
    }
  }
  return [...players.values()];
}

export interface PlayerRecoveryMatch {
  id: string;
  fullName: string;
  celPlayerId: string;
}

/**
 * Find players who have an active registration and match the given email or
 * phone/WhatsApp number. Phone numbers are compared on their last 10 digits so
 * local and international formats still match.
 */
export async function findActiveParticipantsForRecovery(
  identifier: string,
): Promise<PlayerRecoveryMatch[]> {
  const db = await getDb();
  const trimmed = identifier.trim();
  let email: string | null = null;
  let digits: string | null = null;

  if (trimmed.includes("@")) {
    email = trimmed.toLowerCase();
  } else {
    digits = trimmed.replace(/\D/g, "");
  }

  const activeParticipantIds = await db
    .select({ participantId: registrations.participantId })
    .from(registrations)
    .where(eq(registrations.status, "active"));
  if (activeParticipantIds.length === 0) return [];

  const phoneDigits = sql`regexp_replace(${participants.phone}, '[^0-9]', '', 'g')`;
  const whatsappDigits = sql`regexp_replace(${participants.whatsapp}, '[^0-9]', '', 'g')`;
  let contactCondition;
  if (email) {
    contactCondition = eq(participants.email, email);
  } else if (digits && digits.length >= 10) {
    const suffix = digits.slice(-10);
    contactCondition = or(
      sql`right(${phoneDigits}, 10) = ${suffix}`,
      sql`right(${whatsappDigits}, 10) = ${suffix}`,
    );
  } else if (digits) {
    contactCondition = or(eq(phoneDigits, digits), eq(whatsappDigits, digits));
  } else {
    return [];
  }

  const rows = await db
    .select({
      id: participants.id,
      fullName: participants.fullName,
      celPlayerId: participants.celPlayerId,
    })
    .from(participants)
    .where(
      and(
        inArray(participants.id, activeParticipantIds.map((row) => row.participantId)),
        contactCondition,
      ),
    )
    .limit(10);
  return rows;
}
