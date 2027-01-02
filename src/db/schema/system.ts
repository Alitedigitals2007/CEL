import {
  bigint,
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
import { uploadVisibilityEnum } from "./enums";
import { seasons } from "./seasons";

/* -------------------------------------------------------------------------- */
/*  Platform-level system tables                                              */
/* -------------------------------------------------------------------------- */

export const competitionSettings = pgTable("competition_settings", {
  key: text("key").primaryKey(),
  value: jsonb("value").$type<Record<string, unknown>>().notNull(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
});

export const backgroundJobRuns = pgTable(
  "background_job_runs",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    jobKey: text("job_key").notNull(),
    status: text("status").notNull().default("running"),
    startedAt: timestamp("started_at", { withTimezone: true }).notNull().defaultNow(),
    finishedAt: timestamp("finished_at", { withTimezone: true }),
    summary: text("summary"),
    error: text("error"),
    metadata: jsonb("metadata").$type<Record<string, unknown>>(),
  },
  (t) => [index("background_job_runs_job_idx").on(t.jobKey, t.startedAt)],
);

/**
 * Durable, cross-instance rate limiting state (login attempts, player lookup).
 * Keys are scoped by the caller (e.g. "admin-login:<email>|<ip>").
 */
export const rateLimitAttempts = pgTable(
  "rate_limit_attempts",
  {
    key: text("key").primaryKey(),
    count: integer("count").notNull().default(0),
    resetAt: timestamp("reset_at", { withTimezone: true }).notNull(),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [index("rate_limit_attempts_reset_idx").on(t.resetAt)],
);

export const systemEvents = pgTable(
  "system_events",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    type: text("type").notNull(),
    message: text("message").notNull(),
    payload: jsonb("payload").$type<Record<string, unknown>>(),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [index("system_events_type_idx").on(t.type, t.createdAt)],
);

/**
 * Registry of uploaded files. Actual bytes live in private object storage
 * (never in the public folder). `key` is an opaque storage key.
 */
export const fileUploadRecords = pgTable(
  "file_upload_records",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    seasonId: uuid("season_id").references(() => seasons.id, { onDelete: "set null" }),
    key: text("key").notNull(),
    bucket: text("bucket"),
    fileName: text("file_name").notNull(),
    mimeType: text("mime_type").notNull(),
    sizeBytes: bigint("size_bytes", { mode: "number" }).notNull(),
    data: text("data"),
    visibility: uploadVisibilityEnum("visibility").notNull().default("private"),
    uploadedByAdminId: uuid("uploaded_by_admin_id").references(() => admins.id, {
      onDelete: "set null",
    }),
    uploadedByParticipantId: uuid("uploaded_by_participant_id"),
    verified: boolean("verified").notNull().default(false),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    uniqueIndex("file_upload_records_key_unique").on(t.key),
    index("file_upload_records_season_idx").on(t.seasonId),
  ],
);
