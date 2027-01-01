import { sql } from "drizzle-orm";
import {
  index,
  integer,
  jsonb,
  pgTable,
  text,
  timestamp,
  uniqueIndex,
  uuid,
} from "drizzle-orm/pg-core";
import { entryStatusEnum, registrationStatusEnum, reservationStatusEnum } from "./enums";
import { timestamps } from "./helpers";
import { seasons } from "./seasons";

export interface RegistrationSelection {
  gameKey: string;
  gamingUsername: string;
}

/* -------------------------------------------------------------------------- */
/*  Participants, registrations, game entries and temporary slot reservations  */
/* -------------------------------------------------------------------------- */

export const participants = pgTable(
  "participants",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    /** Private, random, non-sequential CEL Player ID. Never shown on public pages. */
    celPlayerId: text("cel_player_id").notNull(),
    fullName: text("full_name").notNull(),
    email: text("email").notNull(),
    phone: text("phone").notNull(),
    whatsapp: text("whatsapp").notNull(),
    ...timestamps,
  },
  (t) => [
    uniqueIndex("participants_cel_player_id_unique").on(t.celPlayerId),
    uniqueIndex("participants_email_unique").on(t.email),
  ],
);

export const registrations = pgTable(
  "registrations",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    seasonId: uuid("season_id")
      .notNull()
      .references(() => seasons.id, { onDelete: "cascade" }),
    participantId: uuid("participant_id")
      .notNull()
      .references(() => participants.id, { onDelete: "restrict" }),
    status: registrationStatusEnum("status").notNull().default("pending_payment"),
    totalAmountKobo: integer("total_amount_kobo").notNull().default(0),
    paymentReference: text("payment_reference"),
    selections: jsonb("selections").$type<RegistrationSelection[]>().notNull().default(sql`'[]'::jsonb`),
    termsAcceptedAt: timestamp("terms_accepted_at", { withTimezone: true }),
    activatedAt: timestamp("activated_at", { withTimezone: true }),
    ...timestamps,
  },
  (t) => [
    uniqueIndex("registrations_season_participant_unique").on(
      t.seasonId,
      t.participantId,
    ),
    index("registrations_season_status_idx").on(t.seasonId, t.status),
  ],
);

export const participantGameEntries = pgTable(
  "participant_game_entries",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    seasonId: uuid("season_id")
      .notNull()
      .references(() => seasons.id, { onDelete: "cascade" }),
    registrationId: uuid("registration_id")
      .notNull()
      .references(() => registrations.id, { onDelete: "cascade" }),
    participantId: uuid("participant_id")
      .notNull()
      .references(() => participants.id, { onDelete: "restrict" }),
    gameKey: text("game_key").notNull(),
    gamingUsername: text("gaming_username").notNull(),
    status: entryStatusEnum("status").notNull().default("active"),
    ...timestamps,
  },
  (t) => [
    uniqueIndex("participant_game_entries_season_participant_game_unique").on(
      t.seasonId,
      t.participantId,
      t.gameKey,
    ),
    uniqueIndex("participant_game_entries_season_game_username_unique").on(
      t.seasonId,
      t.gameKey,
      t.gamingUsername,
    ),
    index("participant_game_entries_season_game_idx").on(t.seasonId, t.gameKey),
    index("participant_game_entries_registration_idx").on(t.registrationId),
  ],
);

export const slotReservations = pgTable(
  "slot_reservations",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    seasonId: uuid("season_id")
      .notNull()
      .references(() => seasons.id, { onDelete: "cascade" }),
    gameKey: text("game_key").notNull(),
    registrationId: uuid("registration_id")
      .notNull()
      .references(() => registrations.id, { onDelete: "cascade" }),
    participantId: uuid("participant_id")
      .notNull()
      .references(() => participants.id, { onDelete: "cascade" }),
    status: reservationStatusEnum("status").notNull().default("active"),
    expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
    ...timestamps,
  },
  (t) => [
    index("slot_reservations_season_game_status_idx").on(
      t.seasonId,
      t.gameKey,
      t.status,
    ),
    index("slot_reservations_expires_idx").on(t.expiresAt),
    uniqueIndex("slot_reservations_active_registration_game_unique")
      .on(t.registrationId, t.gameKey)
      .where(sql`${t.status} = 'active'`),
  ],
);
