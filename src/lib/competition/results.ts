"use server";

import { and, desc, eq, inArray, lte, sql } from "drizzle-orm";
import { getDb } from "@/db";
import {
  complaintEvidence,
  complaints,
  fileUploadRecords,
  fixtures,
  officialResults,
  participantGameEntries,
  registrations,
  resultEvidence,
  resultSubmissions,
  walkoverDecisions,
  withdrawals,
} from "@/db/schema";
import { applyOfficialResultToBracket } from "./knockouts";
import { recalculateOverallLeaderboard } from "./championship";
import { hasPermission } from "@/lib/auth/permissions";
import type { SessionAdmin } from "@/lib/auth/session";
import { logAudit } from "@/lib/auth/audit";
import { notifyInApp } from "@/lib/notifications";
import type { ActionResult } from "@/lib/seasons/errors";
import { normalizeConfig } from "@/lib/seasons/setup-mapping";
import { seasonSettings } from "@/db/schema";

/* -------------------------------------------------------------------------- */
/*  Helpers                                                                   */
/* -------------------------------------------------------------------------- */

/** Next occurrence of a HH:mm time after the given date, in the season tz. */
function nextOccurrence(from: Date, hhmm: string): Date {
  const [h, m] = hhmm.split(":").map((v) => Number(v) ?? 0);
  const next = new Date(from);
  next.setUTCHours(h, m, 0, 0);
  if (next.getTime() <= from.getTime()) next.setUTCDate(next.getUTCDate() + 1);
  return next;
}

async function loadSeasonConfig(seasonId: string) {
  const db = await getDb();
  const [row] = await db
    .select({ config: seasonSettings.settings })
    .from(seasonSettings)
    .where(eq(seasonSettings.seasonId, seasonId))
    .limit(1);
  return normalizeConfig(row?.config);
}

async function validateEvidenceFileIds(
  fileIds: string[] | undefined,
  seasonId: string,
  participantId: string,
): Promise<{ ok: true; ids: string[] } | { ok: false; error: string }> {
  const unique = [...new Set((fileIds ?? []).filter((id) => typeof id === "string" && id.trim().length > 0))];
  if (unique.length === 0) return { ok: true, ids: [] };
  if (unique.length > 6) {
    return { ok: false, error: "Attach at most 6 evidence files." };
  }
  const db = await getDb();
  const rows = await db
    .select({
      id: fileUploadRecords.id,
      seasonId: fileUploadRecords.seasonId,
      uploadedByParticipantId: fileUploadRecords.uploadedByParticipantId,
    })
    .from(fileUploadRecords)
    .where(inArray(fileUploadRecords.id, unique));
  if (rows.length !== unique.length) {
    return { ok: false, error: "One or more evidence files could not be found." };
  }
  for (const row of rows) {
    if (row.uploadedByParticipantId !== participantId) {
      return { ok: false, error: "You can only attach evidence that you uploaded." };
    }
    if (row.seasonId !== seasonId) {
      return { ok: false, error: "Evidence belongs to a different season." };
    }
  }
  const [usedByResult, usedByComplaint] = await Promise.all([
    db
      .select({ id: resultEvidence.id })
      .from(resultEvidence)
      .where(inArray(resultEvidence.fileRecordId, unique))
      .limit(1),
    db
      .select({ id: complaintEvidence.id })
      .from(complaintEvidence)
      .where(inArray(complaintEvidence.fileRecordId, unique))
      .limit(1),
  ]);
  if (usedByResult.length > 0 || usedByComplaint.length > 0) {
    return { ok: false, error: "One or more evidence files are already attached to another record." };
  }
  return { ok: true, ids: unique };
}

function parseScoreLine(value: string): { home: number; away: number } {
  const [homeRaw, awayRaw] = (value || "0-0").split("-").map((part) => Number(part.trim()));
  return {
    home: Number.isFinite(homeRaw) && homeRaw >= 0 ? Math.floor(homeRaw) : 0,
    away: Number.isFinite(awayRaw) && awayRaw >= 0 ? Math.floor(awayRaw) : 0,
  };
}

function pointsFor(homeScore: number, awayScore: number): { homePoints: number; awayPoints: number } {
  return {
    homePoints: homeScore > awayScore ? 3 : homeScore === awayScore ? 1 : 0,
    awayPoints: awayScore > homeScore ? 3 : homeScore === awayScore ? 1 : 0,
  };
}

