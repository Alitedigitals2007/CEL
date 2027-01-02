import "server-only";
import { randomBytes, randomUUID } from "node:crypto";
import { and, eq, inArray, max, or } from "drizzle-orm";
import { getDb } from "@/db";
import {
  bracketMatches,
  bracketStages,
  fixtureScheduleVersions,
  fixtures,
  groupMembers,
  groups,
  knockoutDraws,
  officialResults,
  overallLeaderboards,
  participantGameEntries,
  participants,
  seasonGames,
  seasonSettings,
  seasons,
} from "@/db/schema";
import type { ActionResult } from "@/lib/seasons/errors";
import type { SessionAdmin } from "@/lib/auth/session";
import { hasPermission } from "@/lib/auth/permissions";
import { logAudit } from "@/lib/auth/audit";
import { notifyInApp } from "@/lib/notifications";
import { normalizeConfig } from "@/lib/seasons/setup-mapping";
import {
  addDaysToDateString,
  utcToDateString,
  zonedDateTimeToUtc,
  DEFAULT_TIMEZONE,
} from "@/lib/datetime";
import {
  planBracket,
  selectQualifiersFromStandings,
  qualificationCount,
  type BracketPlan,
  type DrawEntrant,
  type GroupStandings,
  type PlannedMatch,
  type QualificationRule,
  type StandingEntry,
} from "./bracket-engine";
import { calculateGameChampionship } from "./championship";

/* -------------------------------------------------------------------------- */
/*  Season config helpers                                                     */
/* -------------------------------------------------------------------------- */

async function loadSeasonConfig(seasonId: string) {
  const db = await getDb();
  const [row] = await db
    .select({ config: seasonSettings.settings })
    .from(seasonSettings)
    .where(eq(seasonSettings.seasonId, seasonId))
    .limit(1);
  return normalizeConfig(row?.config);
}

/* -------------------------------------------------------------------------- */
/*  Group standings + qualification                                           */
/* -------------------------------------------------------------------------- */

export interface GroupParticipantInfo {
  groupId: string;
  groupName: string;
  participantIds: string[];
}

/** Load all groups and their member participant ids for a game (legacy helper). */
export async function loadGroupInfo(seasonId: string, gameKey: string): Promise<GroupParticipantInfo[]> {
  const standings = await loadGroupStandings(seasonId, gameKey);
  return standings.map((group) => ({
    groupId: group.groupId,
    groupName: group.groupName,
    participantIds: group.standings.map((row) => row.participantId),
  }));
}

/**
 * Compute per-group standings for a game from official group-stage results.
 * Only active game entries are included.
 */
