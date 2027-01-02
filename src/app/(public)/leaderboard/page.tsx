import type { Metadata } from "next";
import Link from "next/link";
import { Trophy } from "lucide-react";
import { PageHero } from "@/components/public/page-hero";
import { Reveal } from "@/components/motion/reveal";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { getFeaturedSeasonView, seasonLabel } from "@/lib/seasons/page-data";
import { listPublicOverallLeaderboard } from "@/lib/seasons/public-competition";
import { DEFAULT_CHAMPIONSHIP_POINTS } from "@/db/schema/season-config";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Overall Leaderboard",
  description:
    "The CEL Overall Championship standings — average championship points across every game a player enters (minimum two games).",
};

export default async function LeaderboardPage() {
  const view = await getFeaturedSeasonView();
  const label = seasonLabel(view);
  const scale = view?.config.championship.pointsScale ?? DEFAULT_CHAMPIONSHIP_POINTS;
  const minGames = view?.config.championship.minGamesForOverall ?? 2;
  const leaderboard = view ? await listPublicOverallLeaderboard(view.id) : [];

  return (
    <>
      <PageHero
        eyebrow="Overall Championship"
        title={
          <>
            Enter {minGames}+ games.
            <br />
            <span className="text-gradient-volt">Highest average wears the crown.</span>
          </>
        }
        description="Overall Score = sum of game championship points ÷ number of games entered. Only players who compete in at least two games are eligible for the Overall Championship."
      />

      <section className="mx-auto max-w-7xl px-4 py-12 sm:px-6 sm:py-16 lg:px-8">
        <Reveal>
          <div className="panel-strong relative overflow-hidden rounded-[2rem] p-6 sm:p-10">
            <div aria-hidden="true" className="pointer-events-none absolute -top-24 -right-16 size-72 rounded-full bg-gold/15 blur-[90px]" />
            <div className="relative flex flex-wrap items-center justify-between gap-4">
              <div>
                <Badge variant="gold" size="lg">
                  <Trophy className="size-3" aria-hidden="true" /> Overall Leaderboard
                </Badge>
                <h2 className="heading-display mt-4 text-3xl font-bold text-ink">
                  {label ?? "Overall standings"}
                </h2>
                <p className="mt-2 max-w-xl text-sm leading-relaxed text-muted">
                  Standings unlock as soon as the first knockout placements are finalised. Pending or
                  disputed results never count toward championship points.
                </p>
              </div>
              <Button asChild variant="secondary">
                <Link href={view ? `/seasons/${view.slug}` : "/seasons"}>Season hub</Link>
              </Button>
            </div>

            <div className="relative mt-8 overflow-hidden rounded-2xl border border-line">
              <div className="grid grid-cols-[3rem_1fr_repeat(3,minmax(0,1fr))_5rem] items-center gap-2 border-b border-line bg-white/[0.03] px-4 py-3 text-[0.64rem] font-semibold tracking-[0.14em] text-faint uppercase sm:grid-cols-[4rem_1.4fr_repeat(3,minmax(0,1fr))_6rem]">
                <span>Rank</span>
                <span>Player</span>
                <span className="hidden text-center sm:block">Games</span>
                <span className="text-center">Points</span>
                <span className="text-center">Avg</span>
                <span className="text-right">Eligible</span>
              </div>
              {leaderboard.length === 0 ? (
                <div className="px-4 py-12 text-center">
                  <p className="font-display text-lg font-semibold text-ink">No championship points yet</p>
                  <p className="mx-auto mt-2 max-w-md text-sm leading-relaxed text-muted">
                    The leaderboard populates after the knockout stage of each game. In the meantime,
                    review how points are awarded.
                  </p>
                  <div className="mt-6 flex flex-wrap justify-center gap-2">
                    {scale.slice(0, 9).map((band, index) => (
                      <span
                        key={index}
                        className="inline-flex items-baseline gap-1.5 rounded-xl border border-line bg-night-950/60 px-3 py-1.5 text-xs text-muted"
                      >
                        <span className="text-faint">{band.position}</span>
                        <span className="font-display text-sm font-bold text-ink tabular-nums">{band.points}</span>
                      </span>
                    ))}
                  </div>
                </div>
              ) : (
                leaderboard.map((row) => (
                  <div
                    key={row.participantId}
                    className="grid grid-cols-[3rem_1fr_repeat(3,minmax(0,1fr))_5rem] items-center gap-2 border-b border-line/60 px-4 py-3 text-sm last:border-0 sm:grid-cols-[4rem_1.4fr_repeat(3,minmax(0,1fr))_6rem]"
                  >
                    <span className="font-display font-bold text-ink tabular-nums">#{row.rank}</span>
                    <span className="truncate font-medium text-ink">{row.fullName}</span>
                    <span className="hidden text-center text-muted tabular-nums sm:block">
                      {row.gamesEntered}
                    </span>
                    <span className="text-center text-muted tabular-nums">{row.totalPoints}</span>
                    <span className="text-center font-display font-semibold text-ink tabular-nums">
                      {row.overallScore}
                    </span>
                    <span className="text-right">
                      <Badge variant={row.eligible ? "success" : "outline"} size="sm">
                        {row.eligible ? "Eligible" : "Ineligible"}
                      </Badge>
                    </span>
                  </div>
                ))
              )}
            </div>
          </div>
        </Reveal>
      </section>
    </>
  );
}
