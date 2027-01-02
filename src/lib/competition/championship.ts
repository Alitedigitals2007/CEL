import { and, desc, eq } from "drizzle-orm";
import { getDb } from "@/db";
import {
  bracketMatches,
  bracketStages,
  championshipScores,
  fixtures,
  individualChampions,
  knockoutDraws,
  officialResults,
  overallLeaderboards,
  participantGameEntries,
  participants,
  seasonSettings,
  withdrawals,
} from "@/db/schema";
import type { ActionResult } from "@/lib/seasons/errors";
import type { SessionAdmin } from "@/lib/auth/session";
import { hasPermission } from "@/lib/auth/permissions";
import { normalizeConfig } from "@/lib/seasons/setup-mapping";
import { pointsForPosition, rankOverall } from "./championship-engine";

async function loadSeasonConfig(seasonId: string) {
  const db = await getDb();
  const [row] = await db
    .select({ config: seasonSettings.settings })
    .from(seasonSettings)
    .where(eq(seasonSettings.seasonId, seasonId))
    .limit(1);
  return normalizeConfig(row?.config);
}

interface EntryInfo {
  entryId: string;
  participantId: string;
  fullName: string;
  gameKey: string;
}

function loserOf(match: { homeEntryId: string | null; awayEntryId: string | null; winnerEntryId: string | null }): string | null {
  if (!match.winnerEntryId) return null;
  if (match.homeEntryId === match.winnerEntryId) return match.awayEntryId;
  if (match.awayEntryId === match.winnerEntryId) return match.homeEntryId;
  return null;
}

/**
 * Compute persisted championship points for one game's knockout bracket,
 * record the individual champion and refresh the overall leaderboard.
 */
