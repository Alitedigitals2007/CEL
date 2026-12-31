import { sql } from "drizzle-orm";
import {
  boolean,
  date,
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
import {
  approvalTypeEnum,
  complaintCategoryEnum,
  complaintStatusEnum,
  drawStatusEnum,
  officialOutcomeEnum,
  fixtureStageEnum,
  fixtureStatusEnum,
  scheduleVersionStatusEnum,
  submissionStatusEnum,
  withdrawalStatusEnum,
} from "./enums";
import { timestamps } from "./helpers";
import { participantGameEntries, participants, registrations } from "./participants";
import { seasons } from "./seasons";
import { fileUploadRecords } from "./system";

/* -------------------------------------------------------------------------- */
/*  Groups, fixtures and the schedule version history                         */
/* -------------------------------------------------------------------------- */

export const groups = pgTable(
  "groups",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    seasonId: uuid("season_id")
      .notNull()
      .references(() => seasons.id, { onDelete: "cascade" }),
    gameKey: text("game_key").notNull(),
    name: text("name").notNull(),
    slotIndex: integer("slot_index").notNull().default(0),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    uniqueIndex("groups_season_game_name_unique").on(t.seasonId, t.gameKey, t.name),
    index("groups_season_game_idx").on(t.seasonId, t.gameKey),
  ],
);

export const groupMembers = pgTable(
  "group_members",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    groupId: uuid("group_id")
      .notNull()
      .references(() => groups.id, { onDelete: "cascade" }),
    seasonId: uuid("season_id")
      .notNull()
      .references(() => seasons.id, { onDelete: "cascade" }),
    entryId: uuid("entry_id")
      .notNull()
      .references(() => participantGameEntries.id, { onDelete: "cascade" }),
    participantId: uuid("participant_id")
      .notNull()
      .references(() => participants.id, { onDelete: "cascade" }),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    uniqueIndex("group_members_group_entry_unique").on(t.groupId, t.entryId),
    uniqueIndex("group_members_group_participant_unique").on(t.groupId, t.participantId),
    index("group_members_season_idx").on(t.seasonId),
  ],
);

export const fixtureScheduleVersions = pgTable(
  "fixture_schedule_versions",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    seasonId: uuid("season_id")
      .notNull()
      .references(() => seasons.id, { onDelete: "cascade" }),
    version: integer("version").notNull().default(1),
    status: scheduleVersionStatusEnum("status").notNull().default("draft"),
    notes: text("notes"),
    createdBy: uuid("created_by").references(() => admins.id, { onDelete: "set null" }),
    publishedAt: timestamp("published_at", { withTimezone: true }),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    uniqueIndex("fixture_schedule_versions_season_version_unique").on(
      t.seasonId,
      t.version,
    ),
  ],
);

export const fixtures = pgTable(
  "fixtures",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    seasonId: uuid("season_id")
      .notNull()
      .references(() => seasons.id, { onDelete: "cascade" }),
    gameKey: text("game_key").notNull(),
    stage: fixtureStageEnum("stage").notNull().default("group"),
    groupId: uuid("group_id").references(() => groups.id, { onDelete: "set null" }),
    scheduleVersionId: uuid("schedule_version_id").references(
      () => fixtureScheduleVersions.id,
      { onDelete: "set null" },
    ),
    bracketMatchId: uuid("bracket_match_id"),
    roundNumber: integer("round_number").notNull().default(1),
    matchNumber: integer("match_number").notNull(),
    homeEntryId: uuid("home_entry_id").references(() => participantGameEntries.id, {
      onDelete: "set null",
    }),
    awayEntryId: uuid("away_entry_id").references(() => participantGameEntries.id, {
      onDelete: "set null",
    }),
    homeParticipantId: uuid("home_participant_id").references(() => participants.id, {
      onDelete: "set null",
    }),
    awayParticipantId: uuid("away_participant_id").references(() => participants.id, {
      onDelete: "set null",
    }),
    /** Calendar day (YYYY-MM-DD) in the season timezone. */
    scheduledDate: date("scheduled_date").notNull(),
    releaseAt: timestamp("release_at", { withTimezone: true }),
    deadlineAt: timestamp("deadline_at", { withTimezone: true }),
    status: fixtureStatusEnum("status").notNull().default("scheduled"),
    ...timestamps,
  },
  (t) => [
    uniqueIndex("fixtures_game_match_number_version_unique").on(
      t.seasonId,
      t.gameKey,
      t.scheduleVersionId,
      t.matchNumber,
    ),
    index("fixtures_season_date_idx").on(t.seasonId, t.scheduledDate),
    index("fixtures_season_status_idx").on(t.seasonId, t.status),
    index("fixtures_season_game_idx").on(t.seasonId, t.gameKey),
    index("fixtures_home_idx").on(t.homeParticipantId),
    index("fixtures_away_idx").on(t.awayParticipantId),
  ],
);

