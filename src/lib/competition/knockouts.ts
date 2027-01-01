
import { and, eq } from "drizzle-orm";
import { getDb } from "@/db";
import {
  bracketStages,
  groups,
  groupMembers,
  knockoutDraws,
  overallLeaderboards,
  participants,
} from "@/db/schema";
import type { ActionResult } from "@/lib/seasons/errors";
import type { SessionAdmin } from "@/lib/auth/session";
import { hasPermission } from "@/lib/auth/permissions";
import { logAudit } from "@/lib/auth/audit";
import { notifyInApp } from "@/lib/notifications";

/* -------------------------------------------------------------------------- */
/*  Qualification helpers                                                    */
/* -------------------------------------------------------------------------- */

export interface GroupParticipantInfo {
  groupId: string;
  groupName: string;
  participantIds: string[];
}

/** Load all groups and their member participant ids for a game. */
export async function loadGroupInfo(seasonId: string, gameKey: string): Promise<GroupParticipantInfo[]> {
  const db = await getDb();
  const groupRows = await db
    .select({ id: groups.id, name: groups.name })
    .from(groups)
    .where(and(eq(groups.seasonId, seasonId), eq(groups.gameKey, gameKey)))
    .orderBy(groups.slotIndex);
  const result: GroupParticipantInfo[] = [];
  for (const g of groupRows) {
    const members = await db
      .select({ participantId: groupMembers.participantId })
      .from(groupMembers)
      .where(eq(groupMembers.groupId, g.id));
    result.push({ groupId: g.id, groupName: g.name, participantIds: members.map((m) => m.participantId) });
  }
  return result;
}

export function selectQualifiers(perGroup: GroupParticipantInfo[], rule: "auto" | "top2" | "top4"): Map<string, string[]> {
  const qualifierIds = new Map<string, string[]>();
  for (const g of perGroup) {
    const sorted = [...g.participantIds].sort();
    let count: number;
    if (rule === "top2") count = 2;
    else if (rule === "top4") count = 4;
    else {
      // auto: top2 when 20–24 entries, top4 when 25–30
      const total = sorted.length;
      count = total >= 25 ? 4 : 2;
    }
    qualifierIds.set(g.groupId, sorted.slice(0, count));
  }
  return qualifierIds;
}

/** Compute the set of qualified participant ids for a game. */
export async function computeQualifiedParticipantIds(
  seasonId: string,
  gameKey: string,
  rule: "auto" | "top2" | "top4",
): Promise<string[]> {
  const groupsInfo = await loadGroupInfo(seasonId, gameKey);
  const selection = selectQualifiers(groupsInfo, rule);
  const all: string[] = [];
  selection.forEach((ids) => all.push(...ids));
  // dedupe
  return [...new Set(all)];
}

/* -------------------------------------------------------------------------- */
/*  Knockout draw creation                                                   */
/* -------------------------------------------------------------------------- */

export async function createKnockoutDraw(
  seasonId: string,
  gameKey: string,
  rule: "auto" | "top2" | "top4",
  actor: SessionAdmin,
): Promise<ActionResult<{ drawId: string; qualifiedIds: string[] }>> {
  if (!hasPermission(actor, "fixtures.manage")) {
    return { ok: false, error: "You do not have permission to create knockout draws." };
  }
  try {
    const qualifiedIds = await computeQualifiedParticipantIds(seasonId, gameKey, rule);
    const entropy = Math.random().toString(36).substring(2, 32);
    const [draw] = await dbInsertKnockoutDraw({ seasonId, gameKey, version: 1, status: "draft", bracketSize: Math.max(16, qualifiedIds.length), participantCount: qualifiedIds.length, entropy });
    await logAudit({
      adminId: actor.id,
      seasonId,
      action: "knockout.draw_created",
      entityType: "knockout_draw",
      entityId: draw.id,
      summary: `${actor.name} created knockout draw for ${seasonId} ${gameKey}`,
    });
    try {
      await notifyInApp("knockout.draw_created", `Knockout draw created for ${gameKey}`, { seasonId, gameKey, drawId: draw.id, qualifiedCount: qualifiedIds.length });
    } catch {}
    return { ok: true, data: { drawId: draw.id, qualifiedIds } };
  } catch (error) {
    console.error("[competition] createKnockoutDraw failed", error);
    return { ok: false, error: "Could not create knockout draw." };
  }
}

/* small helper to insert the draw */
async function dbInsertKnockoutDraw(input: {
  seasonId: string;
  gameKey: string;
  version: number;
  status: "draft" | "completed" | "published";
  bracketSize: number;
  participantCount: number;
  entropy: string;
}) {
  const db = await getDb();
  return db.insert(knockoutDraws).values(input).returning({ id: knockoutDraws.id });
}

/* -------------------------------------------------------------------------- */
/*  Bracket stage seeding                                                   */
/* -------------------------------------------------------------------------- */

export async function seedBracketStages(
  drawId: string,
  config: {
    roundOf16: boolean;
    quarterFinals: boolean;
    semiFinals: boolean;
    thirdPlace: boolean;
    final: boolean;
  },
  actor: SessionAdmin,
): Promise<ActionResult<{ stages: string[] }>> {
  if (!hasPermission(actor, "fixtures.manage")) {
    return { ok: false, error: "You do not have permission to seed bracket stages." };
  }
  try {
    const db = await getDb();
    const [draw] = await db
      .select()
      .from(knockoutDraws)
      .where(eq(knockoutDraws.id, drawId))
      .limit(1);
    if (!draw) return { ok: false, error: "Knockout draw not found." };
    const stageNames: string[] = [];
    if (config.roundOf16) stageNames.push("roundOf16");
    if (config.quarterFinals) stageNames.push("quarterFinals");
    if (config.semiFinals) stageNames.push("semiFinals");
    if (config.thirdPlace) stageNames.push("thirdPlace");
    if (config.final) stageNames.push("final");
    for (let i = 0; i < stageNames.length; i++) {
      await db
        .insert(bracketStages)
        .values({
          seasonId: draw.seasonId,
          gameKey: draw.gameKey,
          drawId,
          name: stageNames[i],
          stageOrder: i,
        });
    }
    return { ok: true, data: { stages: stageNames } };
  } catch (error) {
    console.error("[competition] seedBracketStages failed", error);
    return { ok: false, error: "Could not seed bracket stages." };
  }
}

/* -------------------------------------------------------------------------- */
/*  Overall leaderboard                                                     */
/* -------------------------------------------------------------------------- */

export async function getOverallLeaderboard(
  seasonId: string,
): Promise<Array<{
  participantId: string;
  fullName: string;
  gamesEntered: number;
  totalPoints: number;
  overallScore: number;
  rank: number;
  eligible: boolean;
}>> {
  const db = await getDb();
  const rows = await db
    .select({
      participantId: overallLeaderboards.participantId,
      fullName: participants.fullName,
      gamesEntered: overallLeaderboards.gamesEntered,
      totalPoints: overallLeaderboards.totalPoints,
      overallScore: overallLeaderboards.overallScore,
      rank: overallLeaderboards.rank,
      eligible: overallLeaderboards.eligible,
    })
    .from(overallLeaderboards)
    .innerJoin(participants, eq(overallLeaderboards.participantId, participants.id))
    .where(eq(overallLeaderboards.seasonId, seasonId))
    .orderBy(overallLeaderboards.rank);
  return rows;
}