/** Create the current official result for a fixture (append-only). */
async function createOfficialResult(input: {
  seasonId: string;
  fixtureId: string;
  homeScore: number;
  awayScore: number;
  homePoints: number;
  awayPoints: number;
  outcome: "normal" | "walkover" | "administrative_draw" | "void" | "admin_decision";
  approvalType: "opponent_confirmed" | "auto_deadline" | "admin" | "walkover" | "administrative_draw" | "system";
  resultSubmissionId?: string | null;
  approvedByAdminId?: string | null;
  notes?: string | null;
}) {
  const db = await getDb();
  const [existing] = await db
    .select({ version: officialResults.version })
    .from(officialResults)
    .where(eq(officialResults.fixtureId, input.fixtureId))
    .orderBy(desc(officialResults.version))
    .limit(1);
  const nextVersion = (existing?.version ?? 0) + 1;
  if (existing) {
    await db
      .update(officialResults)
      .set({ isCurrent: false })
      .where(and(eq(officialResults.fixtureId, input.fixtureId), eq(officialResults.isCurrent, true)));
  }
  const [row] = await db
    .insert(officialResults)
    .values({
      seasonId: input.seasonId,
      fixtureId: input.fixtureId,
      version: nextVersion,
      isCurrent: true,
      homeScore: input.homeScore,
      awayScore: input.awayScore,
      homePoints: input.homePoints,
      awayPoints: input.awayPoints,
      outcome: input.outcome,
      resultSubmissionId: input.resultSubmissionId ?? null,
      approvalType: input.approvalType,
      approvedByAdminId: input.approvedByAdminId ?? null,
      notes: input.notes ?? null,
    })
    .returning({ id: officialResults.id });
  await applyOfficialResultToBracket(input.fixtureId);
  return row;
}

/* -------------------------------------------------------------------------- */
/*  Result submission (player portal)                                         */
/* -------------------------------------------------------------------------- */

export async function submitResult(input: {
  participantId: string;
  seasonId: string;
  fixtureId: string;
  homeScore: number;
  awayScore: number;
  notes?: string | null;
  evidenceFileIds?: string[];
}): Promise<ActionResult<{ submissionId: string; status: string }>> {
  try {
    if (!Number.isInteger(input.homeScore) || !Number.isInteger(input.awayScore)) {
      return { ok: false, error: "Scores must be whole numbers." };
    }
    if (input.homeScore < 0 || input.awayScore < 0) {
      return { ok: false, error: "Scores cannot be negative." };
    }
    const db = await getDb();
    const [fixture] = await db
      .select()
      .from(fixtures)
      .where(and(eq(fixtures.id, input.fixtureId), eq(fixtures.seasonId, input.seasonId)))
      .limit(1);
    if (!fixture) return { ok: false, error: "Fixture not found." };
    const isHome = fixture.homeParticipantId === input.participantId;
    const isAway = fixture.awayParticipantId === input.participantId;
    if (!isHome && !isAway) {
      return { ok: false, error: "You are not a participant in this fixture." };
    }
    if (!["released", "awaiting_result", "disputed"].includes(fixture.status)) {
      return { ok: false, error: "This fixture is not accepting results." };
    }

    const config = await loadSeasonConfig(input.seasonId);

    // Evidence is compulsory when the season requires it (default).
    const evidence = await validateEvidenceFileIds(
      input.evidenceFileIds,
      input.seasonId,
      input.participantId,
    );
    if (!evidence.ok) return evidence;
    if (config.results.evidenceRequired && evidence.ids.length === 0) {
      return {
        ok: false,
        error: "Screenshot evidence is compulsory. Upload at least one image of the result.",
      };
    }

    // Dedupe: one pending submission per participant per fixture.
    const [mine] = await db
      .select()
      .from(resultSubmissions)
      .where(
        and(
          eq(resultSubmissions.fixtureId, input.fixtureId),
          eq(resultSubmissions.submittedByParticipantId, input.participantId),
          inArray(resultSubmissions.status, ["pending", "confirmed", "auto_approved", "admin_approved"]),
        ),
      )
      .limit(1);
    if (mine) {
      return { ok: false, error: "You have already submitted a result for this fixture." };
    }

    const now = new Date();
    const autoApproveAt = nextOccurrence(now, config.results.autoApprovalTime);

    const [submission] = await db
      .insert(resultSubmissions)
      .values({
        seasonId: input.seasonId,
        fixtureId: input.fixtureId,
        submittedByParticipantId: input.participantId,
        homeScore: input.homeScore,
        awayScore: input.awayScore,
        status: "pending",
        notes: input.notes ?? null,
        submittedAt: now,
        autoApproveAt,
      })
      .returning({ id: resultSubmissions.id, status: resultSubmissions.status });

    if (evidence.ids.length > 0) {
      await db.insert(resultEvidence).values(
        evidence.ids.map((fileRecordId) => ({
          seasonId: input.seasonId,
          resultSubmissionId: submission.id,
          fileRecordId,
        })),
      );
    }

    const points = pointsFor(input.homeScore, input.awayScore);

    // If opponent confirmation is disabled, the submission is immediately official.
    if (!config.results.opponentConfirmationRequired) {
      await db
        .update(resultSubmissions)
        .set({ status: "confirmed", opponentRespondedAt: now })
        .where(eq(resultSubmissions.id, submission.id));
      await createOfficialResult({
        seasonId: input.seasonId,
        fixtureId: input.fixtureId,
        homeScore: input.homeScore,
        awayScore: input.awayScore,
        homePoints: points.homePoints,
        awayPoints: points.awayPoints,
        outcome: "normal",
        approvalType: "system",
        resultSubmissionId: submission.id,
      });
      await db.update(fixtures).set({ status: "approved" }).where(eq(fixtures.id, input.fixtureId));
      try {
        await notifyInApp("result.confirmed", "Match result submitted and approved", {
          fixtureId: input.fixtureId,
          submissionId: submission.id,
        });
      } catch {}
      return { ok: true, data: { submissionId: submission.id, status: "confirmed" } };
    }

    // Check whether the opponent already submitted the same score → confirm.
    const opponentId = isHome ? fixture.awayParticipantId : fixture.homeParticipantId;
    const [opponentSub] = opponentId
      ? await db
          .select()
          .from(resultSubmissions)
          .where(
            and(
              eq(resultSubmissions.fixtureId, input.fixtureId),
              eq(resultSubmissions.submittedByParticipantId, opponentId),
              inArray(resultSubmissions.status, ["pending", "confirmed"]),
            ),
          )
          .limit(1)
      : [];
    if (opponentSub && opponentSub.homeScore === input.homeScore && opponentSub.awayScore === input.awayScore) {
      await db
        .update(resultSubmissions)
        .set({ status: "confirmed", opponentRespondedAt: now })
        .where(eq(resultSubmissions.id, submission.id));
      await db
        .update(resultSubmissions)
        .set({ status: "confirmed", opponentRespondedAt: now })
        .where(eq(resultSubmissions.id, opponentSub.id));
      await createOfficialResult({
        seasonId: input.seasonId,
        fixtureId: input.fixtureId,
        homeScore: input.homeScore,
        awayScore: input.awayScore,
        homePoints: input.homeScore > input.awayScore ? 3 : input.homeScore === input.awayScore ? 1 : 0,
        awayPoints: input.awayScore > input.homeScore ? 3 : input.homeScore === input.awayScore ? 1 : 0,
        outcome: "normal",
        approvalType: "opponent_confirmed",
        resultSubmissionId: submission.id,
      });
      await db.update(fixtures).set({ status: "approved" }).where(eq(fixtures.id, input.fixtureId));
      try {
        await notifyInApp("result.confirmed", "Match result confirmed by both players", { fixtureId: input.fixtureId, submissionId: submission.id });
      } catch {}
      return { ok: true, data: { submissionId: submission.id, status: "confirmed" } };
    }

    await db
      .update(fixtures)
      .set({ status: "result_submitted" })
      .where(eq(fixtures.id, input.fixtureId));

    return { ok: true, data: { submissionId: submission.id, status: submission.status } };
  } catch (error) {
    console.error("[results] submitResult failed", error);
    const msg = error instanceof Error ? error.message : String(error);
    return { ok: false, error: `Could not submit the result: ${msg}` };
  }
}