export const fixtureReleases = pgTable(
  "fixture_releases",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    seasonId: uuid("season_id")
      .notNull()
      .references(() => seasons.id, { onDelete: "cascade" }),
    releaseDate: date("release_date").notNull(),
    releasedAt: timestamp("released_at", { withTimezone: true }).notNull().defaultNow(),
    releasedBy: uuid("released_by").references(() => admins.id, { onDelete: "set null" }),
    fixtureCount: integer("fixture_count").notNull().default(0),
  },
  (t) => [
    uniqueIndex("fixture_releases_season_date_unique").on(t.seasonId, t.releaseDate),
  ],
);

/* -------------------------------------------------------------------------- */
/*  Result submissions, evidence and official results (append-only history)   */
/* -------------------------------------------------------------------------- */

export const resultSubmissions = pgTable(
  "result_submissions",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    seasonId: uuid("season_id")
      .notNull()
      .references(() => seasons.id, { onDelete: "cascade" }),
    fixtureId: uuid("fixture_id")
      .notNull()
      .references(() => fixtures.id, { onDelete: "cascade" }),
    submittedByParticipantId: uuid("submitted_by_participant_id")
      .notNull()
      .references(() => participants.id, { onDelete: "restrict" }),
    homeScore: integer("home_score").notNull(),
    awayScore: integer("away_score").notNull(),
    status: submissionStatusEnum("status").notNull().default("pending"),
    notes: text("notes"),
    submittedAt: timestamp("submitted_at", { withTimezone: true }).notNull().defaultNow(),
    opponentRespondedAt: timestamp("opponent_responded_at", { withTimezone: true }),
    autoApproveAt: timestamp("auto_approve_at", { withTimezone: true }),
    ...timestamps,
  },
  (t) => [
    index("result_submissions_fixture_status_idx").on(t.fixtureId, t.status),
    index("result_submissions_season_idx").on(t.seasonId),
  ],
);

export const complaints = pgTable(
  "complaints",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    seasonId: uuid("season_id")
      .notNull()
      .references(() => seasons.id, { onDelete: "cascade" }),
    fixtureId: uuid("fixture_id")
      .notNull()
      .references(() => fixtures.id, { onDelete: "cascade" }),
    resultSubmissionId: uuid("result_submission_id").references(
      () => resultSubmissions.id,
      { onDelete: "set null" },
    ),
    raisedByParticipantId: uuid("raised_by_participant_id")
      .notNull()
      .references(() => participants.id, { onDelete: "restrict" }),
    category: complaintCategoryEnum("category").notNull(),
    explanation: text("explanation").notNull(),
    status: complaintStatusEnum("status").notNull().default("open"),
    resolution: text("resolution"),
    resolvedByAdminId: uuid("resolved_by_admin_id").references(() => admins.id, {
      onDelete: "set null",
    }),
    resolvedAt: timestamp("resolved_at", { withTimezone: true }),
    ...timestamps,
  },
  (t) => [
    index("complaints_season_status_idx").on(t.seasonId, t.status),
    index("complaints_fixture_idx").on(t.fixtureId),
  ],
);

export const resultEvidence = pgTable(
  "result_evidence",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    seasonId: uuid("season_id")
      .notNull()
      .references(() => seasons.id, { onDelete: "cascade" }),
    resultSubmissionId: uuid("result_submission_id")
      .notNull()
      .references(() => resultSubmissions.id, { onDelete: "cascade" }),
    fileRecordId: uuid("file_record_id")
      .notNull()
      .references(() => fileUploadRecords.id, { onDelete: "restrict" }),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [index("result_evidence_submission_idx").on(t.resultSubmissionId)],
);

export const complaintEvidence = pgTable(
  "complaint_evidence",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    seasonId: uuid("season_id")
      .notNull()
      .references(() => seasons.id, { onDelete: "cascade" }),
    complaintId: uuid("complaint_id")
      .notNull()
      .references(() => complaints.id, { onDelete: "cascade" }),
    fileRecordId: uuid("file_record_id")
      .notNull()
      .references(() => fileUploadRecords.id, { onDelete: "restrict" }),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [index("complaint_evidence_complaint_idx").on(t.complaintId)],
);

