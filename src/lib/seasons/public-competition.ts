import "server-only";
import { and, desc, eq, inArray } from "drizzle-orm";
import { getDb } from "@/db";
import {
  bracketMatches,
  bracketStages,
  fixtures,
  groups,
  groupMembers,
  individualChampions,
  knockoutDraws,
  officialResults,
  overallLeaderboards,
  participants,
} from "@/db/schema";

/* -------------------------------------------------------------------------- */
/*  Publicly visible competition data                                         */
/* -------------------------------------------------------------------------- */

export interface PublicFixtureRow {
  id: string;
  gameKey: string;
  stage: string;
  scheduledDate: string;
  status: string;
  homeName: string | null;
  awayName: string | null;
  homeScore: number | null;
  awayScore: number | null;
}

export async function listPublicFixtures(seasonId: string, limit = 200): Promise<PublicFixtureRow[]> {
  try {
    const db = await getDb();
    const rows = await db
      .select({
        id: fixtures.id,
        gameKey: fixtures.gameKey,
        stage: fixtures.stage,
        scheduledDate: fixtures.scheduledDate,
        status: fixtures.status,
        homeParticipantId: fixtures.homeParticipantId,
        awayParticipantId: fixtures.awayParticipantId,
      })
      .from(fixtures)
      .where(and(eq(fixtures.seasonId, seasonId), inArray(fixtures.status, ["released", "approved", "walkover", "awaiting_result", "result_submitted"])))
      .orderBy(fixtures.scheduledDate)
      .limit(limit);

    const participantIds = [
      ...new Set(rows.flatMap((r) => [r.homeParticipantId, r.awayParticipantId]).filter((v): v is string => Boolean(v))),
    ];
    const nameRows = participantIds.length
      ? await db
          .select({ id: participants.id, fullName: participants.fullName })
          .from(participants)
          .where(inArray(participants.id, participantIds))
      : [];
    const names = new Map(nameRows.map((r) => [r.id, r.fullName]));

    const resultRows = rows.length
      ? await db
          .select({
            fixtureId: officialResults.fixtureId,
            homeScore: officialResults.homeScore,
            awayScore: officialResults.awayScore,
          })
          .from(officialResults)
          .where(and(inArray(officialResults.fixtureId, rows.map((r) => r.id)), eq(officialResults.isCurrent, true)))
      : [];
    const results = new Map(resultRows.map((r) => [r.fixtureId, r]));

    return rows.map((r) => ({
      id: r.id,
      gameKey: r.gameKey,
      stage: r.stage,
      scheduledDate: r.scheduledDate,
      status: r.status,
      homeName: r.homeParticipantId ? names.get(r.homeParticipantId) ?? null : null,
      awayName: r.awayParticipantId ? names.get(r.awayParticipantId) ?? null : null,
      homeScore: results.get(r.id)?.homeScore ?? null,
      awayScore: results.get(r.id)?.awayScore ?? null,
    }));
  } catch (error) {
    console.error("[public-competition] fixtures unavailable", error);
    return [];
  }
}

export interface PublicStandingRow {
  participantId: string;
  fullName: string;
  played: number;
  won: number;
  drawn: number;
  lost: number;
  scoreDiff: number;
  points: number;
}

export interface PublicGroupStandings {
  gameKey: string;
  groupName: string;
  rows: PublicStandingRow[];
}

