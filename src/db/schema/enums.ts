import { pgEnum } from "drizzle-orm/pg-core";
import { SEASON_STATUSES } from "./season-config";

export const seasonStatusEnum = pgEnum("season_status", SEASON_STATUSES);

export const registrationStatusEnum = pgEnum("registration_status", [
  "pending_payment",
  "active",
  "cancelled",
  "withdrawn",
  "expired",
]);

export const entryStatusEnum = pgEnum("entry_status", [
  "active",
  "withdrawn",
  "disqualified",
]);

export const reservationStatusEnum = pgEnum("reservation_status", [
  "active",
  "converted",
  "expired",
  "released",
]);

export const paymentStatusEnum = pgEnum("payment_status", [
  "initialized",
  "pending",
  "success",
  "failed",
  "abandoned",
  "reversed",
]);

export const fixtureStatusEnum = pgEnum("fixture_status", [
  "scheduled",
  "released",
  "awaiting_result",
  "result_submitted",
  "disputed",
  "approved",
  "walkover",
  "void",
  "cancelled",
]);

export const fixtureStageEnum = pgEnum("fixture_stage", ["group", "knockout"]);

export const scheduleVersionStatusEnum = pgEnum("schedule_version_status", [
  "draft",
  "published",
  "superseded",
]);

export const submissionStatusEnum = pgEnum("submission_status", [
  "pending",
  "confirmed",
  "disputed",
  "auto_approved",
  "admin_approved",
  "rejected",
  "superseded",
]);

export const officialOutcomeEnum = pgEnum("official_outcome", [
  "normal",
  "walkover",
  "administrative_draw",
  "void",
  "admin_decision",
]);

export const approvalTypeEnum = pgEnum("approval_type", [
  "opponent_confirmed",
  "auto_deadline",
  "admin",
  "walkover",
  "administrative_draw",
  "system",
]);

export const complaintCategoryEnum = pgEnum("complaint_category", [
  "opponent_unresponsive",
  "opponent_refused",
  "score_disagreement",
  "technical_disconnection",
  "manipulated_evidence",
  "other",
]);

export const complaintStatusEnum = pgEnum("complaint_status", [
  "open",
  "under_review",
  "resolved",
  "rejected",
  "withdrawn",
]);

export const withdrawalStatusEnum = pgEnum("withdrawal_status", [
  "requested",
  "approved",
  "rejected",
]);

export const drawStatusEnum = pgEnum("draw_status", [
  "draft",
  "completed",
  "published",
]);

export const bracketMatchStatusEnum = pgEnum("bracket_match_status", [
  "pending",
  "ready",
  "in_progress",
  "completed",
  "bye",
]);

export const uploadVisibilityEnum = pgEnum("upload_visibility", [
  "private",
  "public",
]);