/** The opponent (or the same participant on a re-opened fixture) confirms. */
export async function confirmResultSubmission(input: {
  participantId: string;
  submissionId: string;
}): Promise<ActionResult<{ submissionId: string; status: string }>> {
  try {
    const db = await getDb();
    const [submission] = await db
      .select()
      .from(resultSubmissions)
      .where(eq(resultSubmissions.id, input.submissionId))
      .limit(1);
    if (!submission) return { ok: false, error: "Submission not found." };
    const [fixture] = await db
      .select()
      .from(fixtures)
      .where(eq(fixtures.id, submission.fixtureId))
      .limit(1);
    if (!fixture) return { ok: false, error: "Fixture not found." };
    const opponentId =
      fixture.homeParticipantId === submission.submittedByParticipantId
        ? fixture.awayParticipantId
        : fixture.homeParticipantId;
    if (input.participantId !== opponentId) {
      return { ok: false, error: "Only the opponent can confirm this result." };
    }
    if (submission.status !== "pending") {
      return { ok: false, error: "This submission can no longer be confirmed." };
    }
    const now = new Date();
    await db
      .update(resultSubmissions)
      .set({ status: "confirmed", opponentRespondedAt: now })
      .where(eq(resultSubmissions.id, submission.id));
    await createOfficialResult({
      seasonId: submission.seasonId,
      fixtureId: submission.fixtureId,
      homeScore: submission.homeScore,
      awayScore: submission.awayScore,
      homePoints: submission.homeScore > submission.awayScore ? 3 : submission.homeScore === submission.awayScore ? 1 : 0,
      awayPoints: submission.awayScore > submission.homeScore ? 3 : submission.homeScore === submission.awayScore ? 1 : 0,
      outcome: "normal",
      approvalType: "opponent_confirmed",
      resultSubmissionId: submission.id,
    });
    await db.update(fixtures).set({ status: "approved" }).where(eq(fixtures.id, fixture.id));
    try {
      await notifyInApp("result.confirmed", "Match result confirmed by the opponent", { fixtureId: fixture.id, submissionId: submission.id });
    } catch {}
    return { ok: true, data: { submissionId: submission.id, status: "confirmed" } };
  } catch (error) {
    console.error("[results] confirmResultSubmission failed", error);
    return { ok: false, error: "Could not confirm the result." };
  }
}