export async function loadGroupStandings(
  seasonId: string,
  gameKey: string,
): Promise<GroupStandings[]> {
  const db = await getDb();
  const groupRows = await db
    .select({ id: groups.id, name: groups.name })
    .from(groups)
    .where(and(eq(groups.seasonId, seasonId), eq(groups.gameKey, gameKey)))
    .orderBy(groups.slotIndex);

  const memberRows = await db
    .select({
      groupId: groupMembers.groupId,
      entryId: groupMembers.entryId,
      participantId: groupMembers.participantId,
      fullName: participants.fullName,
      status: participantGameEntries.status,
    })
    .from(groupMembers)
    .innerJoin(participants, eq(groupMembers.participantId, participants.id))
    .innerJoin(participantGameEntries, eq(groupMembers.entryId, participantGameEntries.id))
    .where(eq(groupMembers.seasonId, seasonId));

  const resultRows = await db
    .select({
      groupId: fixtures.groupId,
      homeParticipantId: fixtures.homeParticipantId,
      awayParticipantId: fixtures.awayParticipantId,
      homeScore: officialResults.homeScore,
      awayScore: officialResults.awayScore,
    })
    .from(officialResults)
    .innerJoin(fixtures, eq(officialResults.fixtureId, fixtures.id))
    .where(
      and(
        eq(officialResults.seasonId, seasonId),
        eq(fixtures.seasonId, seasonId),
        eq(fixtures.gameKey, gameKey),
        eq(fixtures.stage, "group"),
        eq(officialResults.isCurrent, true),
      ),
    );

  const stats = new Map<string, { points: number; scoreDiff: number; won: number }>();
  const ensure = (pid: string) => {
    if (!stats.has(pid)) stats.set(pid, { points: 0, scoreDiff: 0, won: 0 });
    return stats.get(pid)!;
  };
  for (const result of resultRows) {
    if (!result.homeParticipantId || !result.awayParticipantId) continue;
    const home = ensure(result.homeParticipantId);
    const away = ensure(result.awayParticipantId);
    home.scoreDiff += result.homeScore - result.awayScore;
    away.scoreDiff += result.awayScore - result.homeScore;
    if (result.homeScore > result.awayScore) {
      home.points += 3;
      home.won += 1;
    } else if (result.awayScore > result.homeScore) {
      away.points += 3;
      away.won += 1;
    } else {
      home.points += 1;
      away.points += 1;
    }
  }

  return groupRows.map((group) => {
    const standings: StandingEntry[] = memberRows
      .filter((m) => m.groupId === group.id && m.status === "active")
      .map((member) => {
        const s = stats.get(member.participantId) ?? { points: 0, scoreDiff: 0, won: 0 };
        return {
          participantId: member.participantId,
          entryId: member.entryId,
          groupId: group.id,
          groupName: group.name,
          points: s.points,
          scoreDiff: s.scoreDiff,
          won: s.won,
          fullName: member.fullName,
        };
      });
    return { groupId: group.id, groupName: group.name, standings };
  });
}

/** Compute the ordered list of qualified entries for a game (by standings). */
export async function computeQualifiedEntries(
  seasonId: string,
  gameKey: string,
  rule: QualificationRule,
): Promise<StandingEntry[]> {
  const standings = await loadGroupStandings(seasonId, gameKey);
  const selection = selectQualifiersFromStandings(standings, rule);
  const all: StandingEntry[] = [];
  for (const group of standings) {
    for (const entry of selection.get(group.groupId) ?? []) all.push(entry);
  }
  return all;
}

export async function computeQualifiedParticipantIds(
  seasonId: string,
  gameKey: string,
  rule: QualificationRule,
): Promise<string[]> {
  const entries = await computeQualifiedEntries(seasonId, gameKey, rule);
  return [...new Set(entries.map((entry) => entry.participantId))];
}

/* -------------------------------------------------------------------------- */
/*  Knockout draw creation                                                   */
/* -------------------------------------------------------------------------- */

interface StoredDrawPlan {
  slots: Array<DrawEntrant | null>;
  matches: PlannedMatch[];
  stages: BracketPlan["stages"];
  qualificationRule: QualificationRule;
  qualifiedPerGroup: number;
}

