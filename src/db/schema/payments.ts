import {
  boolean,
  index,
  integer,
  jsonb,
  pgTable,
  text,
  timestamp,
  uniqueIndex,
  uuid,
} from "drizzle-orm/pg-core";
import { admins } from "./auth";
import { paymentStatusEnum } from "./enums";
import { timestamps } from "./helpers";
import { participants, registrations } from "./participants";
import { seasons } from "./seasons";

/* -------------------------------------------------------------------------- */
/*  Paystack payments, webhook events and manual reconciliations              */
/* -------------------------------------------------------------------------- */

export const paymentTransactions = pgTable(
  "payment_transactions",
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
    reference: text("reference").notNull(),
    provider: text("provider").notNull().default("paystack"),
    amountKobo: integer("amount_kobo").notNull(),
    currency: text("currency").notNull().default("NGN"),
    status: paymentStatusEnum("status").notNull().default("initialized"),
    accessCode: text("access_code"),
    authorizationUrl: text("authorization_url"),
    channel: text("channel"),
    paidAt: timestamp("paid_at", { withTimezone: true }),
    providerPayload: jsonb("provider_payload").$type<Record<string, unknown>>(),
    ...timestamps,
  },
  (t) => [
    uniqueIndex("payment_transactions_reference_unique").on(t.reference),
    index("payment_transactions_registration_idx").on(t.registrationId),
    index("payment_transactions_season_status_idx").on(t.seasonId, t.status),
  ],
);

export const paymentWebhookEvents = pgTable(
  "payment_webhook_events",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    provider: text("provider").notNull().default("paystack"),
    eventId: text("event_id"),
    eventType: text("event_type").notNull(),
    reference: text("reference"),
    payload: jsonb("payload").$type<Record<string, unknown>>().notNull(),
    signatureValid: boolean("signature_valid").notNull().default(false),
    processedAt: timestamp("processed_at", { withTimezone: true }),
    error: text("error"),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    index("payment_webhook_events_provider_event_idx").on(t.provider, t.eventId),
    index("payment_webhook_events_reference_idx").on(t.reference),
  ],
);

export const paymentReconciliations = pgTable(
  "payment_reconciliations",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    seasonId: uuid("season_id")
      .notNull()
      .references(() => seasons.id, { onDelete: "cascade" }),
    adminId: uuid("admin_id").references(() => admins.id, { onDelete: "set null" }),
    reference: text("reference"),
    status: text("status").notNull(),
    note: text("note"),
    amountDifferenceKobo: integer("amount_difference_kobo").notNull().default(0),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [index("payment_reconciliations_season_idx").on(t.seasonId)],
);
