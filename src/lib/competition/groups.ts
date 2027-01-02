"use server";

import { and, eq } from "drizzle-orm";
import { getDb } from "@/db";
import { groupMembers, groups } from "@/db/schema/competition";
import { participantGameEntries } from "@/db/schema/participants";
import { seasonGames } from "@/db/schema/seasons";
import type { ActionResult } from "@/lib/seasons/errors";
import { allocateParticipantsSnake } from "./engine";

/** Create group rows for a game within a season. */
export async function createGroups(
  seasonId: string,
  gameKey: string,
  groupCount?: number,
): Promise<ActionResult<{ groupIds: string[] }>> {
  try {
    const db = await getDb();
    const existing = await db
      .select({ id: groups.id })
      .from(groups)
      .where(and(eq(groups.seasonId, seasonId), eq(groups.gameKey, gameKey)))
      .orderBy(groups.slotIndex);
    if (existing.length > 0) {
      return { ok: true, data: { groupIds: existing.map((g) => g.id) } };
    }

    let count = groupCount;
    if (!count) {
      const [game] = await db
        .select({ groupCount: seasonGames.groupCount })
        .from(seasonGames)
        .where(and(eq(seasonGames.seasonId, seasonId), eq(seasonGames.gameKey, gameKey)))
        .limit(1);
      count = game?.groupCount ?? 4;
    }
    if (count < 2) {
      return { ok: false, error: "At least 2 groups are required." };
    }
    const names = Array.from({ length: count }, (_, i) => `Group ${String.fromCharCode(65 + i)}`);
    const inserted = await db
      .insert(groups)
      .values(names.map((name, i) => ({ seasonId, gameKey, name, slotIndex: i })))
      .returning({ id: groups.id });
    return { ok: true, data: { groupIds: inserted.map((r) => r.id) } };
  } catch (error) {
    console.error("[competition] createGroups failed", error);
    return { ok: false, error: "Could not create groups." };
  }
}

/** Assign active participant game entries for a game into groups,
 *  balanced by snake allocation. Existing memberships are replaced. */
export async function assignGroupMembers(
  seasonId: string,
  gameKey: string,
  groupIds: string[],
): Promise<ActionResult<{ assigned: number }>> {
  try {
    const db = await getDb();
    let targetGroupIds = groupIds;
    if (targetGroupIds.length === 0) {
      const rows = await db
        .select({ id: groups.id })
        .from(groups)
        .where(and(eq(groups.seasonId, seasonId), eq(groups.gameKey, gameKey)))
        .orderBy(groups.slotIndex);
      targetGroupIds = rows.map((r) => r.id);
    }
    if (targetGroupIds.length < 2) {
      return { ok: false, error: "Create at least 2 groups before assigning members." };
    }

    const entries = await db
      .select({
        id: participantGameEntries.id,
        participantId: participantGameEntries.participantId,
        username: participantGameEntries.gamingUsername,
      })
      .from(participantGameEntries)
      .where(
        and(
          eq(participantGameEntries.seasonId, seasonId),
          eq(participantGameEntries.gameKey, gameKey),
          eq(participantGameEntries.status, "active"),
        ),
      );
    if (entries.length === 0) {
      return { ok: false, error: "No active participants for this game." };
    }
    const participants = entries.map((e) => ({ id: e.participantId, orderKey: e.username }));
    const result = allocateParticipantsSnake(participants, targetGroupIds.length);
    const entryByParticipant = new Map(entries.map((e) => [e.participantId, e]));

    // Only clear memberships in the target groups.
    for (const gid of targetGroupIds) {
      await db.delete(groupMembers).where(eq(groupMembers.groupId, gid));
    }

    const rows: { groupId: string; seasonId: string; entryId: string; participantId: string }[] = [];
    targetGroupIds.forEach((gid, idx) => {
      const memberIds = result.assignment.get(`group-${idx}`) ?? [];
      for (const participantId of memberIds) {
        const entry = entryByParticipant.get(participantId);
        if (!entry) continue;
        rows.push({
          groupId: gid,
          seasonId,
          entryId: entry.id,
          participantId: entry.participantId,
        });
      }
    });
    if (rows.length > 0) {
      await db.insert(groupMembers).values(rows);
    }
    return { ok: true, data: { assigned: rows.length } };
  } catch (error) {
    console.error("[competition] assignGroupMembers failed", error);
    return { ok: false, error: "Could not assign group members." };
  }
}