export async function createKnockoutDraw(
  seasonId: string,
  gameKey: string,
  rule: QualificationRule,
  actor: SessionAdmin,
): Promise<ActionResult<{ drawId: string; qualifiedIds: string[]; bracketSize: number }>> {
  if (!hasPermission(actor, "fixtures.manage")) {
    return { ok: false, error: "You do not have permission to create knockout draws." };
  }
  try {
    const db = await getDb();
    const config = await loadSeasonConfig(seasonId);

    // Per-game qualification / knockout configuration overrides the season defaults.
    const [gameRow] = await db
      .select({ qualification: seasonGames.qualification, knockout: seasonGames.knockout })
      .from(seasonGames)
      .where(and(eq(seasonGames.seasonId, seasonId), eq(seasonGames.gameKey, gameKey)))
      .limit(1);
    const effectiveRule: QualificationRule =
      rule === "auto" && gameRow?.qualification?.mode ? gameRow.qualification.mode : rule;
    const thirdPlace = config.knockout.thirdPlace && (gameRow?.knockout?.thirdPlace ?? true);

    const standings = await loadGroupStandings(seasonId, gameKey);
    const totalParticipants = standings.reduce((sum, group) => sum + group.standings.length, 0);
    const perGroup = qualificationCount(effectiveRule, totalParticipants);
    const selection = selectQualifiersFromStandings(standings, effectiveRule);

    const entrants: DrawEntrant[] = [];
    for (const group of standings) {
      for (const entry of selection.get(group.groupId) ?? []) {
        entrants.push({
          entryId: entry.entryId,
          participantId: entry.participantId,
          groupId: entry.groupId,
          groupName: entry.groupName,
        });
      }
    }
    if (entrants.length < 2) {
      return {
        ok: false,
        error: `Not enough qualified participants for ${gameKey}. Found ${entrants.length}; at least 2 are required.`,
      };
    }

    const plan = planBracket(entrants, { thirdPlace });
    const planRef: StoredDrawPlan = {
      slots: plan.slots,
      matches: plan.matches,
      stages: plan.stages,
      qualificationRule: effectiveRule,
      qualifiedPerGroup: perGroup,
    };

    const [maxRow] = await db
      .select({ version: max(knockoutDraws.version) })
      .from(knockoutDraws)
      .where(and(eq(knockoutDraws.seasonId, seasonId), eq(knockoutDraws.gameKey, gameKey)));
    const version = (maxRow?.version ?? 0) + 1;

    const entropy = randomBytes(24).toString("hex");
    const now = new Date();
    const [draw] = await db
      .insert(knockoutDraws)
      .values({
        seasonId,
        gameKey,
        version,
        status: "published",
        bracketSize: plan.bracketSize,
        participantCount: entrants.length,
        entropy,
        drawResult: planRef as unknown as Record<string, unknown>,
        conductedByAdminId: actor.id,
        conductedAt: now,
        publishedAt: now,
      })
      .returning({ id: knockoutDraws.id });

    const materialized = await seedBracketStages(
      draw.id,
      {
        roundOf16: gameRow?.knockout?.roundOf16 ?? config.knockout.roundOf16,
        quarterFinals: gameRow?.knockout?.quarterFinals ?? config.knockout.quarterFinals,
        semiFinals: gameRow?.knockout?.semiFinals ?? config.knockout.semiFinals,
        thirdPlace,
        final: gameRow?.knockout?.final ?? config.knockout.final,
      },
      actor,
    );
    if (!materialized.ok) return { ok: false, error: materialized.error };

    const qualifiedIds = entrants.map((entrant) => entrant.participantId);
    await logAudit({
      adminId: actor.id,
      seasonId,
      action: "knockout.draw_created",
      entityType: "knockout_draw",
      entityId: draw.id,
      summary: `${actor.name} created knockout draw v${version} for ${gameKey} (${entrants.length} qualifiers)`,
      metadata: {
        gameKey,
        version,
        bracketSize: plan.bracketSize,
        participantCount: entrants.length,
        entropy,
      },
    });
    try {
      await notifyInApp(
        "knockout.draw_created",
        `Knockout draw created for ${gameKey}`,
        { seasonId, gameKey, drawId: draw.id, qualifiedCount: entrants.length },
      );
    } catch {}

    return { ok: true, data: { drawId: draw.id, qualifiedIds, bracketSize: plan.bracketSize } };
  } catch (error) {
    console.error("[competition] createKnockoutDraw failed", error);
    return { ok: false, error: "Could not create knockout draw." };
  }
}

