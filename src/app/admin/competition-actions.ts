"use server";

import { getSessionAdmin } from "@/lib/auth/session";
import {
  createGroups as createGroupsService,
  assignGroupMembers as assignGroupMembersService,
} from "@/lib/competition/groups";
import { generateFixturesForGame, releaseFixturesForDate, releaseAllPendingFixtures, generateGroupFixtures as generateGroupFixturesService } from "@/lib/competition/fixtures";
import { autoSetupGame } from "@/lib/competition/auto-setup";
import { calculateGameChampionship } from "@/lib/competition/championship";
import {
  approveSubmissionAsAdmin,
  rejectSubmissionAsAdmin,
  resolveComplaintAsAdmin,
  decideWithdrawal as decideWithdrawalService,
  recordWalkover as recordWalkoverService,
  requestWithdrawal as requestWithdrawalService,
} from "@/lib/competition/results";
import { createKnockoutDraw } from "@/lib/competition/knockouts";
import type { ActionResult } from "@/lib/seasons/errors";

async function requireActor() {
  const admin = await getSessionAdmin();
  if (!admin) {
    return { ok: false as const, error: "Your session has expired. Please sign in again." };
  }
  return { ok: true as const, admin };
}

export async function createGroupsAction(input: {
  seasonId: string;
  gameKey: string;
  groupCount: number;
}): Promise<ActionResult<{ groupIds: string[] }>> {
  const auth = await requireActor();
  if (!auth.ok) return { ok: false, error: auth.error };
  return createGroupsService(input.seasonId, input.gameKey, input.groupCount);
}

export async function assignGroupMembersAction(input: {
  seasonId: string;
  gameKey: string;
  groupIds: string[];
}): Promise<ActionResult<{ assigned: number }>> {
  const auth = await requireActor();
  if (!auth.ok) return { ok: false, error: auth.error };
  return assignGroupMembersService(input.seasonId, input.gameKey, input.groupIds);
}

export async function generateGroupFixturesAction(input: {
  seasonId: string;
  gameKey: string;
  groupIds: string[];
}): Promise<ActionResult<{ fixtureIds: string[] }>> {
  const auth = await requireActor();
  if (!auth.ok) return { ok: false, error: auth.error };
  if (input.groupIds.length > 0) {
    return generateGroupFixturesService(input.seasonId, input.gameKey, input.groupIds);
  }
  return generateFixturesForGame(input.seasonId, input.gameKey);
}

export async function autoSetupGameAction(input: {
  seasonId: string;
  gameKey: string;
}): Promise<ActionResult<{ groupIds: string[]; fixtureIds: string[] }>> {
  const auth = await requireActor();
  if (!auth.ok) return { ok: false, error: auth.error };
  const result = await autoSetupGame(input.seasonId, input.gameKey);
  if (result.error) {
    return { ok: false, error: result.error };
  }
  return {
    ok: true,
    data: {
      groupIds: result.groupIds,
      fixtureIds: result.fixtureIds,
    },
  };
}

export async function releaseFixturesAction(input: {
  seasonId: string;
  releaseDate: string;
}): Promise<ActionResult<{ releaseId: string; count: number }>> {
  const auth = await requireActor();
  if (!auth.ok) return { ok: false, error: auth.error };
  return releaseFixturesForDate(input.seasonId, input.releaseDate, auth.admin.id);
}

export async function releaseAllFixturesAction(input: {
  seasonId: string;
  gameKey: string;
}): Promise<ActionResult<{ count: number }>> {
  const auth = await requireActor();
  if (!auth.ok) return { ok: false, error: auth.error };
  return releaseAllPendingFixtures(input.seasonId, input.gameKey, auth.admin.id);
}

export async function approveResultAction(input: {
  submissionId: string;
}): Promise<ActionResult<{ submissionId: string }>> {
  const auth = await requireActor();
  if (!auth.ok) return { ok: false, error: auth.error };
  return approveSubmissionAsAdmin({ admin: auth.admin, submissionId: input.submissionId });
}

export async function rejectResultAction(input: {
  submissionId: string;
  reason: string;
}): Promise<ActionResult<{ submissionId: string }>> {
  const auth = await requireActor();
  if (!auth.ok) return { ok: false, error: auth.error };
  return rejectSubmissionAsAdmin({ admin: auth.admin, submissionId: input.submissionId, reason: input.reason });
}

export async function resolveComplaintAction(input: {
  complaintId: string;
  resolution: string;
  outcome: "approved" | "void";
}): Promise<ActionResult<{ complaintId: string }>> {
  const auth = await requireActor();
  if (!auth.ok) return { ok: false, error: auth.error };
  return resolveComplaintAsAdmin({ admin: auth.admin, complaintId: input.complaintId, resolution: input.resolution, outcome: input.outcome });
}

export async function recordWalkoverAction(input: {
  fixtureId: string;
  beneficiaryParticipantId: string;
  reason: string;
}): Promise<ActionResult<{ walkoverId: string }>> {
  const auth = await requireActor();
  if (!auth.ok) return { ok: false, error: auth.error };
  return recordWalkoverService({ admin: auth.admin, fixtureId: input.fixtureId, beneficiaryParticipantId: input.beneficiaryParticipantId, reason: input.reason });
}

export async function requestWithdrawalAction(input: {
  participantId: string;
  seasonId: string;
  reason: string;
}): Promise<ActionResult<{ withdrawalId: string }>> {
  return requestWithdrawalService(input);
}

export async function decideWithdrawalAction(input: {
  withdrawalId: string;
  approve: boolean;
  decisionNote: string;
}): Promise<ActionResult<{ withdrawalId: string }>> {
  const auth = await requireActor();
  if (!auth.ok) return { ok: false, error: auth.error };
  return decideWithdrawalService({ admin: auth.admin, withdrawalId: input.withdrawalId, approve: input.approve, decisionNote: input.decisionNote });
}

export async function createKnockoutDrawAction(input: {
  seasonId: string;
  gameKey: string;
  rule: "auto" | "top2" | "top4";
}): Promise<ActionResult<{ drawId: string; qualifiedIds: string[] }>> {
  const auth = await requireActor();
  if (!auth.ok) return { ok: false, error: auth.error };
  return createKnockoutDraw(input.seasonId, input.gameKey, input.rule, auth.admin);
}

export async function recalculateChampionshipAction(input: {
  seasonId: string;
  gameKey: string;
}): Promise<ActionResult<{ scored: number; championParticipantId: string | null }>> {
  const auth = await requireActor();
  if (!auth.ok) return { ok: false, error: auth.error };
  return calculateGameChampionship(input.seasonId, input.gameKey, auth.admin);
}