/**
 * Official results are append-only: a correction marks the previous row
 * `isCurrent = false` and inserts a new version. The partial unique index
 * guarantees at most one current official result per fixture.
 */
export const officialResults = pgTable(
  "official_results",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    seasonId: uuid("season_id")
      .notNull()
      .references(() => seasons.id, { onDelete: "cascade" }),
    fixtureId: uuid("fixture_id")
      .notNull()
      .references(() => fixtures.id, { onDelete: "cascade" }),
    version: integer("version").notNull().default(1),
    isCurrent: boolean("is_current").notNull().default(true),
    homeScore: integer("home_score").notNull(),
    awayScore: integer("away_score").notNull(),
    homePoints: integer("home_points").notNull().default(0),
    awayPoints: integer("away_points").notNull().default(0),
    outcome: officialOutcomeEnum("outcome").notNull().default("normal"),
    resultSubmissionId: uuid("result_submission_id").references(
      () => resultSubmissions.id,
      { onDelete: "set null" },
    ),
    approvalType: approvalTypeEnum("approval_type").notNull(),
    approvedByAdminId: uuid("approved_by_admin_id").references(() => admins.id, {
      onDelete: "set null",
    }),
    notes: text("notes"),
    approvedAt: timestamp("approved_at", { withTimezone: true }).notNull().defaultNow(),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    uniqueIndex("official_results_current_fixture_unique")
      .on(t.fixtureId)
      .where(sql`${t.isCurrent} = true`),
    uniqueIndex("official_results_fixture_version_unique").on(t.fixtureId, t.version),
    index("official_results_season_idx").on(t.seasonId),
  ],
);

export const walkoverDecisions = pgTable(
  "walkover_decisions",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    seasonId: uuid("season_id")
      .notNull()
      .references(() => seasons.id, { onDelete: "cascade" }),
    fixtureId: uuid("fixture_id")
      .notNull()
      .references(() => fixtures.id, { onDelete: "cascade" }),
    beneficiaryParticipantId: uuid("beneficiary_participant_id")
      .notNull()
      .references(() => participants.id, { onDelete: "restrict" }),
    homeScore: integer("home_score").notNull(),
    awayScore: integer("away_score").notNull(),
    reason: text("reason").notNull(),
    decisionType: text("decision_type").notNull().default("admin"),
    createdByAdminId: uuid("created_by_admin_id").references(() => admins.id, {
      onDelete: "set null",
    }),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [index("walkover_decisions_season_idx").on(t.seasonId)],
);

export const withdrawals = pgTable(
  "withdrawals",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    seasonId: uuid("season_id")
      .notNull()
      .references(() => seasons.id, { onDelete: "cascade" }),
    participantId: uuid("participant_id")
      .notNull()
      .references(() => participants.id, { onDelete: "cascade" }),
    registrationId: uuid("registration_id").references(() => registrations.id, {
      onDelete: "set null",
    }),
    gameKey: text("game_key"),
    reason: text("reason").notNull(),
    status: withdrawalStatusEnum("status").notNull().default("requested"),
    effectiveAt: timestamp("effective_at", { withTimezone: true }),
    decidedByAdminId: uuid("decided_by_admin_id").references(() => admins.id, {
      onDelete: "set null",
    }),
    decisionNote: text("decision_note"),
    ...timestamps,
  },
  (t) => [index("withdrawals_season_idx").on(t.seasonId)],
);

/* -------------------------------------------------------------------------- */
/*  Knockout draws, bracket stages and bracket matches                        */
/* -------------------------------------------------------------------------- */

export const knockoutDraws = pgTable(
  "knockout_draws",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    seasonId: uuid("season_id")
      .notNull()
      .references(() => seasons.id, { onDelete: "cascade" }),
    gameKey: text("game_key").notNull(),
    version: integer("version").notNull().default(1),
    status: drawStatusEnum("status").notNull().default("draft"),
    bracketSize: integer("bracket_size").notNull(),
    participantCount: integer("participant_count").notNull(),
    /** Server-generated random seed / entropy record for auditability. */
    entropy: text("entropy"),
    drawResult: jsonb("draw_result").$type<Record<string, unknown>>(),
    conductedByAdminId: uuid("conducted_by_admin_id").references(() => admins.id, {
      onDelete: "set null",
    }),
    conductedAt: timestamp("conducted_at", { withTimezone: true }),
    publishedAt: timestamp("published_at", { withTimezone: true }),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    uniqueIndex("knockout_draws_season_game_version_unique").on(
      t.seasonId,
      t.gameKey,
      t.version,
    ),
  ],
);