/* -------------------------------------------------------------------------- */
/*  Bracket materialisation (stages, matches, fixtures, byes)                 */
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
  void config;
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

    const existingStages = await db
      .select({ name: bracketStages.name })
      .from(bracketStages)
      .where(eq(bracketStages.drawId, drawId))
      .orderBy(bracketStages.stageOrder);
    if (existingStages.length > 0) {
      return { ok: true, data: { stages: existingStages.map((stage) => stage.name) } };
    }

    const stored = draw.drawResult as unknown as StoredDrawPlan | null;
    if (!stored || !Array.isArray(stored.stages) || !Array.isArray(stored.matches)) {
      return { ok: false, error: "The draw has no stored bracket plan to materialize." };
    }

    const seasonConfig = await loadSeasonConfig(draw.seasonId);
    const calendar = seasonConfig.calendar;
    const tz = calendar.timezone || DEFAULT_TIMEZONE;

    const [season] = await db
      .select({ startsAt: seasons.startsAt })
      .from(seasons)
      .where(eq(seasons.id, draw.seasonId))
      .limit(1);

    const [maxVersionRow] = await db
      .select({ version: max(fixtureScheduleVersions.version) })
      .from(fixtureScheduleVersions)
      .where(eq(fixtureScheduleVersions.seasonId, draw.seasonId));
    const scheduleVersionNumber = (maxVersionRow?.version ?? 0) + 1;

    const [scheduleVersion] = await db
      .insert(fixtureScheduleVersions)
      .values({
        seasonId: draw.seasonId,
        version: scheduleVersionNumber,
        status: "published",
        notes: `Knockout draw ${draw.gameKey} v${draw.version}`,
        createdBy: actor.id,
        publishedAt: new Date(),
      })
      .returning({ id: fixtureScheduleVersions.id });

    const insertStages = stored.stages.map((stage, index) => ({
      id: randomUUID(),
      seasonId: draw.seasonId,
      gameKey: draw.gameKey,
      drawId: draw.id,
      name: stage.name,
      stageOrder: index + 1,
    }));
    await db.insert(bracketStages).values(insertStages);
    const stageIdByName = new Map(insertStages.map((stage) => [stage.name, stage.id]));

    const allEntryIds = [
      ...new Set(
        stored.matches.flatMap((match) =>
          [match.homeEntryId, match.awayEntryId].filter((id): id is string => Boolean(id)),
        ),
      ),
    ];
    const entryRows = allEntryIds.length
      ? await db
          .select({
            id: participantGameEntries.id,
            participantId: participantGameEntries.participantId,
          })
          .from(participantGameEntries)
          .where(inArray(participantGameEntries.id, allEntryIds))
      : [];
    const entryParticipant = new Map(entryRows.map((row) => [row.id, row.participantId]));

    const roundCount = stored.stages.filter((stage) => !stage.isThirdPlace).length;
    const baseDate = season?.startsAt ? new Date(season.startsAt) : new Date();
    const startDate = addDaysToDateString(
      utcToDateString(baseDate, tz),
      calendar.bufferDays + calendar.groupStageDays,
    );

    let matchNumber = 0;
    const orderedMatches = [...stored.matches].sort((a, b) => {
      if (a.stageOrder !== b.stageOrder) return a.stageOrder - b.stageOrder;
      return a.bracketPosition - b.bracketPosition;
    });

    for (const planned of orderedMatches) {
      matchNumber += 1;
      const stage = stored.stages.find((s) => s.name === planned.stageName);
      const stageId = stageIdByName.get(planned.stageName);
      if (!stageId) continue;
      const roundIndex =
        stage && stage.roundIndex !== null ? stage.roundIndex : Math.max(0, roundCount - 1);
      const scheduledDate = addDaysToDateString(startDate, roundIndex);
      const deadlineAt = zonedDateTimeToUtc(`${scheduledDate}T${calendar.dailyMatchDeadline}`, tz);

      const homeParticipantId = planned.homeEntryId
        ? entryParticipant.get(planned.homeEntryId) ?? null
        : null;
      const awayParticipantId = planned.awayEntryId
        ? entryParticipant.get(planned.awayEntryId) ?? null
        : null;

      const [fixture] = await db
        .insert(fixtures)
        .values({
          seasonId: draw.seasonId,
          gameKey: draw.gameKey,
          stage: "knockout",
          scheduleVersionId: scheduleVersion.id,
          bracketMatchId: planned.id,
          roundNumber: roundIndex + 1,
          matchNumber,
          homeEntryId: planned.homeEntryId,
          awayEntryId: planned.awayEntryId,
          homeParticipantId,
          awayParticipantId,
          scheduledDate,
          deadlineAt,
          status: "scheduled",
        })
        .returning({ id: fixtures.id });

      const isFirstRound = planned.homeSourceMatchId === null && planned.awaySourceMatchId === null;
      const hasHome = Boolean(planned.homeEntryId);
      const hasAway = Boolean(planned.awayEntryId);
      let status = "pending";
      let winnerEntryId: string | null = null;
      if (isFirstRound) {
        if (hasHome && hasAway) status = "ready";
        else if (hasHome || hasAway) {
          status = "bye";
          winnerEntryId = planned.homeEntryId ?? planned.awayEntryId ?? null;
        }
      }

      await db.insert(bracketMatches).values({
        id: planned.id,
        seasonId: draw.seasonId,
        gameKey: draw.gameKey,
        drawId: draw.id,
        stageId,
        fixtureId: fixture.id,
        bracketPosition: planned.bracketPosition,
        homeEntryId: planned.homeEntryId,
        awayEntryId: planned.awayEntryId,
        homeSourceMatchId: planned.homeSourceMatchId,
        awaySourceMatchId: planned.awaySourceMatchId,
        winnerEntryId,
        status,
      });
    }

    // Resolve first-round byes and cascade winners into the next round.
    const byeMatches = await db
      .select()
      .from(bracketMatches)
      .where(and(eq(bracketMatches.drawId, draw.id), eq(bracketMatches.status, "bye")));
    for (const bye of byeMatches) {
      if (bye.winnerEntryId) {
        await propagateBracketWinner(bye.id, bye.winnerEntryId, entryParticipant);
      }
    }

    return { ok: true, data: { stages: stored.stages.map((stage) => stage.name) } };
  } catch (error) {
    console.error("[competition] seedBracketStages failed", error);
    return { ok: false, error: "Could not seed bracket stages." };
  }
}

