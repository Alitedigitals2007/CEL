"use server";

import { and, eq, inArray, lte, max, sql } from "drizzle-orm";
import { getDb } from "@/db";
import {
  fixtureReleases,
  fixtures,
  fixtureScheduleVersions,
  groupMembers,
  groups,
} from "@/db/schema/competition";
import { seasonSettings, seasons } from "@/db/schema/seasons";
import type { ActionResult } from "@/lib/seasons/errors";
import { normalizeConfig } from "@/lib/seasons/setup-mapping";
import { notifyInApp } from "@/lib/notifications";
import {
  addDaysToDateString,
  DEFAULT_TIMEZONE,
  utcToDateString,
  zonedDateTimeToUtc,
} from "@/lib/datetime";
import { roundRobinMatches } from "./engine";

export interface CalendarConfig {
  groupStageDays: number;
  fixtureDistributionDays?: number;
  dailyFixtureReleaseTime: string;
  dailyMatchDeadline: string;
  timezone: string;
  bufferDays: number;
  releaseLeadDays: number;
}

async function loadCalendar(seasonId: string): Promise<CalendarConfig> {
  const db = await getDb();
  const [row] = await db
    .select({ settings: seasonSettings.settings })
    .from(seasonSettings)
    .where(eq(seasonSettings.seasonId, seasonId))
    .limit(1);
  const config = normalizeConfig(row?.settings);
  return {
    groupStageDays: config.calendar.groupStageDays,
    fixtureDistributionDays: config.groups.fixtureDistributionDays,
    dailyFixtureReleaseTime: config.calendar.dailyFixtureReleaseTime,
    dailyMatchDeadline: config.calendar.dailyMatchDeadline,
    timezone: config.calendar.timezone || DEFAULT_TIMEZONE,
    bufferDays: config.calendar.bufferDays,
    releaseLeadDays: config.groups.releaseLeadDays,
  };
}

