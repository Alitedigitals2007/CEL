import type { SeasonConfig, SeasonStatus } from "@/db/schema/season-config";
import type { PublicSeason } from "./public-queries";
import { isRegistrationOpen } from "./public-queries";

/** Serializable season view passed from server components to client components. */
export interface SeasonView {
  id: string;
  name: string;
  slug: string;
  edition: string | null;
  seasonNumber: number;
  description: string | null;
  status: SeasonStatus;
  isPaused: boolean;
  registrationOpen: boolean;
  accentColor: string;
  registrationOpensAt: string | null;
  registrationClosesAt: string | null;
  startsAt: string | null;
  endsAt: string | null;
  config: SeasonConfig;
  games: {
    gameKey: string;
    name: string;
    enabled: boolean;
    capacity: number;
    feeKobo: number;
    matchFormat: string;
    scoringFormat: string;
    entries: number;
  }[];
  stats: {
    participants: number;
    registrations: number;
    entries: number;
    activeGames: number;
    totalFixtures: number;
    approvedFixtures: number;
    pendingResults: number;
  };
}

export function toSeasonView(season: PublicSeason): SeasonView {
  return {
    id: season.id,
    name: season.name,
    slug: season.slug,
    edition: season.edition,
    seasonNumber: season.seasonNumber,
    description: season.description,
    status: season.status,
    isPaused: season.isPaused,
    registrationOpen: isRegistrationOpen(season),
    accentColor: season.accentColor,
    registrationOpensAt: season.registrationOpensAt?.toISOString() ?? null,
    registrationClosesAt: season.registrationClosesAt?.toISOString() ?? null,
    startsAt: season.startsAt?.toISOString() ?? null,
    endsAt: season.endsAt?.toISOString() ?? null,
    config: season.config,
    games: season.games.map((g) => ({
      gameKey: g.gameKey,
      name: g.name,
      enabled: g.enabled,
      capacity: g.capacity,
      feeKobo: g.feeKobo,
      matchFormat: g.matchFormat,
      scoringFormat: g.scoringFormat,
      entries: g.entries,
    })),
    stats: {
      participants: season.stats.participants,
      registrations: season.stats.registrations,
      entries: season.stats.entries,
      activeGames: season.stats.activeGames,
      totalFixtures: season.stats.totalFixtures,
      approvedFixtures: season.stats.approvedFixtures,
      pendingResults: season.stats.pendingResults,
    },
  };
}