/* -------------------------------------------------------------------------- */
/*  Auto-approval sweep                                                       */
/* -------------------------------------------------------------------------- */

export async function autoApproveDueSubmissions(limit = 100): Promise<ActionResult<{ approved: number }>> {
  try {
    const db = await getDb();
    const due = await db
      .select()
      .from(resultSubmissions)
      .where(
        and(
          eq(resultSubmissions.status, "pending"),
          lte(resultSubmissions.autoApproveAt, new Date()),
        ),
      )
      .limit(limit);
    let approved = 0;
    for (const submission of due) {
      const [fixture] = await db
        .select()
        .from(fixtures)
        .where(eq(fixtures.id, submission.fixtureId))
        .limit(1);
      if (!fixture) continue;
      if (fixture.status === "disputed" || fixture.status === "void" || fixture.status === "cancelled") {
        continue;
      }
      if (fixture.status === "approved" || fixture.status === "walkover") continue;

      // An open complaint blocks automatic approval.
      const [openComplaint] = await db
        .select({ id: complaints.id })
        .from(complaints)
        .where(and(eq(complaints.fixtureId, fixture.id), eq(complaints.status, "open")))
        .limit(1);
      if (openComplaint) continue;

      const [existingOfficial] = await db
        .select({ id: officialResults.id })
        .from(officialResults)
        .where(and(eq(officialResults.fixtureId, fixture.id), eq(officialResults.isCurrent, true)))
        .limit(1);
      if (existingOfficial) continue;

      // A conflicting opponent submission turns the fixture into a dispute.
      const [otherPending] = await db
        .select()
        .from(resultSubmissions)
        .where(
          and(
            eq(resultSubmissions.fixtureId, fixture.id),
            eq(resultSubmissions.status, "pending"),
            sql`${resultSubmissions.id} <> ${submission.id}`,
          ),
        )
        .limit(1);
      if (
        otherPending &&
        (otherPending.homeScore !== submission.homeScore || otherPending.awayScore !== submission.awayScore)
      ) {
        await db
          .update(resultSubmissions)
          .set({ status: "disputed" })
          .where(inArray(resultSubmissions.id, [submission.id, otherPending.id]));
        await db.update(fixtures).set({ status: "disputed" }).where(eq(fixtures.id, fixture.id));
        try {
          await notifyInApp("result.disputed", "Conflicting result submissions need admin review", {
            fixtureId: fixture.id,
            submissionIds: [submission.id, otherPending.id],
          });
        } catch {}
        continue;
      }

      await db
        .update(resultSubmissions)
        .set({ status: "auto_approved" })
        .where(eq(resultSubmissions.id, submission.id));
      if (otherPending) {
        await db
          .update(resultSubmissions)
          .set({ status: "confirmed", opponentRespondedAt: new Date() })
          .where(eq(resultSubmissions.id, otherPending.id));
      }
      const points = pointsFor(submission.homeScore, submission.awayScore);
      await createOfficialResult({
        seasonId: submission.seasonId,
        fixtureId: submission.fixtureId,
        homeScore: submission.homeScore,
        awayScore: submission.awayScore,
        homePoints: points.homePoints,
        awayPoints: points.awayPoints,
        outcome: "normal",
        approvalType: "auto_deadline",
        resultSubmissionId: submission.id,
      });
      await db.update(fixtures).set({ status: "approved" }).where(eq(fixtures.id, submission.fixtureId));
      try {
        await notifyInApp("result.auto_approved", "Match result auto-approved at the deadline", { fixtureId: submission.fixtureId, submissionId: submission.id });
      } catch {}
      approved += 1;
    }
    return { ok: true, data: { approved } };
  } catch (error) {
    console.error("[results] autoApproveDueSubmissions failed", error);
    return { ok: false, error: "Could not auto-approve due submissions." };
  }
}

/**
 * For fixtures whose deadline passed with no submission and no complaint,
 * record the configured administrative draw (default 0–0) with no points.
 */