/** Generate round-robin fixtures for all groups of a game. */
export async function generateGroupFixtures(
  seasonId: string,
  gameKey: string,
  groupIds: string[],
  calendar?: CalendarConfig,
): Promise<ActionResult<{ fixtureIds: string[]; versionId: string }>> {
  try {
    const db = await getDb();
    const cal = calendar ?? (await loadCalendar(seasonId));

    let targetGroupIds = groupIds;
    if (targetGroupIds.length === 0) {
      const rows = await db
        .select({ id: groups.id })
        .from(groups)
        .where(and(eq(groups.seasonId, seasonId), eq(groups.gameKey, gameKey)))
        .orderBy(groups.slotIndex);
      targetGroupIds = rows.map((r) => r.id);
    }
    if (targetGroupIds.length === 0) {
      return { ok: false, error: "Create and populate groups for this game before generating fixtures." };
    }

    const [latest] = await db
      .select({ version: max(fixtureScheduleVersions.version) })
      .from(fixtureScheduleVersions)
      .where(eq(fixtureScheduleVersions.seasonId, seasonId));
    const nextVersion = (latest?.version ?? 0) + 1;

    const [season] = await db
      .select({ startsAt: seasons.startsAt })
      .from(seasons)
      .where(eq(seasons.id, seasonId))
      .limit(1);
    if (!season) return { ok: false, error: "Season not found." };

    const [version] = await db
      .insert(fixtureScheduleVersions)
      .values({
        seasonId,
        version: nextVersion,
        status: "published",
        notes: `Generated for ${gameKey}`,
        publishedAt: new Date(),
      })
      .returning({ id: fixtureScheduleVersions.id });

    // Archive earlier schedule rows' pending fixtures to avoid duplicate live fixtures.
    await db
      .update(fixtures)
      .set({ status: "cancelled" })
      .where(
        and(
          eq(fixtures.seasonId, seasonId),
          eq(fixtures.gameKey, gameKey),
          eq(fixtures.stage, "group"),
          eq(fixtures.status, "scheduled"),
        ),
      );

    const tz = cal.timezone || DEFAULT_TIMEZONE;
    const startBase = utcToDateString(season.startsAt ?? new Date(), tz);
    const firstDate = addDaysToDateString(startBase, cal.bufferDays);
    const windowDays = Math.max(
      1,
      cal.groupStageDays,
    );
    const distributionDays = Math.max(
      1,
      Math.min(windowDays, cal.fixtureDistributionDays ?? windowDays),
    );

    const allFixtureIds: string[] = [];
    let matchNumber = 0;

    for (const groupId of targetGroupIds) {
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
      const matchesPerRound = Math.max(1, Math.floor(n / 2));

      for (let i = 0; i < matches.length; i++) {
        const m = matches[i];
        const homeMember = members[m.homeIndex];
        const awayMember = members[m.awayIndex];
        if (!homeMember || !awayMember) continue;

        matchNumber += 1;
        const dayOffset =
          matches.length <= distributionDays
            ? Math.min(distributionDays - 1, i)
            : Math.floor((i * distributionDays) / matches.length);
        const dateStr = addDaysToDateString(firstDate, dayOffset);
        const deadlineAt = zonedDateTimeToUtc(`${dateStr}T${cal.dailyMatchDeadline}`, tz);

        const [f] = await db
          .insert(fixtures)
          .values({
            seasonId,
            gameKey,
            stage: "group",
            groupId,
            scheduleVersionId: version.id,
            roundNumber: Math.floor(i / matchesPerRound) + 1,
            matchNumber,
            homeEntryId: homeMember.entryId,
            awayEntryId: awayMember.entryId,
            homeParticipantId: homeMember.participantId,
            awayParticipantId: awayMember.participantId,
            scheduledDate: dateStr,
            deadlineAt,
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

/** Generate group fixtures using the season's saved calendar configuration. */
export async function generateFixturesForGame(
  seasonId: string,
  gameKey: string,
): Promise<ActionResult<{ fixtureIds: string[]; versionId: string }>> {
  const calendar = await loadCalendar(seasonId);
  return generateGroupFixtures(seasonId, gameKey, [], calendar);
}

async function releaseFixtures(
  seasonId: string,
  releaseDate: string,
  maxDate: string,
  adminId: string | null,
): Promise<ActionResult<{ releaseId: string; count: number; releasedDates: string[] }>> {
  try {
    const db = await getDb();
    const updated = await db
      .update(fixtures)
      .set({ status: "released", releaseAt: new Date() })
      .where(
        and(
          eq(fixtures.seasonId, seasonId),
          eq(fixtures.scheduledDate, releaseDate),
          eq(fixtures.status, "scheduled"),
          lte(fixtures.scheduledDate, maxDate),
        ),
      )
      .returning({ id: fixtures.id, scheduledDate: fixtures.scheduledDate });
    const [release] = await db
      .insert(fixtureReleases)
      .values({ seasonId, releaseDate, releasedBy: adminId, fixtureCount: updated.length })
      .onConflictDoUpdate({
        target: [fixtureReleases.seasonId, fixtureReleases.releaseDate],
        set: {
          fixtureCount: sql`${fixtureReleases.fixtureCount} + ${updated.length}`,
          releasedAt: new Date(),
          releasedBy: adminId,
        },
      })
      .returning({ id: fixtureReleases.id });
    if (updated.length > 0) {
      try {
        await notifyInApp(
          "fixtures.released",
          `${updated.length} fixtures released for ${releaseDate}`,
          { seasonId, releaseDate, fixtureCount: updated.length },
        );
      } catch {}
    }
    return {
      ok: true,
      data: { releaseId: release.id, count: updated.length, releasedDates: [...new Set(updated.map((u) => u.scheduledDate))] },
    };
  } catch (error) {
    console.error("[competition] releaseFixtures failed", error);
    return { ok: false, error: "Could not release fixtures." };
  }
}

/** Release all scheduled fixtures scheduled for a given date. */
export async function releaseFixturesForDate(
  seasonId: string,
  releaseDate: string,
  adminId: string,
): Promise<ActionResult<{ releaseId: string; count: number }>> {
  const result = await releaseFixtures(seasonId, releaseDate, releaseDate, adminId);
  if (!result.ok) return result;
  return { ok: true, data: { releaseId: result.data.releaseId, count: result.data.count } };
}

/**
 * Release fixtures whose calendar date falls on or before today + releaseLeadDays
 * once the season's daily release time has passed. Called by the maintenance cron.
 */
export async function releaseDueFixtures(
  now: Date = new Date(),
): Promise<ActionResult<{ released: number; seasons: number }>> {
  try {
    const db = await getDb();
    const seasonRows = await db
      .selectDistinct({ seasonId: fixtures.seasonId })
      .from(fixtures)
      .where(eq(fixtures.status, "scheduled"));

    let released = 0;
    let seasonsTouched = 0;
    for (const { seasonId } of seasonRows) {
      const cal = await loadCalendar(seasonId);
      const tz = cal.timezone || DEFAULT_TIMEZONE;
      const today = utcToDateString(now, tz);
      const releaseMoment = zonedDateTimeToUtc(`${today}T${cal.dailyFixtureReleaseTime}`, tz);
      if (now.getTime() < releaseMoment.getTime()) continue;
      const targetDate = addDaysToDateString(today, Math.max(0, cal.releaseLeadDays));
      const result = await releaseFixtures(seasonId, targetDate, targetDate, null);
      if (!result.ok) continue;
      if (result.data.count > 0) {
        released += result.data.count;
        seasonsTouched += 1;
      }
    }
    return { ok: true, data: { released, seasons: seasonsTouched } };
  } catch (error) {
    console.error("[competition] releaseDueFixtures failed", error);
    return { ok: false, error: "Could not release due fixtures." };
  }
}

/** Release all scheduled fixtures for a season/game immediately, ignoring calendar dates and release time. */
export async function releaseAllPendingFixtures(
  seasonId: string,
  gameKey: string,
  adminId: string | null,
): Promise<ActionResult<{ count: number }>> {
  try {
    const db = await getDb();
    const updated = await db
      .update(fixtures)
      .set({ status: "released", releaseAt: new Date() })
      .where(
        and(
          eq(fixtures.seasonId, seasonId),
          eq(fixtures.gameKey, gameKey),
          eq(fixtures.status, "scheduled"),
        ),
      )
      .returning({ id: fixtures.id });
    if (updated.length > 0) {
      try {
        await notifyInApp(
          "fixtures.released",
          `${updated.length} fixtures released for ${gameKey}`,
          { seasonId, gameKey, fixtureCount: updated.length },
        );
      } catch {}
    }
    return { ok: true, data: { count: updated.length } };
  } catch (error) {
    console.error("[competition] releaseAllPendingFixtures failed", error);
    return { ok: false, error: "Could not release fixtures." };
  }
}

/** Cancel all not-yet-played fixtures for a game (used when regenerating groups). */
export async function cancelPendingFixtures(
  seasonId: string,
  gameKey: string,
): Promise<ActionResult<{ cancelled: number }>> {
  try {
    const db = await getDb();
    const rows = await db
      .update(fixtures)
      .set({ status: "cancelled" })
      .where(
        and(
          eq(fixtures.seasonId, seasonId),
          eq(fixtures.gameKey, gameKey),
          eq(fixtures.stage, "group"),
          inArray(fixtures.status, ["scheduled", "released", "awaiting_result"]),
        ),
      )
      .returning({ id: fixtures.id });
    return { ok: true, data: { cancelled: rows.length } };
  } catch (error) {
    console.error("[competition] cancelPendingFixtures failed", error);
    return { ok: false, error: "Could not cancel pending fixtures." };
  }
}