export async function computePublicStandings(seasonId: string): Promise<PublicGroupStandings[]> {
  try {
    const db = await getDb();
    const groupRows = await db
      .select({ id: groups.id, gameKey: groups.gameKey, name: groups.name, slotIndex: groups.slotIndex })
      .from(groups)
      .where(eq(groups.seasonId, seasonId))
      .orderBy(groups.gameKey, groups.slotIndex);

    const memberRows = await db
      .select({ groupId: groupMembers.groupId, participantId: groupMembers.participantId })
      .from(groupMembers)
      .where(eq(groupMembers.seasonId, seasonId));

    const memberIds = [...new Set(memberRows.map((m) => m.participantId))];
    const nameRows = memberIds.length
      ? await db
          .select({ id: participants.id, fullName: participants.fullName })
          .from(participants)
          .where(inArray(participants.id, memberIds))
      : [];
    const names = new Map(nameRows.map((r) => [r.id, r.fullName]));

    const resultRows = await db
      .select({
        fixtureId: officialResults.fixtureId,
        groupId: fixtures.groupId,
        homeParticipantId: fixtures.homeParticipantId,
        awayParticipantId: fixtures.awayParticipantId,
        homeScore: officialResults.homeScore,
        awayScore: officialResults.awayScore,
      })
      .from(officialResults)
      .innerJoin(fixtures, eq(officialResults.fixtureId, fixtures.id))
      .where(and(eq(officialResults.seasonId, seasonId), eq(officialResults.isCurrent, true)));

    const standings: PublicGroupStandings[] = [];
    for (const group of groupRows) {
      const groupMemberIds = new Set(memberRows.filter((m) => m.groupId === group.id).map((m) => m.participantId));
      const table = new Map<string, PublicStandingRow>();
      for (const pid of groupMemberIds) {
        table.set(pid, {
          participantId: pid,
          fullName: names.get(pid) ?? "Unknown",
          played: 0,
          won: 0,
          drawn: 0,
          lost: 0,
          scoreDiff: 0,
          points: 0,
        });
      }
      for (const result of resultRows) {
        if (!result.groupId || result.groupId !== group.id) continue;
        const home = result.homeParticipantId ? table.get(result.homeParticipantId) : undefined;
        const away = result.awayParticipantId ? table.get(result.awayParticipantId) : undefined;
        if (!home || !away) continue;
        home.played += 1;
        away.played += 1;
        home.scoreDiff += result.homeScore - result.awayScore;
        away.scoreDiff += result.awayScore - result.homeScore;
        if (result.homeScore > result.awayScore) {
          home.won += 1;
          home.points += 3;
          away.lost += 1;
        } else if (result.awayScore > result.homeScore) {
          away.won += 1;
          away.points += 3;
          home.lost += 1;
        } else {
          home.drawn += 1;
          away.drawn += 1;
          home.points += 1;
          away.points += 1;
        }
      }
      const rows = [...table.values()].sort((a, b) => {
        if (b.points !== a.points) return b.points - a.points;
        if (b.scoreDiff !== a.scoreDiff) return b.scoreDiff - a.scoreDiff;
        return a.fullName.localeCompare(b.fullName);
      });
      standings.push({ gameKey: group.gameKey, groupName: group.name, rows });
    }
    return standings;
  } catch (error) {
    console.error("[public-competition] standings unavailable", error);
    return [];
  }
}

export interface PublicOfficialResultRow {
  fixtureId: string;
  gameKey: string;
  scheduledDate: string;
  outcome: string;
  homeName: string | null;
  awayName: string | null;
  homeScore: number;
  awayScore: number;
  approvedAt: Date;
}

export async function listPublicOfficialResults(seasonId: string, limit = 100): Promise<PublicOfficialResultRow[]> {
  try {
    const db = await getDb();
    const rows = await db
      .select({
        fixtureId: fixtures.id,
        gameKey: fixtures.gameKey,
        scheduledDate: fixtures.scheduledDate,
        outcome: officialResults.outcome,
        homeParticipantId: fixtures.homeParticipantId,
        awayParticipantId: fixtures.awayParticipantId,
        homeScore: officialResults.homeScore,
        awayScore: officialResults.awayScore,
        approvedAt: officialResults.approvedAt,
      })
      .from(officialResults)
      .innerJoin(fixtures, eq(officialResults.fixtureId, fixtures.id))
      .where(and(eq(officialResults.seasonId, seasonId), eq(officialResults.isCurrent, true)))
      .orderBy(desc(officialResults.approvedAt))
      .limit(limit);

    const participantIds = [
      ...new Set(rows.flatMap((r) => [r.homeParticipantId, r.awayParticipantId]).filter((v): v is string => Boolean(v))),
    ];
    const nameRows = participantIds.length
      ? await db
          .select({ id: participants.id, fullName: participants.fullName })
          .from(participants)
          .where(inArray(participants.id, participantIds))
      : [];
    const names = new Map(nameRows.map((r) => [r.id, r.fullName]));

    return rows.map((r) => ({
      fixtureId: r.fixtureId,
      gameKey: r.gameKey,
      scheduledDate: r.scheduledDate,
      outcome: r.outcome,
      homeName: r.homeParticipantId ? names.get(r.homeParticipantId) ?? null : null,
      awayName: r.awayParticipantId ? names.get(r.awayParticipantId) ?? null : null,
      homeScore: r.homeScore,
      awayScore: r.awayScore,
      approvedAt: r.approvedAt,
    }));
  } catch (error) {
    console.error("[public-competition] official results unavailable", error);
    return [];
  }
}