export async function recordAdministrativeDraws(
  limit = 100,
): Promise<ActionResult<{ recorded: number }>> {
  try {
    const db = await getDb();
    const now = new Date();
    const overdue = await db
      .select()
      .from(fixtures)
      .where(
        and(
          inArray(fixtures.status, ["released", "awaiting_result"]),
          lte(fixtures.deadlineAt, now),
        ),
      )
      .limit(limit);

    let recorded = 0;
    for (const fixture of overdue) {
      const [existingResult] = await db
        .select({ id: officialResults.id })
        .from(officialResults)
        .where(and(eq(officialResults.fixtureId, fixture.id), eq(officialResults.isCurrent, true)))
        .limit(1);
      if (existingResult) continue;

      const [anySubmission] = await db
        .select({ id: resultSubmissions.id })
        .from(resultSubmissions)
        .where(eq(resultSubmissions.fixtureId, fixture.id))
        .limit(1);
      if (anySubmission) continue;

      const [anyComplaint] = await db
        .select({ id: complaints.id })
        .from(complaints)
        .where(eq(complaints.fixtureId, fixture.id))
        .limit(1);
      if (anyComplaint) continue;

      const config = await loadSeasonConfig(fixture.seasonId);
      const scores = parseScoreLine(config.results.administrativeDrawScore);
      await createOfficialResult({
        seasonId: fixture.seasonId,
        fixtureId: fixture.id,
        homeScore: scores.home,
        awayScore: scores.away,
        homePoints: 0,
        awayPoints: 0,
        outcome: "administrative_draw",
        approvalType: "administrative_draw",
        notes: "No result submitted and no complaint filed by the deadline — administrative draw.",
      });
      await db.update(fixtures).set({ status: "approved" }).where(eq(fixtures.id, fixture.id));
      try {
        await notifyInApp("result.administrative_draw", "Fixture closed as an administrative draw", {
          fixtureId: fixture.id,
          score: `${scores.home}-${scores.away}`,
        });
      } catch {}
      recorded += 1;
    }
    return { ok: true, data: { recorded } };
  } catch (error) {
    console.error("[results] recordAdministrativeDraws failed", error);
    return { ok: false, error: "Could not record administrative draws." };
  }
}

/* -------------------------------------------------------------------------- */
/*  Admin: approve / reject / override                                        */
/* -------------------------------------------------------------------------- */

export async function approveSubmissionAsAdmin(input: {
  admin: SessionAdmin;
  submissionId: string;
  notes?: string | null;
}): Promise<ActionResult<{ submissionId: string }>> {
  if (!hasPermission(input.admin, "results.review")) {
    return { ok: false, error: "You do not have permission to review results." };
  }
  try {
    const db = await getDb();
    const [submission] = await db
      .select()
      .from(resultSubmissions)
      .where(eq(resultSubmissions.id, input.submissionId))
      .limit(1);
    if (!submission) return { ok: false, error: "Submission not found." };
    if (["admin_approved", "rejected"].includes(submission.status)) {
      return { ok: false, error: "This submission is already resolved." };
    }
    await db
      .update(resultSubmissions)
      .set({ status: "admin_approved" })
      .where(eq(resultSubmissions.id, submission.id));
    await createOfficialResult({
      seasonId: submission.seasonId,
      fixtureId: submission.fixtureId,
      homeScore: submission.homeScore,
      awayScore: submission.awayScore,
      homePoints: submission.homeScore > submission.awayScore ? 3 : submission.homeScore === submission.awayScore ? 1 : 0,
      awayPoints: submission.awayScore > submission.homeScore ? 3 : submission.homeScore === submission.awayScore ? 1 : 0,
      outcome: "normal",
      approvalType: "admin",
      resultSubmissionId: submission.id,
      approvedByAdminId: input.admin.id,
      notes: input.notes ?? null,
    });
    await db.update(fixtures).set({ status: "approved" }).where(eq(fixtures.id, submission.fixtureId));
    try {
      await notifyInApp("result.admin_approved", "Match result approved by an administrator", { fixtureId: submission.fixtureId, submissionId: submission.id });
    } catch {}
    await logAudit({
      adminId: input.admin.id,
      seasonId: submission.seasonId,
      action: "result.approved",
      entityType: "result_submission",
      entityId: submission.id,
      summary: `${input.admin.name} approved result submission ${submission.id}`,
    });
    return { ok: true, data: { submissionId: submission.id } };
  } catch (error) {
    console.error("[results] approveSubmissionAsAdmin failed", error);
    return { ok: false, error: "Could not approve the submission." };
  }
}

export async function rejectSubmissionAsAdmin(input: {
  admin: SessionAdmin;
  submissionId: string;
  reason: string;
}): Promise<ActionResult<{ submissionId: string }>> {
  if (!hasPermission(input.admin, "results.review")) {
    return { ok: false, error: "You do not have permission to review results." };
  }
  if (!input.reason || input.reason.trim().length < 3) {
    return { ok: false, error: "A rejection reason is required." };
  }
  try {
    const db = await getDb();
    const [submission] = await db
      .select()
      .from(resultSubmissions)
      .where(eq(resultSubmissions.id, input.submissionId))
      .limit(1);
    if (!submission) return { ok: false, error: "Submission not found." };
    await db
      .update(resultSubmissions)
      .set({ status: "rejected", notes: input.reason })
      .where(eq(resultSubmissions.id, submission.id));
    await db.update(fixtures).set({ status: "awaiting_result" }).where(eq(fixtures.id, submission.fixtureId));
    await logAudit({
      adminId: input.admin.id,
      seasonId: submission.seasonId,
      action: "result.rejected",
      entityType: "result_submission",
      entityId: submission.id,
      summary: `${input.admin.name} rejected result submission ${submission.id}`,
      metadata: { reason: input.reason },
    });
    return { ok: true, data: { submissionId: submission.id } };
  } catch (error) {
    console.error("[results] rejectSubmissionAsAdmin failed", error);
    return { ok: false, error: "Could not reject the submission." };
  }
}