/* -------------------------------------------------------------------------- */
/*  Bracket progression                                                      */
/* -------------------------------------------------------------------------- */

function matchLoser(match: {
  homeEntryId: string | null;
  awayEntryId: string | null;
  winnerEntryId: string | null;
}): string | null {
  if (!match.winnerEntryId) return null;
  if (match.homeEntryId === match.winnerEntryId) return match.awayEntryId;
  if (match.awayEntryId === match.winnerEntryId) return match.homeEntryId;
  return null;
}

async function loadEntryParticipantCache(
  seasonId: string,
  gameKey: string,
): Promise<Map<string, string>> {
  const db = await getDb();
  const rows = await db
    .select({
      id: participantGameEntries.id,
      participantId: participantGameEntries.participantId,
    })
    .from(participantGameEntries)
    .where(
      and(
        eq(participantGameEntries.seasonId, seasonId),
        eq(participantGameEntries.gameKey, gameKey),
      ),
    );
  return new Map(rows.map((row) => [row.id, row.participantId]));
}

async function propagateBracketWinner(
  sourceMatchId: string,
  winnerEntryId: string,
  entryParticipant: Map<string, string>,
): Promise<void> {
  const db = await getDb();
  const [source] = await db
    .select()
    .from(bracketMatches)
    .where(eq(bracketMatches.id, sourceMatchId))
    .limit(1);
  if (!source) return;

  const targets = await db
    .select({ match: bracketMatches, stageName: bracketStages.name })
    .from(bracketMatches)
    .innerJoin(bracketStages, eq(bracketMatches.stageId, bracketStages.id))
    .where(
      or(
        eq(bracketMatches.homeSourceMatchId, sourceMatchId),
        eq(bracketMatches.awaySourceMatchId, sourceMatchId),
      ),
    );
  if (targets.length === 0) return;

  const loserEntryId = matchLoser(source);
  for (const { match: target, stageName } of targets) {
    const viaHome = target.homeSourceMatchId === sourceMatchId;
    const wantsLoser = stageName === "thirdPlace";
    const entryId = wantsLoser ? loserEntryId : winnerEntryId;
    if (!entryId) continue;
    const previousSideEntry = viaHome ? target.homeEntryId : target.awayEntryId;
    const homeEntryId = viaHome ? entryId : target.homeEntryId;
    const awayEntryId = viaHome ? target.awayEntryId : entryId;
    const homeParticipantId = entryParticipant.get(homeEntryId ?? "") ?? null;
    const awayParticipantId = entryParticipant.get(awayEntryId ?? "") ?? null;

    const winnerChanged = previousSideEntry !== entryId;
    const wasCompleted = target.winnerEntryId !== null && target.status === "completed";
    let nextStatus = target.status;
    let nextWinner = target.winnerEntryId;
    if (wasCompleted && winnerChanged) {
      nextStatus = "pending";
      nextWinner = null;
      await db
        .update(bracketMatches)
        .set({ winnerEntryId: null, status: "pending", homeScore: null, awayScore: null })
        .where(eq(bracketMatches.id, target.id));
      await resetDownstreamMatches(target.id);
    }
    if (nextStatus === "pending" && homeEntryId && awayEntryId) {
      nextStatus = "ready";
    }

    await db
      .update(bracketMatches)
      .set({
        homeEntryId,
        awayEntryId,
        winnerEntryId: nextWinner,
        status: nextStatus,
      })
      .where(eq(bracketMatches.id, target.id));

    if (target.fixtureId) {
      await db
        .update(fixtures)
        .set({
          homeEntryId,
          awayEntryId,
          homeParticipantId,
          awayParticipantId,
        })
        .where(eq(fixtures.id, target.fixtureId));
    }
  }
}

