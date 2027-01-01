"use server";

import { and, eq } from "drizzle-orm";
import { getDb } from "@/db";
import {
  fixtureReleases,
  fixtures,
  fixtureScheduleVersions,
} from "@/db/schema/competition";
import { groupMembers } from "@/db/schema/competition";
import { seasons } from "@/db/schema/seasons";
import type { ActionResult } from "@/lib/seasons/errors";
import { notifyInApp } from "@/lib/notifications";
import { roundRobinMatches } from "./engine";

interface CalendarConfig {
  groupStageDays: number;
  dailyFixtureReleaseTime: string;
  dailyMatchDeadline: string;
  timezone: string;
  bufferDays: number;
  releaseLeadDays: number;
}

/** Generate round-robin fixtures for all groups of a game. */
export async function generateGroupFixtures(
  seasonId: string,
  gameKey: string,
  groupIds: string[],
  calendar: CalendarConfig,
): Promise<ActionResult<{ fixtureIds: string[]; versionId: string }>> {
  try {
    const db = await getDb();
    const [version] = await db
      .insert(fixtureScheduleVersions)
      .values({ seasonId, status: "draft", notes: `Generated for ${gameKey}` })
      .returning({ id: fixtureScheduleVersions.id });

    const allFixtureIds: string[] = [];

    for (const groupId of groupIds) {
      // Get group members ordered by slot index? We'll order by entryId for deterministic.
      const members = await db
        .select({
          entryId: groupMembers.entryId,
          participantId: groupMembers.participantId,
        })
        .from(groupMembers)
        .where(eq(groupMembers.groupId, groupId))
        .orderBy(groupMembers.entryId);

      const n = members.length;
      if (n < 2) continue;

      const matches = roundRobinMatches(n);
      // Determine start date from season's startsAt + bufferDays
      const [season] = await db
        .select({ startsAt: seasons.startsAt })
        .from(seasons)
        .where(eq(seasons.id, seasonId))
        .limit(1);
      const baseDate = season?.startsAt ? new Date(season.startsAt) : new Date();
      baseDate.setDate(baseDate.getDate() + calendar.bufferDays);

      for (let i = 0; i < matches.length; i++) {
        const m = matches[i];
        const homeMember = members[m.homeIndex];
        const awayMember = members[m.awayIndex];
        if (!homeMember || !awayMember) continue;

        const scheduledDate = new Date(baseDate);
        scheduledDate.setDate(baseDate.getDate() + Math.floor(i / 4)); // ~4 matches per day per group
        const dateStr = scheduledDate.toISOString().split("T")[0];

        const [f] = await db
          .insert(fixtures)
          .values({
            seasonId,
            gameKey,
            stage: "group",
            groupId,
            scheduleVersionId: version.id,
            roundNumber: Math.floor(i / Math.ceil(matches.length / calendar.groupStageDays)) + 1,
            matchNumber: i + 1,
            homeEntryId: homeMember.entryId,
            awayEntryId: awayMember.entryId,
            homeParticipantId: homeMember.participantId,
            awayParticipantId: awayMember.participantId,
            scheduledDate: dateStr,
            status: "scheduled",
          })
          .returning({ id: fixtures.id });
        allFixtureIds.push(f.id);
      }
    }

    return { ok: true, data: { fixtureIds: allFixtureIds, versionId: version.id } };
  } catch (error) {
    console.error("[competition] generateGroupFixtures failed", error);
    return { ok: false, error: "Could not generate fixtures." };
  }
}

/** Release all fixtures scheduled for a given date. */
export async function releaseFixturesForDate(
  seasonId: string,
  releaseDate: string,
  adminId: string,
): Promise<ActionResult<{ releaseId: string; count: number }>> {
  try {
    const db = await getDb();
    // Update fixtures scheduled for this date to released
    const updated = await db
      .update(fixtures)
      .set({ status: "released", releaseAt: new Date() })
      .where(and(eq(fixtures.seasonId, seasonId), eq(fixtures.scheduledDate, releaseDate)))
      .returning({ id: fixtures.id });
    const [release] = await db
      .insert(fixtureReleases)
      .values({ seasonId, releaseDate, releasedBy: adminId, fixtureCount: updated.length })
      .returning({ id: fixtureReleases.id });
    try {
      await notifyInApp("fixtures.released", `${updated.length} fixtures released for ${releaseDate}`, { seasonId, releaseDate, fixtureCount: updated.length });
    } catch {}
    return { ok: true, data: { releaseId: release.id, count: updated.length } };
  } catch (error) {
    console.error("[competition] releaseFixturesForDate failed", error);
    return { ok: false, error: "Could not release fixtures." };
  }
}
