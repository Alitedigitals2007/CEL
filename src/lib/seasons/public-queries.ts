import "server-only";
import { and, count, countDistinct, desc, eq, inArray, sql } from "drizzle-orm";
import { getDb } from "@/db";
import {
  fixtures,
  participantGameEntries,
  registrations,
  seasonGames,
  seasonSettings,
  seasons,
} from "@/db/schema";
import type {
  GameKnockoutConfig,
  GameQualificationConfig,
  SeasonConfig,
  SeasonStatus,
} from "@/db/schema/season-config";
import { normalizeConfig } from "./setup-mapping";

export const FEATURED_STATUSES: SeasonStatus[] = [
  "live",
  "registration_open",
  "registration_closed",
  "preparation",
  "upcoming",
];

export const PUBLIC_STATUSES: SeasonStatus[] = [
  "upcoming",
  "registration_open",
  "registration_closed",
  "preparation",
  "live",
  "completed",
  "archived",
];

const STATUS_PRIORITY: Record<string, number> = {
  live: 0,
  registration_open: 1,
  registration_closed: 2,
  preparation: 3,
  upcoming: 4,
  completed: 5,
  archived: 6,
};

export interface PublicGame {
  gameKey: string;
  name: string;
  enabled: boolean;
  capacity: number;
  minParticipants: number;
  feeKobo: number;
  matchFormat: string;
  scoringFormat: string;
  groupCount: number;
  groupDurationDays: number;
  qualification: GameQualificationConfig;
  knockout: GameKnockoutConfig;
  entries: number;
}

export interface PublicSeason {
  id: string;
  name: string;
  slug: string;
  edition: string | null;
  seasonNumber: number;
  description: string | null;
  logoUrl: string | null;
  bannerUrl: string | null;
  heroImageUrl: string | null;
  accentColor: string;
  status: SeasonStatus;
  isPaused: boolean;
  registrationOpensAt: Date | null;
  registrationClosesAt: Date | null;
  startsAt: Date | null;
  endsAt: Date | null;
  publishedAt: Date | null;
  config: SeasonConfig;
  games: PublicGame[];
  stats: {
    participants: number;
    registrations: number;
    entries: number;
    entriesByGame: Record<string, number>;
    activeGames: number;
    totalFixtures: number;
    approvedFixtures: number;
    pendingResults: number;
    openComplaints: number;
  };
}

interface SeasonRow {
  id: string;
  name: string;
  slug: string;
  edition: string | null;
  seasonNumber: number;
  description: string | null;
  logoUrl: string | null;
  bannerUrl: string | null;
  heroImageUrl: string | null;
  accentColor: string;
  status: SeasonStatus;
  isPaused: boolean;
  registrationOpensAt: Date | null;
  registrationClosesAt: Date | null;
  startsAt: Date | null;
  endsAt: Date | null;
  publishedAt: Date | null;
}

async function hydrateSeason(row: SeasonRow, config: SeasonConfig | null): Promise<PublicSeason> {
  const db = await getDb();
  const seasonId = row.id;
  const normalized = normalizeConfig(config);

  const [gameRows, entryRows, registrationCount, fixtureCounts] = await Promise.all([
    db
      .select()
      .from(seasonGames)
      .where(eq(seasonGames.seasonId, seasonId))
      .orderBy(seasonGames.sortOrder),
    db
      .select({
        gameKey: participantGameEntries.gameKey,
        entries: count(),
        participants: countDistinct(participantGameEntries.participantId),
      })
      .from(participantGameEntries)
      .where(
        and(
          eq(participantGameEntries.seasonId, seasonId),
          eq(participantGameEntries.status, "active"),
        ),
      )
      .groupBy(participantGameEntries.gameKey),
    db
      .select({ value: count() })
      .from(registrations)
      .where(and(eq(registrations.seasonId, seasonId), eq(registrations.status, "active"))),
    db
      .select({
        total: count(),
        approved: sql<number>`count(*) filter (where ${fixtures.status} in ('approved','walkover'))::int`,
        pending: sql<number>`count(*) filter (where ${fixtures.status} in ('result_submitted','disputed','awaiting_result'))::int`,
      })
      .from(fixtures)
      .where(eq(fixtures.seasonId, seasonId)),
  ]);

  const entryByGame = new Map(entryRows.map((e) => [e.gameKey, Number(e.entries)]));
  const games: PublicGame[] = gameRows.map((g) => ({
    gameKey: g.gameKey,
    name: g.name,
    enabled: g.enabled,
    capacity: g.capacity,
    minParticipants: g.minParticipants,
    feeKobo: g.feeKobo,
    matchFormat: g.matchFormat,
    scoringFormat: g.scoringFormat,
    groupCount: g.groupCount,
    groupDurationDays: g.groupDurationDays,
    qualification: g.qualification,
    knockout: g.knockout,
    entries: entryByGame.get(g.gameKey) ?? 0,
  }));

  const entriesByGame: Record<string, number> = {};
  for (const g of games) entriesByGame[g.gameKey] = g.entries;
  const entries = games.reduce((sum, g) => sum + g.entries, 0);
  const activeGames = games.filter((g) => g.enabled).length;

  // Distinct participants across active entries: use the sum of per-game participants
  // only as fallback; the exact distinct count needs its own query.
  const [participantRow] = await db
    .select({ value: countDistinct(participantGameEntries.participantId) })
    .from(participantGameEntries)
    .where(
      and(
        eq(participantGameEntries.seasonId, seasonId),
        eq(participantGameEntries.status, "active"),
      ),
    );

  const fixtureStats = fixtureCounts[0];

  return {
    id: row.id,
    name: row.name,
    slug: row.slug,
    edition: row.edition,
    seasonNumber: row.seasonNumber,
    description: row.description,
    logoUrl: row.logoUrl,
    bannerUrl: row.bannerUrl,
    heroImageUrl: row.heroImageUrl,
    accentColor: row.accentColor,
    status: row.status,
    isPaused: row.isPaused,
    registrationOpensAt: row.registrationOpensAt,
    registrationClosesAt: row.registrationClosesAt,
    startsAt: row.startsAt,
    endsAt: row.endsAt,
    publishedAt: row.publishedAt,
    config: normalized,
    games,
    stats: {
      participants: Number(participantRow?.value ?? 0),
      registrations: Number(registrationCount[0]?.value ?? 0),
      entries,
      entriesByGame,
      activeGames,
      totalFixtures: Number(fixtureStats?.total ?? 0),
      approvedFixtures: Number(fixtureStats?.approved ?? 0),
      pendingResults: Number(fixtureStats?.pending ?? 0),
      openComplaints: 0,
    },
  };
}