export const bracketStages = pgTable(
  "bracket_stages",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    seasonId: uuid("season_id")
      .notNull()
      .references(() => seasons.id, { onDelete: "cascade" }),
    gameKey: text("game_key").notNull(),
    drawId: uuid("draw_id")
      .notNull()
      .references(() => knockoutDraws.id, { onDelete: "cascade" }),
    name: text("name").notNull(),
    stageOrder: integer("stage_order").notNull(),
    startDate: date("start_date"),
    endDate: date("end_date"),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [uniqueIndex("bracket_stages_draw_name_unique").on(t.drawId, t.name)],
);

export const bracketMatches = pgTable(
  "bracket_matches",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    seasonId: uuid("season_id")
      .notNull()
      .references(() => seasons.id, { onDelete: "cascade" }),
    gameKey: text("game_key").notNull(),
    drawId: uuid("draw_id")
      .notNull()
      .references(() => knockoutDraws.id, { onDelete: "cascade" }),
    stageId: uuid("stage_id")
      .notNull()
      .references(() => bracketStages.id, { onDelete: "cascade" }),
    fixtureId: uuid("fixture_id").references(() => fixtures.id, { onDelete: "set null" }),
    bracketPosition: integer("bracket_position").notNull(),
    homeEntryId: uuid("home_entry_id").references(() => participantGameEntries.id, {
      onDelete: "set null",
    }),
    awayEntryId: uuid("away_entry_id").references(() => participantGameEntries.id, {
      onDelete: "set null",
    }),
    homeSourceMatchId: uuid("home_source_match_id"),
    awaySourceMatchId: uuid("away_source_match_id"),
    winnerEntryId: uuid("winner_entry_id").references(() => participantGameEntries.id, {
      onDelete: "set null",
    }),
    homeScore: integer("home_score"),
    awayScore: integer("away_score"),
    status: text("status").notNull().default("pending"),
    ...timestamps,
  },
  (t) => [
    uniqueIndex("bracket_matches_stage_position_unique").on(t.stageId, t.bracketPosition),
    index("bracket_matches_season_game_idx").on(t.seasonId, t.gameKey),
  ],
);

/* -------------------------------------------------------------------------- */
/*  Championship scores, individual champions and overall leaderboard         */
/* -------------------------------------------------------------------------- */

export const championshipScores = pgTable(
  "championship_scores",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    seasonId: uuid("season_id")
      .notNull()
      .references(() => seasons.id, { onDelete: "cascade" }),
    participantId: uuid("participant_id")
      .notNull()
      .references(() => participants.id, { onDelete: "cascade" }),
    gameKey: text("game_key").notNull(),
    position: integer("position").notNull(),
    points: integer("points").notNull(),
    ...timestamps,
  },
  (t) => [
    uniqueIndex("championship_scores_season_participant_game_unique").on(
      t.seasonId,
      t.participantId,
      t.gameKey,
    ),
    index("championship_scores_season_idx").on(t.seasonId),
  ],
);

export const individualChampions = pgTable(
  "individual_champions",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    seasonId: uuid("season_id")
      .notNull()
      .references(() => seasons.id, { onDelete: "cascade" }),
    gameKey: text("game_key").notNull(),
    participantId: uuid("participant_id")
      .notNull()
      .references(() => participants.id, { onDelete: "restrict" }),
    entryId: uuid("entry_id").references(() => participantGameEntries.id, {
      onDelete: "set null",
    }),
    awardedAt: timestamp("awarded_at", { withTimezone: true }).notNull().defaultNow(),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    uniqueIndex("individual_champions_season_game_unique").on(t.seasonId, t.gameKey),
  ],
);

export const overallLeaderboards = pgTable(
  "overall_leaderboards",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    seasonId: uuid("season_id")
      .notNull()
      .references(() => seasons.id, { onDelete: "cascade" }),
    participantId: uuid("participant_id")
      .notNull()
      .references(() => participants.id, { onDelete: "cascade" }),
    gamesEntered: integer("games_entered").notNull(),
    totalPoints: integer("total_points").notNull(),
    overallScore: integer("overall_score").notNull(),
    rank: integer("rank").notNull(),
    eligible: boolean("eligible").notNull().default(false),
    calculatedAt: timestamp("calculated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    uniqueIndex("overall_leaderboards_season_participant_unique").on(
      t.seasonId,
      t.participantId,
    ),
    index("overall_leaderboards_season_rank_idx").on(t.seasonId, t.rank),
  ],
);
