import { getDb } from "@/db";
import { seasonGames } from "@/db/schema";
import { and, eq } from "drizzle-orm";
import { createGroups, assignGroupMembers } from "./groups";
import { generateGroupFixtures } from "./fixtures";

export async function autoSetupGame(
  seasonId: string,
  gameKey: string,
): Promise<{ groupIds: string[]; fixtureIds: string[]; error?: string }> {
  try {
    // 1) create groups (uses configured groupCount from seasonGames)
    const createResult = await createGroups(seasonId, gameKey);
    if (!createResult.ok) {
      return { groupIds: [], fixtureIds: [], error: createResult.error };
    }
    const groupIds = createResult.data?.groupIds ?? [];

    // 2) assign members (snake balanced allocation)
    const assignResult = await assignGroupMembers(seasonId, gameKey, groupIds);
    if (!assignResult.ok) {
      return { groupIds, fixtureIds: [], error: assignResult.error };
    }

    // 3) generate round‑robin group fixtures
    const fixturesResult = await generateGroupFixtures(seasonId, gameKey, groupIds);
    if (!fixturesResult.ok) {
      return { groupIds, fixtureIds: [], error: fixturesResult.error };
    }

    return {
      groupIds,
      fixtureIds: fixturesResult.data?.fixtureIds ?? [],
      error: undefined,
    };
  } catch (error) {
    console.error("[auto-setup] autoSetupGame failed", error);
    return { groupIds: [], fixtureIds: [], error: "Auto-setup failed." };
  }
}

export async function autoSetupSeason(
  seasonId: string,
): Promise<{ games: Record<string, { groupIds: string[]; fixtureIds: string[]; error?: string }> }> {
  const db = await getDb();
  const games = await db
    .select({ gameKey: seasonGames.gameKey })
    .from(seasonGames)
    .where(
      and(
        eq(seasonGames.seasonId, seasonId),
        eq(seasonGames.enabled, true),
      ),
    );

  const results: Record<string, { groupIds: string[]; fixtureIds: string[]; error?: string }> = {};
  for (const { gameKey } of games) {
    results[gameKey] = await autoSetupGame(seasonId, gameKey);
  }
  return { games: results };
}