export async function calculateGameChampionship(
  seasonId: string,
  gameKey: string,
  actor?: SessionAdmin,
): Promise<ActionResult<{ scored: number; championParticipantId: string | null }>> {
  if (actor && !hasPermission(actor, "champions.manage")) {
    return { ok: false, error: "You do not have permission to manage champions." };
  }
  try {
    const db = await getDb();
    const config = await loadSeasonConfig(seasonId);

    const [draw] = await db
      .select()
      .from(knockoutDraws)
      .where(and(eq(knockoutDraws.seasonId, seasonId), eq(knockoutDraws.gameKey, gameKey)))
      .orderBy(desc(knockoutDraws.version))
      .limit(1);
    if (!draw) return { ok: false, error: "No knockout draw exists for this game yet." };

    const [stages, matches, entryRows] = await Promise.all([
      db.select().from(bracketStages).where(eq(bracketStages.drawId, draw.id)).orderBy(bracketStages.stageOrder),
      db.select().from(bracketMatches).where(eq(bracketMatches.drawId, draw.id)),
      db
        .select({
          entryId: participantGameEntries.id,
          participantId: participantGameEntries.participantId,
          fullName: participants.fullName,
          gameKey: participantGameEntries.gameKey,
        })
        .from(participantGameEntries)
        .innerJoin(participants, eq(participantGameEntries.participantId, participants.id))
        .where(and(eq(participantGameEntries.seasonId, seasonId), eq(participantGameEntries.gameKey, gameKey))),
    ]);
    const entriesById = new Map<string, EntryInfo>(entryRows.map((row) => [row.entryId, row]));

    const finalStage = stages.find((stage) => stage.name === "final");
    if (!finalStage) return { ok: false, error: "The bracket has no final stage." };
    const finalMatch = matches.find((m) => m.stageId === finalStage.id);
    if (!finalMatch || !finalMatch.winnerEntryId) {
      return { ok: false, error: "The final result has not been completed yet." };
    }

    const isComplete = (m: (typeof matches)[number]) =>
      m.winnerEntryId !== null && (m.status === "completed" || m.status === "bye");

    // Seed order within a round band uses group-stage performance (points, diff, wins).
    const groupResults = await db
      .select({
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
          eq(fixtures.gameKey, gameKey),
          eq(fixtures.stage, "group"),
          eq(officialResults.isCurrent, true),
        ),
      );

    const seedStats = new Map<string, { points: number; diff: number; won: number }>();
    const ensure = (pid: string) => {
      if (!seedStats.has(pid)) seedStats.set(pid, { points: 0, diff: 0, won: 0 });
      return seedStats.get(pid)!;
    };
    for (const result of groupResults) {
      if (!result.homeParticipantId || !result.awayParticipantId) continue;
      const home = ensure(result.homeParticipantId);
      const away = ensure(result.awayParticipantId);
      home.diff += result.homeScore - result.awayScore;
      away.diff += result.awayScore - result.homeScore;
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
    const seedOf = (participantId: string) => seedStats.get(participantId) ?? { points: 0, diff: 0, won: 0 };
    const sortBySeed = (a: EntryInfo, b: EntryInfo) => {
      const sa = seedOf(a.participantId);
      const sb = seedOf(b.participantId);
      if (sb.points !== sa.points) return sb.points - sa.points;
      if (sb.diff !== sa.diff) return sb.diff - sa.diff;
      if (sb.won !== sa.won) return sb.won - sa.won;
      return a.fullName.localeCompare(b.fullName);
    };

    const positions = new Map<string, number>();
    const assign = (entryId: string | null | undefined, position: number) => {
      if (!entryId) return;
      if (!positions.has(entryId)) positions.set(entryId, position);
    };

    // 1st / 2nd
    assign(finalMatch.winnerEntryId, 1);
    const finalLoser = loserOf(finalMatch);
    if (finalLoser) assign(finalLoser, 2);

    // 3rd / 4th via third-place match when available
    const thirdStage = stages.find((stage) => stage.name === "thirdPlace");
    let thirdHandled = false;
    if (thirdStage) {
      const thirdMatch = matches.find((m) => m.stageId === thirdStage.id);
      if (thirdMatch && isComplete(thirdMatch)) {
        assign(thirdMatch.winnerEntryId, 3);
        const loser = loserOf(thirdMatch);
        if (loser) assign(loser, 4);
        thirdHandled = true;
      }
    }

    for (const stage of stages) {
      if (stage.name === "final" || stage.name === "thirdPlace") continue;
      const stageMatches = matches.filter((m) => m.stageId === stage.id);
      const completed = stageMatches.filter(isComplete);
      const losers = completed
        .map(loserOf)
        .filter((id): id is string => Boolean(id))
        .map((entryId) => entriesById.get(entryId))
        .filter((entry): entry is EntryInfo => Boolean(entry))
        .sort(sortBySeed);
      if (losers.length === 0) continue;

      if (stage.name === "semiFinals") {
        if (thirdHandled) continue;
        // No third-place match: both semifinal losers share 3rd place points.
        for (const loser of losers) assign(loser.entryId, 3);
        continue;
      }

      const startPosition = stageMatches.length + 1;
      losers.forEach((entry, index) => assign(entry.entryId, startPosition + index));
    }

    const scale = config.championship.pointsScale;
    const scoredRows = [...positions.entries()]
      .map(([entryId, position]) => {
        const entry = entriesById.get(entryId);
        if (!entry) return null;
        return {
          seasonId,
          participantId: entry.participantId,
          gameKey,
          position,
          points: pointsForPosition(scale, position),
        };
      })
      .filter((row): row is NonNullable<typeof row> => Boolean(row));

    await db
      .delete(championshipScores)
      .where(and(eq(championshipScores.seasonId, seasonId), eq(championshipScores.gameKey, gameKey)));
    if (scoredRows.length > 0) {
      await db.insert(championshipScores).values(scoredRows);
    }

    const championEntry = entriesById.get(finalMatch.winnerEntryId);
    let championParticipantId: string | null = null;
    if (championEntry) {
      championParticipantId = championEntry.participantId;
      await db
        .insert(individualChampions)
        .values({
          seasonId,
          gameKey,
          participantId: championEntry.participantId,
          entryId: championEntry.entryId,
          awardedAt: new Date(),
        })
        .onConflictDoUpdate({
          target: [individualChampions.seasonId, individualChampions.gameKey],
          set: {
            participantId: championEntry.participantId,
            entryId: championEntry.entryId,
            awardedAt: new Date(),
          },
        });
    }

    const overall = await recalculateOverallLeaderboard(seasonId);
    if (!overall.ok) return { ok: false, error: overall.error };

    return { ok: true, data: { scored: scoredRows.length, championParticipantId } };
  } catch (error) {
    console.error("[championship] calculateGameChampionship failed", error);
    return { ok: false, error: "Could not calculate championship points." };
  }
}

/** Recompute the persisted overall championship leaderboard for a season. */
export async function recalculateOverallLeaderboard(
  seasonId: string,
  actor?: SessionAdmin,
): Promise<ActionResult<{ rows: number }>> {
  if (actor && !hasPermission(actor, "champions.manage")) {
    return { ok: false, error: "You do not have permission to manage champions." };
  }
  try {
    const db = await getDb();
    const config = await loadSeasonConfig(seasonId);

    const [entryRows, scoreRows, championRows, withdrawalRows] = await Promise.all([
      db
        .select({
          participantId: participantGameEntries.participantId,
          gameKey: participantGameEntries.gameKey,
          status: participantGameEntries.status,
        })
        .from(participantGameEntries)
        .where(eq(participantGameEntries.seasonId, seasonId)),
      db
        .select({
          participantId: championshipScores.participantId,
          gameKey: championshipScores.gameKey,
          points: championshipScores.points,
        })
        .from(championshipScores)
        .where(eq(championshipScores.seasonId, seasonId)),
      db
        .select({ participantId: individualChampions.participantId })
        .from(individualChampions)
        .where(eq(individualChampions.seasonId, seasonId)),
      db
        .select({
          participantId: withdrawals.participantId,
          gameKey: withdrawals.gameKey,
        })
        .from(withdrawals)
        .where(and(eq(withdrawals.seasonId, seasonId), eq(withdrawals.status, "approved"))),
    ]);

    const gamesEntered = new Map<string, Set<string>>();
    for (const entry of entryRows) {
      if (!gamesEntered.has(entry.participantId)) gamesEntered.set(entry.participantId, new Set());
      gamesEntered.get(entry.participantId)!.add(entry.gameKey);
    }

    const forfeited = new Set<string>();
    for (const withdrawal of withdrawalRows) {
      if (withdrawal.gameKey) forfeited.add(`${withdrawal.participantId}:${withdrawal.gameKey}`);
      else forfeited.add(`${withdrawal.participantId}:*`);
    }
    for (const entry of entryRows) {
      if (entry.status === "withdrawn" || entry.status === "disqualified") {
        forfeited.add(`${entry.participantId}:${entry.gameKey}`);
      }
    }

    const totalPoints = new Map<string, number>();
    for (const score of scoreRows) {
      const key = `${score.participantId}:${score.gameKey}`;
      if (forfeited.has(key) || forfeited.has(`${score.participantId}:*`)) continue;
      totalPoints.set(score.participantId, (totalPoints.get(score.participantId) ?? 0) + score.points);
    }

    const titlesWon = new Map<string, number>();
    for (const champion of championRows) {
      titlesWon.set(champion.participantId, (titlesWon.get(champion.participantId) ?? 0) + 1);
    }

    const participantIds = new Set<string>([
      ...gamesEntered.keys(),
      ...totalPoints.keys(),
      ...titlesWon.keys(),
    ]);

    const ranked = rankOverall(
      [...participantIds].map((participantId) => ({
        participantId,
        gamesEntered: gamesEntered.get(participantId)?.size ?? 0,
        totalPoints: totalPoints.get(participantId) ?? 0,
        titlesWon: titlesWon.get(participantId) ?? 0,
      })),
      config.championship.minGamesForOverall,
    );

    const now = new Date();
    await db.delete(overallLeaderboards).where(eq(overallLeaderboards.seasonId, seasonId));
    if (ranked.length > 0) {
      await db.insert(overallLeaderboards).values(
        ranked.map((row) => ({
          seasonId,
          participantId: row.participantId,
          gamesEntered: row.gamesEntered,
          totalPoints: row.totalPoints,
          overallScore: row.overallScore,
          rank: row.rank,
          eligible: row.eligible,
          calculatedAt: now,
        })),
      );
    }

    return { ok: true, data: { rows: ranked.length } };
  } catch (error) {
    console.error("[championship] recalculateOverallLeaderboard failed", error);
    return { ok: false, error: "Could not recalculate the overall leaderboard." };
  }
}

/** List championship point breakdowns for a season (admin helpers). */
export async function listSeasonChampionshipScores(seasonId: string) {
  const db = await getDb();
  if (!seasonId) return [];
  return db
    .select({
      id: championshipScores.id,
      gameKey: championshipScores.gameKey,
      participantId: championshipScores.participantId,
      fullName: participants.fullName,
      position: championshipScores.position,
      points: championshipScores.points,
    })
    .from(championshipScores)
    .innerJoin(participants, eq(championshipScores.participantId, participants.id))
    .where(eq(championshipScores.seasonId, seasonId))
    .orderBy(championshipScores.gameKey, championshipScores.position);
}
