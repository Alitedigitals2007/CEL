"use server";

import { and, eq, sql } from "drizzle-orm";
import { getDb } from "@/db";
import { groupMembers, groups } from "@/db/schema/competition";
import { participantGameEntries } from "@/db/schema/participants";
import type { ActionResult } from "@/lib/seasons/errors";
import { allocateParticipantsSnake } from "./engine";

/** Create group rows for a game within a season. */
export async function createGroups(
  seasonId: string,
  gameKey: string,
  groupCount: number,
): Promise<ActionResult<{ groupIds: string[] }>> {
  if (groupCount < 2) {
    return { ok: false, error: "At least 2 groups are required." };
  }
  try {
    const db = await getDb();
    const names = Array.from({ length: groupCount }, (_, i) => `Group ${String.fromCharCode(65 + i)}`);
    const inserted = await db
      .insert(groups)
      .values(
        names.map((name, i) => ({ seasonId, gameKey, name, slotIndex: i })),
      )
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
    const result = allocateParticipantsSnake(participants, groupIds.length);
    // clear existing memberships for these groups
    await db.delete(groupMembers).where(sql`${groupMembers.groupId} IN (${sql.join(groupIds.map((g) => sql`${g}`), sql`, `)})`);
    let assigned = 0;
    groupIds.forEach((gid, idx) => {
      const memberIds = result.assignment.get(`group-${idx}`) ?? [];
      // map participant ids back to entry ids
      const memberEntryIds = entries
        .filter((e) => memberIds.includes(e.participantId))
        .map((e) => e.id);
      memberEntryIds.forEach(async (entryId) => {
        const participantId = entries.find((e) => e.id === entryId)?.participantId;
        if (!participantId) return;
        await db.insert(groupMembers).values({ groupId: gid, seasonId, entryId, participantId });
        assigned += 1;
      });
    });
    return { ok: true, data: { assigned } };
  } catch (error) {
    console.error("[competition] assignGroupMembers failed", error);
    return { ok: false, error: "Could not assign group members." };
  }
}