async function resetDownstreamMatches(matchId: string): Promise<void> {
  const db = await getDb();
  const targets = await db
    .select()
    .from(bracketMatches)
    .where(
      or(
        eq(bracketMatches.homeSourceMatchId, matchId),
        eq(bracketMatches.awaySourceMatchId, matchId),
      ),
    );
  for (const target of targets) {
    await resetDownstreamMatches(target.id);
    await db
      .update(bracketMatches)
      .set({ winnerEntryId: null, status: "pending", homeScore: null, awayScore: null })
      .where(eq(bracketMatches.id, target.id));
  }
}

/**
 * Called whenever a current official result is written for a fixture.
 * Updates the linked knockout bracket match, advances the winner/loser and
 * recalculates championship points when the final is decided.
 */
export async function applyOfficialResultToBracket(fixtureId: string): Promise<void> {
  try {
    const db = await getDb();
    const [fixture] = await db.select().from(fixtures).where(eq(fixtures.id, fixtureId)).limit(1);
    if (!fixture || !fixture.bracketMatchId) return;

    const [match] = await db
      .select()
      .from(bracketMatches)
      .where(eq(bracketMatches.id, fixture.bracketMatchId))
      .limit(1);
    if (!match) return;

    const [result] = await db
      .select()
      .from(officialResults)
      .where(
        and(eq(officialResults.fixtureId, fixtureId), eq(officialResults.isCurrent, true)),
      )
      .limit(1);
    if (!result) return;

    const entryParticipant = await loadEntryParticipantCache(match.seasonId, match.gameKey);

    if (result.homeScore === result.awayScore) {
      // A knockout match must have a winner; keep the match open for an override.
      if (match.winnerEntryId) {
        await db
          .update(bracketMatches)
          .set({ winnerEntryId: null, status: "ready", homeScore: result.homeScore, awayScore: result.awayScore })
          .where(eq(bracketMatches.id, match.id));
        await resetDownstreamMatches(match.id);
      } else {
        await db
          .update(bracketMatches)
          .set({ homeScore: result.homeScore, awayScore: result.awayScore })
          .where(eq(bracketMatches.id, match.id));
      }
      return;
    }

    const winnerEntryId = result.homeScore > result.awayScore ? match.homeEntryId : match.awayEntryId;
    if (!winnerEntryId) return;

    await db
      .update(bracketMatches)
      .set({
        homeScore: result.homeScore,
        awayScore: result.awayScore,
        winnerEntryId,
        status: "completed",
      })
      .where(eq(bracketMatches.id, match.id));

    await propagateBracketWinner(match.id, winnerEntryId, entryParticipant);

    const [stage] = await db
      .select({ name: bracketStages.name })
      .from(bracketStages)
      .where(eq(bracketStages.id, match.stageId))
      .limit(1);
    if (stage?.name === "final") {
      await calculateGameChampionship(match.seasonId, match.gameKey);
    }
  } catch (error) {
    console.error("[competition] applyOfficialResultToBracket failed", error);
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