/** Admin override: force an official result on a fixture. */
export async function overrideOfficialResult(input: {
  admin: SessionAdmin;
  fixtureId: string;
  homeScore: number;
  awayScore: number;
  notes: string;
}): Promise<ActionResult<{ officialResultId: string }>> {
  if (!hasPermission(input.admin, "results.override")) {
    return { ok: false, error: "You do not have permission to override results." };
  }
  try {
    const db = await getDb();
    const [fixture] = await db.select().from(fixtures).where(eq(fixtures.id, input.fixtureId)).limit(1);
    if (!fixture) return { ok: false, error: "Fixture not found." };
    const row = await createOfficialResult({
      seasonId: fixture.seasonId,
      fixtureId: fixture.id,
      homeScore: input.homeScore,
      awayScore: input.awayScore,
      homePoints: input.homeScore > input.awayScore ? 3 : input.homeScore === input.awayScore ? 1 : 0,
      awayPoints: input.awayScore > input.homeScore ? 3 : input.homeScore === input.awayScore ? 1 : 0,
      outcome: "admin_decision",
      approvalType: "admin",
      approvedByAdminId: input.admin.id,
      notes: input.notes,
    });
    await db.update(fixtures).set({ status: "approved" }).where(eq(fixtures.id, fixture.id));
    await logAudit({
      adminId: input.admin.id,
      seasonId: fixture.seasonId,
      action: "result.overridden",
      entityType: "fixture",
      entityId: fixture.id,
      summary: `${input.admin.name} overrode the official result for fixture ${fixture.id}`,
      metadata: { homeScore: input.homeScore, awayScore: input.awayScore, notes: input.notes },
    });
    return { ok: true, data: { officialResultId: row.id } };
  } catch (error) {
    console.error("[results] overrideOfficialResult failed", error);
    return { ok: false, error: "Could not override the result." };
  }
}

/* -------------------------------------------------------------------------- */
/*  Walkovers                                                                 */
/* -------------------------------------------------------------------------- */

export async function recordWalkover(input: {
  admin: SessionAdmin;
  fixtureId: string;
  beneficiaryParticipantId: string;
  reason: string;
}): Promise<ActionResult<{ walkoverId: string }>> {
  if (!hasPermission(input.admin, "walkovers.manage")) {
    return { ok: false, error: "You do not have permission to record walkovers." };
  }
  if (!input.reason || input.reason.trim().length < 3) {
    return { ok: false, error: "A walkover reason is required." };
  }
  try {
    const db = await getDb();
    const [fixture] = await db.select().from(fixtures).where(eq(fixtures.id, input.fixtureId)).limit(1);
    if (!fixture) return { ok: false, error: "Fixture not found." };
    if (input.beneficiaryParticipantId !== fixture.homeParticipantId && input.beneficiaryParticipantId !== fixture.awayParticipantId) {
      return { ok: false, error: "The beneficiary must be one of the fixture participants." };
    }
    const config = await loadSeasonConfig(fixture.seasonId);
    const [home, away] = config.results.walkoverScore.split("-").map((v) => Number(v) || 0);
    const homeScore = fixture.homeParticipantId === input.beneficiaryParticipantId ? Math.max(home, away) : Math.min(home, away);
    const awayScore = fixture.homeParticipantId === input.beneficiaryParticipantId ? Math.min(home, away) : Math.max(home, away);
    const [decision] = await db
      .insert(walkoverDecisions)
      .values({
        seasonId: fixture.seasonId,
        fixtureId: fixture.id,
        beneficiaryParticipantId: input.beneficiaryParticipantId,
        homeScore,
        awayScore,
        reason: input.reason,
        decisionType: "admin",
        createdByAdminId: input.admin.id,
      })
      .returning({ id: walkoverDecisions.id });
    await createOfficialResult({
      seasonId: fixture.seasonId,
      fixtureId: fixture.id,
      homeScore,
      awayScore,
      homePoints: homeScore > awayScore ? 3 : 0,
      awayPoints: awayScore > homeScore ? 3 : 0,
      outcome: "walkover",
      approvalType: "walkover",
      approvedByAdminId: input.admin.id,
      notes: input.reason,
    });
    await db.update(fixtures).set({ status: "walkover" }).where(eq(fixtures.id, fixture.id));
    try {
      await notifyInApp("walkover.recorded", "A walkover was recorded", { fixtureId: fixture.id, beneficiary: input.beneficiaryParticipantId });
    } catch {}
    await logAudit({
      adminId: input.admin.id,
      seasonId: fixture.seasonId,
      action: "walkover.recorded",
      entityType: "fixture",
      entityId: fixture.id,
      summary: `${input.admin.name} recorded a walkover for fixture ${fixture.id}`,
      metadata: { beneficiary: input.beneficiaryParticipantId, reason: input.reason },
    });
    return { ok: true, data: { walkoverId: decision.id } };
  } catch (error) {
    console.error("[results] recordWalkover failed", error);
    return { ok: false, error: "Could not record the walkover." };
  }
}