async function fetchPublicSeasonRows(where?: ReturnType<typeof inArray>) {
  const db = await getDb();
  const rows = await db
    .select({ season: seasons, config: seasonSettings.settings })
    .from(seasons)
    .leftJoin(seasonSettings, eq(seasonSettings.seasonId, seasons.id))
    .where(where)
    .orderBy(desc(seasons.createdAt));
  return rows;
}

/** The season featured on the public home page. Returns null when unavailable. */
export async function getFeaturedPublicSeason(): Promise<PublicSeason | null> {
  try {
    const rows = await fetchPublicSeasonRows(
      and(inArray(seasons.status, FEATURED_STATUSES))!,
    );
    const visible = rows
      .map((r) => ({ ...r, config: normalizeConfig(r.config) }))
      .filter((r) => r.config.branding.isPublic !== false);
    if (visible.length === 0) return null;
    visible.sort((a, b) => {
      const pa = STATUS_PRIORITY[a.season.status] ?? 99;
      const pb = STATUS_PRIORITY[b.season.status] ?? 99;
      if (pa !== pb) return pa - pb;
      return b.season.createdAt.getTime() - a.season.createdAt.getTime();
    });
    return hydrateSeason(visible[0].season as SeasonRow, visible[0].config);
  } catch (error) {
    console.error("[public-queries] featured season unavailable", error);
    return null;
  }
}

export async function listPublicSeasons(): Promise<PublicSeason[]> {
  try {
    const rows = await fetchPublicSeasonRows(inArray(seasons.status, PUBLIC_STATUSES));
    const visible = rows
      .map((r) => ({ ...r, config: normalizeConfig(r.config) }))
      .filter((r) => r.config.branding.isPublic !== false);
    visible.sort((a, b) => b.season.seasonNumber - a.season.seasonNumber);
    return Promise.all(visible.map((r) => hydrateSeason(r.season as SeasonRow, r.config)));
  } catch (error) {
    console.error("[public-queries] seasons unavailable", error);
    return [];
  }
}

export async function getPublicSeasonBySlug(slug: string): Promise<PublicSeason | null> {
  try {
    const db = await getDb();
    const [row] = await db
      .select({ season: seasons, config: seasonSettings.settings })
      .from(seasons)
      .leftJoin(seasonSettings, eq(seasonSettings.seasonId, seasons.id))
      .where(and(eq(seasons.slug, slug), inArray(seasons.status, PUBLIC_STATUSES)))
      .limit(1);
    if (!row) return null;
    const config = normalizeConfig(row.config);
    if (config.branding.isPublic === false) return null;
    return hydrateSeason(row.season as SeasonRow, config);
  } catch (error) {
    console.error("[public-queries] season unavailable", error);
    return null;
  }
}

export function isRegistrationOpen(season: PublicSeason | null | undefined): boolean {
  if (!season || season.status !== "registration_open") return false;
  if (season.registrationClosesAt && new Date() > season.registrationClosesAt) return false;
  return true;
}

export function seasonTagline(season: PublicSeason): string {
  const parts = [season.name, season.edition].filter(Boolean);
  return parts.join(" · ");
}
