import type { Metadata } from "next";
import Link from "next/link";
import { Crown, Medal, Trophy } from "lucide-react";
import { PageHero } from "@/components/public/page-hero";
import { Reveal } from "@/components/motion/reveal";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Table, TableWrap, Td, Th } from "@/components/ui/feedback";
import { getFeaturedSeasonView, seasonLabel } from "@/lib/seasons/page-data";
import { listPublicOverallLeaderboard } from "@/lib/seasons/public-competition";
import { DEFAULT_CHAMPIONSHIP_POINTS } from "@/db/schema/season-config";
import { cn, initials } from "@/lib/utils";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Overall Leaderboard",
  description:
    "The CEL Overall Championship standings — average championship points across every game a player enters (minimum two games).",
};

const PODIUM_STYLES = [
  {
    ring: "border-gold/40 bg-gradient-to-b from-gold/15 to-transparent",
    badge: "bg-gold text-night-950",
    icon: Crown,
  },
  {
    ring: "border-line-strong bg-gradient-to-b from-white/[0.06] to-transparent",
    badge: "bg-night-700 text-ink",
    icon: Medal,
  },
  {
    ring: "border-gold/25 bg-gradient-to-b from-gold/8 to-transparent",
    badge: "bg-gold/20 text-gold",
    icon: Medal,
  },
] as const;

export default async function LeaderboardPage() {
  const view = await getFeaturedSeasonView();
  const label = seasonLabel(view);
  const scale = view?.config.championship.pointsScale ?? DEFAULT_CHAMPIONSHIP_POINTS;
  const minGames = view?.config.championship.minGamesForOverall ?? 2;
  const leaderboard = view ? await listPublicOverallLeaderboard(view.id) : [];
  const podium = leaderboard.slice(0, 3);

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
            <div
              aria-hidden="true"
              className="pointer-events-none absolute -top-24 -right-16 size-72 rounded-full bg-gold/15 blur-[90px]"
            />
            <div className="relative flex flex-wrap items-end justify-between gap-4">
              <div>
                <Badge variant="gold" size="lg">
                  <Trophy className="size-3" aria-hidden="true" /> Overall Leaderboard
                </Badge>
                <h2 className="heading-display mt-4 text-3xl font-bold text-ink sm:text-4xl">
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

            {leaderboard.length === 0 ? (
              <div className="relative mt-8 rounded-2xl border border-dashed border-line-strong bg-white/[0.02] px-4 py-12 text-center">
                <p className="font-display text-lg font-semibold text-ink">
                  No championship points yet
                </p>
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
                      <span className="font-display text-sm font-bold text-ink tabular-nums">
                        {band.points}
                      </span>
                    </span>
                  ))}
                </div>
              </div>
            ) : (
              <>
                <div className="relative mt-8 grid gap-3 sm:grid-cols-3">
                  {podium.map((row, index) => {
                    const style = PODIUM_STYLES[index] ?? PODIUM_STYLES[1];
                    const Icon = style.icon;
                    return (
                      <div
                        key={row.participantId}
                        className={cn(
                          "relative overflow-hidden rounded-2xl border p-4 sm:p-5",
                          style.ring,
                          index === 0 && "sm:-translate-y-1",
                        )}
                      >
                        <div className="flex items-start justify-between gap-3">
                          <span
                            className={cn(
                              "inline-flex size-9 items-center justify-center rounded-xl font-display text-sm font-bold tabular-nums",
                              style.badge,
                            )}
                          >
                            #{row.rank}
                          </span>
                          <Icon
                            className={cn(
                              "size-5",
                              index === 0 ? "text-gold" : index === 1 ? "text-muted" : "text-gold/80",
                            )}
                            aria-hidden="true"
                          />
                        </div>
                        <div className="mt-4 flex items-center gap-3">
                          <span className="flex size-10 shrink-0 items-center justify-center rounded-full border border-line bg-white/[0.05] text-xs font-bold text-ink">
                            {initials(row.fullName)}
                          </span>
                          <div className="min-w-0">
                            <p className="truncate font-display text-base font-semibold text-ink">
                              {row.fullName}
                            </p>
                            <p className="text-xs text-faint">
                              {row.gamesEntered} game{row.gamesEntered === 1 ? "" : "s"} ·{" "}
                              {row.totalPoints} pts
                            </p>
                          </div>
                        </div>
                        <div className="mt-4 flex items-end justify-between gap-3">
                          <div>
                            <p className="text-[0.62rem] font-semibold tracking-[0.14em] text-faint uppercase">
                              Average
                            </p>
                            <p className="font-display text-3xl font-bold text-ink tabular-nums">
                              {row.overallScore}
                            </p>
                          </div>
                          <Badge variant={row.eligible ? "success" : "outline"} size="sm">
                            {row.eligible ? "Eligible" : "Ineligible"}
                          </Badge>
                        </div>
                      </div>
                    );
                  })}
                </div>

                <TableWrap className="relative mt-6">
                  <Table>
                    <thead>
                      <tr>
                        <Th className="w-20">Rank</Th>
                        <Th>Player</Th>
                        <Th className="hidden text-center sm:table-cell">Games</Th>
                        <Th className="hidden text-center sm:table-cell">Total pts</Th>
                        <Th className="text-center">Average</Th>
                        <Th className="text-right">Status</Th>
                      </tr>
                    </thead>
                    <tbody>
                      {leaderboard.map((row) => (
                        <tr
                          key={row.participantId}
                          className="transition-colors hover:bg-white/[0.03]"
                        >
                          <Td>
                            <span
                              className={cn(
                                "inline-flex min-w-10 items-center justify-center rounded-lg px-2 py-1 font-display text-sm font-bold tabular-nums",
                                row.rank === 1
                                  ? "bg-gold/15 text-gold"
                                  : row.rank <= 3
                                    ? "bg-white/[0.06] text-ink"
                                    : "text-muted",
                              )}
                            >
                              #{row.rank}
                            </span>
                          </Td>
                          <Td>
                            <div className="flex items-center gap-3">
                              <span className="hidden size-8 shrink-0 items-center justify-center rounded-full border border-line bg-white/[0.04] text-[0.65rem] font-bold text-muted sm:flex">
                                {initials(row.fullName)}
                              </span>
                              <span className="truncate font-medium text-ink">{row.fullName}</span>
                            </div>
                          </Td>
                          <Td className="hidden text-center text-muted tabular-nums sm:table-cell">
                            {row.gamesEntered}
                          </Td>
                          <Td className="hidden text-center text-muted tabular-nums sm:table-cell">
                            {row.totalPoints}
                          </Td>
                          <Td className="text-center">
                            <span className="font-display text-base font-bold text-ink tabular-nums">
                              {row.overallScore}
                            </span>
                          </Td>
                          <Td className="text-right">
                            <Badge variant={row.eligible ? "success" : "outline"} size="sm">
                              {row.eligible ? "Eligible" : "Ineligible"}
                            </Badge>
                          </Td>
                        </tr>
                      ))}
                    </tbody>
                  </Table>
                </TableWrap>
              </>
            )}
          </div>
        </Reveal>
      </section>
    </>
  );
}