/* -------------------------------------------------------------------------- */
/*  Complaints                                                                */
/* -------------------------------------------------------------------------- */

export async function createComplaint(input: {
  participantId: string;
  seasonId: string;
  fixtureId: string;
  category: "opponent_unresponsive" | "opponent_refused" | "score_disagreement" | "technical_disconnection" | "manipulated_evidence" | "other";
  explanation: string;
  evidenceFileIds?: string[];
}): Promise<ActionResult<{ complaintId: string }>> {
  if (!input.explanation || input.explanation.trim().length < 10) {
    return { ok: false, error: "Describe the issue in at least 10 characters." };
  }
  try {
    const db = await getDb();
    const [fixture] = await db
      .select()
      .from(fixtures)
      .where(and(eq(fixtures.id, input.fixtureId), eq(fixtures.seasonId, input.seasonId)))
      .limit(1);
    if (!fixture) return { ok: false, error: "Fixture not found." };
    if (fixture.homeParticipantId !== input.participantId && fixture.awayParticipantId !== input.participantId) {
      return { ok: false, error: "You can only complain about your own fixtures." };
    }

    const config = await loadSeasonConfig(input.seasonId);
    if (!config.results.complaintsEnabled) {
      return { ok: false, error: "Complaints are disabled for this season." };
    }

    const evidence = await validateEvidenceFileIds(
      input.evidenceFileIds,
      input.seasonId,
      input.participantId,
    );
    if (!evidence.ok) return evidence;
    if (evidence.ids.length === 0) {
      return {
        ok: false,
        error: "Supporting evidence is required. Upload at least one screenshot or PDF.",
      };
    }

    // Link the complaint to the opponent's pending result submission, if any.
    const opponentId =
      fixture.homeParticipantId === input.participantId
        ? fixture.awayParticipantId
        : fixture.homeParticipantId;
    const [pendingSubmission] = opponentId
      ? await db
          .select()
          .from(resultSubmissions)
          .where(
            and(
              eq(resultSubmissions.fixtureId, input.fixtureId),
              eq(resultSubmissions.submittedByParticipantId, opponentId),
              eq(resultSubmissions.status, "pending"),
            ),
          )
          .orderBy(desc(resultSubmissions.submittedAt))
          .limit(1)
      : [];

    const [complaint] = await db
      .insert(complaints)
      .values({
        seasonId: input.seasonId,
        fixtureId: input.fixtureId,
        resultSubmissionId: pendingSubmission?.id ?? null,
        raisedByParticipantId: input.participantId,
        category: input.category,
        explanation: input.explanation.trim(),
        status: "open",
      })
      .returning({ id: complaints.id });

    await db.insert(complaintEvidence).values(
      evidence.ids.map((fileRecordId) => ({
        seasonId: input.seasonId,
        complaintId: complaint.id,
        fileRecordId,
      })),
    );

    if (pendingSubmission) {
      await db
        .update(resultSubmissions)
        .set({ status: "disputed" })
        .where(eq(resultSubmissions.id, pendingSubmission.id));
    }
    await db.update(fixtures).set({ status: "disputed" }).where(eq(fixtures.id, fixture.id));
    try {
      await notifyInApp("complaint.created", "A new complaint was filed", { fixtureId: fixture.id, complaintId: complaint.id, category: input.category });
    } catch {}
    return { ok: true, data: { complaintId: complaint.id } };
  } catch (error) {
    console.error("[results] createComplaint failed", error);
    return { ok: false, error: "Could not file the complaint." };
  }
}

