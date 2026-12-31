import { sql } from "drizzle-orm";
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
import { seasonStatusEnum } from "./enums";
import { timestamps } from "./helpers";
import type {
  GameKnockoutConfig,
  GameQualificationConfig,
  SeasonConfig,
} from "./season-config";

/* -------------------------------------------------------------------------- */
/*  Seasons — every competition record in CEL belongs to a season             */
/* -------------------------------------------------------------------------- */

export const seasons = pgTable(
  "seasons",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    name: text("name").notNull(),
    slug: text("slug").notNull(),
    seasonNumber: integer("season_number").notNull(),
    edition: text("edition"),
    description: text("description"),
    logoUrl: text("logo_url"),
    bannerUrl: text("banner_url"),
    heroImageUrl: text("hero_image_url"),
    accentColor: text("accent_color").notNull().default("#3d7bff"),
    status: seasonStatusEnum("status").notNull().default("draft"),
    registrationOpensAt: timestamp("registration_opens_at", { withTimezone: true }),
    registrationClosesAt: timestamp("registration_closes_at", { withTimezone: true }),
    startsAt: timestamp("starts_at", { withTimezone: true }),
    endsAt: timestamp("ends_at", { withTimezone: true }),
    isPaused: boolean("is_paused").notNull().default(false),
    pausedAt: timestamp("paused_at", { withTimezone: true }),
    publishedAt: timestamp("published_at", { withTimezone: true }),
    completedAt: timestamp("completed_at", { withTimezone: true }),
    archivedAt: timestamp("archived_at", { withTimezone: true }),
    createdBy: uuid("created_by").references(() => admins.id, { onDelete: "set null" }),
    ...timestamps,
  },
  (t) => [
    uniqueIndex("seasons_slug_unique").on(t.slug),
    index("seasons_status_idx").on(t.status),
    index("seasons_number_idx").on(t.seasonNumber),
  ],
);

export const seasonSettings = pgTable("season_settings", {
  seasonId: uuid("season_id")
    .primaryKey()
    .references(() => seasons.id, { onDelete: "cascade" }),
  settings: jsonb("settings").$type<SeasonConfig>().notNull(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
});

export const seasonGames = pgTable(
  "season_games",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    seasonId: uuid("season_id")
      .notNull()
      .references(() => seasons.id, { onDelete: "cascade" }),
    gameKey: text("game_key").notNull(),
    name: text("name").notNull(),
    enabled: boolean("enabled").notNull().default(true),
    capacity: integer("capacity").notNull().default(30),
    minParticipants: integer("min_participants").notNull().default(20),
    feeKobo: integer("fee_kobo").notNull().default(50000),
    matchFormat: text("match_format").notNull(),
    scoringFormat: text("scoring_format").notNull(),
    groupCount: integer("group_count").notNull().default(4),
    groupDurationDays: integer("group_duration_days").notNull().default(20),
    qualification: jsonb("qualification")
      .$type<GameQualificationConfig>()
      .notNull()
      .default({ mode: "auto" }),
    knockout: jsonb("knockout")
      .$type<GameKnockoutConfig>()
      .notNull()
      .default({
        roundOf16: true,
        quarterFinals: true,
        semiFinals: true,
        thirdPlace: true,
        final: true,
      }),
    sortOrder: integer("sort_order").notNull().default(0),
    ...timestamps,
  },
  (t) => [
    uniqueIndex("season_games_season_key_unique").on(t.seasonId, t.gameKey),
    index("season_games_season_idx").on(t.seasonId),
  ],
);

export const seasonRules = pgTable(
  "season_rules",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    seasonId: uuid("season_id")
      .notNull()
      .references(() => seasons.id, { onDelete: "cascade" }),
    key: text("key").notNull(),
    title: text("title").notNull(),
    body: text("body").notNull(),
    category: text("category").notNull().default("general"),
    sortOrder: integer("sort_order").notNull().default(0),
    ...timestamps,
  },
  (t) => [uniqueIndex("season_rules_season_key_unique").on(t.seasonId, t.key)],
);

export const seasonAdminAssignments = pgTable(
  "season_admin_assignments",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    seasonId: uuid("season_id")
      .notNull()
      .references(() => seasons.id, { onDelete: "cascade" }),
    adminId: uuid("admin_id")
      .notNull()
      .references(() => admins.id, { onDelete: "cascade" }),
    roleKey: text("role_key").notNull(),
    assignedBy: uuid("assigned_by").references(() => admins.id, { onDelete: "set null" }),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    uniqueIndex("season_admin_assignments_unique").on(
      t.seasonId,
      t.adminId,
      t.roleKey,
    ),
    index("season_admin_assignments_admin_idx").on(t.adminId),
  ],
);

export const seasonAnnouncements = pgTable(
  "season_announcements",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    seasonId: uuid("season_id")
      .notNull()
      .references(() => seasons.id, { onDelete: "cascade" }),
    title: text("title").notNull(),
    slug: text("slug"),
    body: text("body").notNull(),
    audience: text("audience").notNull().default("public"),
    isPublished: boolean("is_published").notNull().default(false),
    isPinned: boolean("is_pinned").notNull().default(false),
    publishedAt: timestamp("published_at", { withTimezone: true }),
    createdBy: uuid("created_by").references(() => admins.id, { onDelete: "set null" }),
    ...timestamps,
  },
  (t) => [
    index("season_announcements_season_idx").on(t.seasonId),
    index("season_announcements_published_idx").on(t.isPublished, t.publishedAt),
  ],
);

export const seasonSetupProgress = pgTable("season_setup_progress", {
  seasonId: uuid("season_id")
    .primaryKey()
    .references(() => seasons.id, { onDelete: "cascade" }),
  currentStep: integer("current_step").notNull().default(1),
  completedSteps: jsonb("completed_steps")
    .$type<number[]>()
    .notNull()
    .default(sql`'[]'::jsonb`),
  lastSavedAt: timestamp("last_saved_at", { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
});