export interface PublicBracketStage {
  name: string;
  stageOrder: number;
  matches: Array<{
    id: string;
    position: number;
    homeName: string | null;
    awayName: string | null;
    homeScore: number | null;
    awayScore: number | null;
    status: string;
  }>;
}

export async function listPublicBrackets(seasonId: string): Promise<PublicBracketStage[]> {
  try {
    const db = await getDb();
    const matchRows = await db
      .select({
        id: bracketMatches.id,
        gameKey: bracketMatches.gameKey,
        stageId: bracketMatches.stageId,
        position: bracketMatches.bracketPosition,
        status: bracketMatches.status,
        homeScore: bracketMatches.homeScore,
        awayScore: bracketMatches.awayScore,
      })
      .from(bracketMatches)
      .where(eq(bracketMatches.seasonId, seasonId))
      .orderBy(bracketMatches.bracketPosition);

    const stageRows = await db
      .select({ id: bracketStages.id, name: bracketStages.name, stageOrder: bracketStages.stageOrder })
      .from(bracketStages)
      .where(eq(bracketStages.seasonId, seasonId))
      .orderBy(bracketStages.stageOrder);

    const stages: PublicBracketStage[] = stageRows.map((s) => ({
      name: s.name,
      stageOrder: s.stageOrder,
      matches: matchRows
        .filter((m) => m.stageId === s.id)
        .map((m) => ({
          id: m.id,
          position: m.position,
          homeName: null,
          awayName: null,
          homeScore: m.homeScore,
          awayScore: m.awayScore,
          status: m.status,
        })),
    }));
    return stages;
  } catch (error) {
    console.error("[public-competition] brackets unavailable", error);
    return [];
  }
}

export async function listPublicChampions(seasonId: string): Promise<
  Array<{
    gameKey: string;
    fullName: string;
    participantId: string;
    awardedAt: Date;
  }>
> {
  try {
    const db = await getDb();
    const rows = await db
      .select({
        gameKey: individualChampions.gameKey,
        fullName: participants.fullName,
        participantId: individualChampions.participantId,
        awardedAt: individualChampions.awardedAt,
      })
      .from(individualChampions)
      .innerJoin(participants, eq(individualChampions.participantId, participants.id))
      .where(eq(individualChampions.seasonId, seasonId))
      .orderBy(individualChampions.gameKey);
    return rows;
  } catch (error) {
    console.error("[public-competition] champions unavailable", error);
    return [];
  }
}

export async function listPublicOverallLeaderboard(seasonId: string): Promise<
  Array<{
    fullName: string;
    participantId: string;
    gamesEntered: number;
    totalPoints: number;
    overallScore: number;
    rank: number;
    eligible: boolean;
  }>
> {
  try {
    const db = await getDb();
    const rows = await db
      .select({
        fullName: participants.fullName,
        participantId: overallLeaderboards.participantId,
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
  } catch (error) {
    console.error("[public-competition] overall leaderboard unavailable", error);
    return [];
  }
}

export async function listPublicKnockoutDraws(seasonId: string) {
  try {
    const db = await getDb();
    return db
      .select({
        id: knockoutDraws.id,
        gameKey: knockoutDraws.gameKey,
        version: knockoutDraws.version,
        status: knockoutDraws.status,
        bracketSize: knockoutDraws.bracketSize,
        participantCount: knockoutDraws.participantCount,
        createdAt: knockoutDraws.createdAt,
      })
      .from(knockoutDraws)
      .where(eq(knockoutDraws.seasonId, seasonId))
      .orderBy(desc(knockoutDraws.createdAt));
  } catch (error) {
    console.error("[public-competition] draws unavailable", error);
    return [];
  }
}