export async function resolveComplaintAsAdmin(input: {
  admin: SessionAdmin;
  complaintId: string;
  resolution: string;
  outcome: "approved" | "void";
}): Promise<ActionResult<{ complaintId: string }>> {
  if (!hasPermission(input.admin, "complaints.manage")) {
    return { ok: false, error: "You do not have permission to manage complaints." };
  }
  if (!input.resolution || input.resolution.trim().length < 3) {
    return { ok: false, error: "A resolution note is required." };
  }
  try {
    const db = await getDb();
    const [complaint] = await db.select().from(complaints).where(eq(complaints.id, input.complaintId)).limit(1);
    if (!complaint) return { ok: false, error: "Complaint not found." };
    if (complaint.status === "resolved" || complaint.status === "rejected") {
      return { ok: false, error: "This complaint is already resolved." };
    }
    await db
      .update(complaints)
      .set({
        status: "resolved",
        resolution: input.resolution,
        resolvedByAdminId: input.admin.id,
        resolvedAt: new Date(),
      })
      .where(eq(complaints.id, complaint.id));
    await db
      .update(fixtures)
      .set({ status: input.outcome === "void" ? "void" : "approved" })
      .where(eq(fixtures.id, complaint.fixtureId));
    try {
      await notifyInApp("complaint.resolved", "A complaint was resolved", { complaintId: complaint.id, outcome: input.outcome });
    } catch {}
    await logAudit({
      adminId: input.admin.id,
      seasonId: complaint.seasonId,
      action: "complaint.resolved",
      entityType: "complaint",
      entityId: complaint.id,
      summary: `${input.admin.name} resolved complaint ${complaint.id}`,
      metadata: { outcome: input.outcome, resolution: input.resolution },
    });
    return { ok: true, data: { complaintId: complaint.id } };
  } catch (error) {
    console.error("[results] resolveComplaintAsAdmin failed", error);
    return { ok: false, error: "Could not resolve the complaint." };
  }
}

/* -------------------------------------------------------------------------- */
/*  Withdrawals                                                               */
/* -------------------------------------------------------------------------- */

export async function requestWithdrawal(input: {
  participantId: string;
  seasonId: string;
  reason: string;
}): Promise<ActionResult<{ withdrawalId: string }>> {
  if (!input.reason || input.reason.trim().length < 3) {
    return { ok: false, error: "Please provide a withdrawal reason." };
  }
  try {
    const db = await getDb();
    const [withdrawal] = await db
      .insert(withdrawals)
      .values({
        seasonId: input.seasonId,
        participantId: input.participantId,
        reason: input.reason,
        status: "requested",
      })
      .returning({ id: withdrawals.id });
    return { ok: true, data: { withdrawalId: withdrawal.id } };
  } catch (error) {
    console.error("[results] requestWithdrawal failed", error);
    return { ok: false, error: "Could not request the withdrawal." };
  }
}

export async function decideWithdrawal(input: {
  admin: SessionAdmin;
  withdrawalId: string;
  approve: boolean;
  decisionNote: string;
}): Promise<ActionResult<{ withdrawalId: string }>> {
  if (!hasPermission(input.admin, "withdrawals.manage")) {
    return { ok: false, error: "You do not have permission to manage withdrawals." };
  }
  try {
    const db = await getDb();
    const [withdrawal] = await db.select().from(withdrawals).where(eq(withdrawals.id, input.withdrawalId)).limit(1);
    if (!withdrawal) return { ok: false, error: "Withdrawal not found." };
    if (withdrawal.status !== "requested") {
      return { ok: false, error: "This withdrawal is already decided." };
    }
    await db
      .update(withdrawals)
      .set({
        status: input.approve ? "approved" : "rejected",
        decidedByAdminId: input.admin.id,
        decisionNote: input.decisionNote,
        effectiveAt: input.approve ? new Date() : null,
      })
      .where(eq(withdrawals.id, withdrawal.id));
    if (input.approve) {
      const entryConditions = [
        eq(participantGameEntries.seasonId, withdrawal.seasonId),
        eq(participantGameEntries.participantId, withdrawal.participantId),
        eq(participantGameEntries.status, "active"),
      ];
      if (withdrawal.gameKey) {
        entryConditions.push(eq(participantGameEntries.gameKey, withdrawal.gameKey));
      }
      await db.update(participantGameEntries).set({ status: "withdrawn" }).where(and(...entryConditions));
      if (!withdrawal.gameKey) {
        await db
          .update(registrations)
          .set({ status: "withdrawn" })
          .where(
            and(
              eq(registrations.seasonId, withdrawal.seasonId),
              eq(registrations.participantId, withdrawal.participantId),
            ),
          );
      }
      await recalculateOverallLeaderboard(withdrawal.seasonId);
    }
    try {
      await notifyInApp(input.approve ? "withdrawal.approved" : "withdrawal.rejected", input.approve ? "A withdrawal request was approved" : "A withdrawal request was rejected", { withdrawalId: withdrawal.id });
    } catch {}
    await logAudit({
      adminId: input.admin.id,
      seasonId: withdrawal.seasonId,
      action: input.approve ? "withdrawal.approved" : "withdrawal.rejected",
      entityType: "withdrawal",
      entityId: withdrawal.id,
      summary: `${input.admin.name} ${input.approve ? "approved" : "rejected"} withdrawal ${withdrawal.id}`,
      metadata: { note: input.decisionNote },
    });
    return { ok: true, data: { withdrawalId: withdrawal.id } };
  } catch (error) {
    console.error("[results] decideWithdrawal failed", error);
    return { ok: false, error: "Could not decide the withdrawal." };
  }
}
