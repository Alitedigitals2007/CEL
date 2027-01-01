import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Gamepad2, Users } from "lucide-react";
import { PageHero } from "@/components/public/page-hero";
import { Badge } from "@/components/ui/badge";
import { EmptyState } from "@/components/ui/feedback";
import {
  getFeaturedPublicSeason,
  getPublicSeasonBySlug,
  listPublicSeasons,
} from "@/lib/seasons/public-queries";
import { listPublicRegisteredPlayers } from "@/lib/registration/registration-service";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Registered Players",
  description: "Public-safe list of active game entries for CEL seasons.",
};

export default async function RegisteredPlayersPage({
  searchParams,
}: {
  searchParams: Promise<{ season?: string }>;
}) {
  const { season: seasonSlug } = await searchParams;
  let seasonId: string | undefined;
  let seasonLabel: string | null = null;

  if (seasonSlug) {
    const season = await getPublicSeasonBySlug(seasonSlug);
    if (!season) notFound();
    seasonId = season.id;
    seasonLabel = `${season.name}${season.edition ? ` · ${season.edition}` : ""}`;
  } else {
    const featured = await getFeaturedPublicSeason();
    if (featured) {
      seasonId = featured.id;
      seasonLabel = `${featured.name}${featured.edition ? ` · ${featured.edition}` : ""}`;
    }
  }

  const players = await listPublicRegisteredPlayers(seasonId);
  const seasons = await listPublicSeasons();

  const grouped = new Map<string, PublicGameGroup>();
  interface PublicGameGroup {
    gameKey: string;
    gameName: string;
    usernames: string[];
  }
  for (const player of players) {
    for (const game of player.games) {
      const key = `${player.seasonId}:${game.gameKey}`;
      let group = grouped.get(key);
      if (!group) {
        group = { gameKey: game.gameKey, gameName: game.name, usernames: [] };
        grouped.set(key, group);
      }
      group.usernames.push(game.gamingUsername);
    }
  }

  return (
    <>
      <PageHero
        eyebrow="Competitors"
        title={
          <>
            Registered players.
            <br />
            <span className="text-gradient-volt">Public and safe.</span>
          </>
        }
        description="Active game entries are published without contact details or CEL Player IDs."
      />
      <section className="mx-auto max-w-7xl px-4 py-12 sm:px-6 sm:py-16 lg:px-8">
        <div className="mb-6 flex flex-wrap items-center gap-2">
          <span className="text-[0.66rem] font-semibold tracking-[0.16em] text-faint uppercase">
            Season
          </span>
          {seasons.map((season) => (
            <Link
              key={season.slug}
              href={`/players?season=${season.slug}`}
              className={`rounded-full border px-3 py-1 text-xs font-semibold transition-colors ${
                seasonSlug === season.slug
                  ? "border-volt/40 bg-volt/10 text-volt"
                  : "border-line bg-white/[0.03] text-muted hover:border-white/20 hover:text-ink"
              }`}
            >
              {season.name}
            </Link>
          ))}
          <Link
            href="/players"
            className={`rounded-full border px-3 py-1 text-xs font-semibold transition-colors ${
              !seasonSlug
                ? "border-volt/40 bg-volt/10 text-volt"
                : "border-line bg-white/[0.03] text-muted hover:border-white/20 hover:text-ink"
            }`}
          >
            Featured season
          </Link>
        </div>

        {seasonLabel && (
          <p className="mb-6 text-sm text-muted">
            Showing active entries for <span className="font-medium text-ink">{seasonLabel}</span>.
          </p>
        )}

        {grouped.size === 0 ? (
          <EmptyState
            icon={<Users className="size-5" aria-hidden="true" />}
            title="No active entries yet"
            description="Registered players appear here once their payments are verified and entries are activated."
          />
        ) : (
          <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {[...grouped.values()].map((group) => (
              <div key={`${group.gameKey}`} className="panel rounded-2xl p-5">
                <div className="flex items-center gap-2.5">
                  <span className="flex size-9 items-center justify-center rounded-xl border border-white/10 bg-white/[0.04] text-volt">
                    <Gamepad2 className="size-4" aria-hidden="true" />
                  </span>
                  <h2 className="font-display text-lg font-semibold tracking-tight text-ink">
                    {group.gameName}
                  </h2>
                </div>
                <Badge variant="outline" className="mt-3">
                  {group.usernames.length} active entr{group.usernames.length === 1 ? "y" : "ies"}
                </Badge>
                <ul className="mt-4 space-y-1.5">
                  {group.usernames.map((username) => (
                    <li key={username} className="font-mono text-xs text-muted">
                      {username}
                    </li>
                  ))}
                </ul>
              </div>
            ))}
          </div>
        )}
      </section>
    </>
  );
}
