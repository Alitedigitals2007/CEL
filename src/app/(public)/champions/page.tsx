import type { Metadata } from "next";
import { Crown, Medal } from "lucide-react";
import { PageHero } from "@/components/public/page-hero";
import { FeaturePreview } from "@/components/public/feature-preview";
import { Reveal } from "@/components/motion/reveal";
import { Badge } from "@/components/ui/badge";
import { getGameMeta } from "@/lib/games/meta";
import { getFeaturedSeasonView, seasonLabel } from "@/lib/seasons/page-data";
import {
  listPublicChampions,
  listPublicChampionshipScores,
  listPublicOverallLeaderboard,
} from "@/lib/seasons/public-competition";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Champions",
  description: "CEL game champions, finalists and the Overall Champion — the permanent record of every season.",
};

const PLACE_LABELS: Record<number, string> = {
  1: "Champion",
  2: "Runner-up",
  3: "Third place",
  4: "Fourth place",
};

export default async function ChampionsPage() {
  const view = await getFeaturedSeasonView();
  const label = seasonLabel(view);
  const [champions, scores, leaderboard] = view
    ? await Promise.all([
        listPublicChampions(view.id),
        listPublicChampionshipScores(view.id),
        listPublicOverallLeaderboard(view.id),
      ])
    : [[], [], []];

  const byGame = new Map<string, typeof scores>();
  for (const row of scores) {
    const list = byGame.get(row.gameKey) ?? [];
    list.push(row);
    byGame.set(row.gameKey, list);
  }
  const podium = leaderboard.filter((row) => row.eligible).slice(0, 3);
  const championNames = new Map(champions.map((c) => [c.gameKey, c.fullName]));

  return (
    <>
      <PageHero
        eyebrow="Hall of champions"
        title={
          <>
            Champions are recorded.
            <br />
            <span className="text-gradient-volt">Legends stay.</span>
          </>
        }
        description="Each season crowns a champion in every game, plus the Overall Champion with the highest average championship score across at least two games."
      />

      {champions.length === 0 && scores.length === 0 ? (
        <FeaturePreview
          icon={Crown}
          badge="No champions crowned yet"
          title="The first names land here after the finals"
          description="Champions are only recorded once the Results Manager confirms the final result and the season is completed. Archived seasons keep their champions forever."
          bullets={[
            "Game champions, runners-up and third place for every title",
            "Overall Champion and overall podium based on the championship formula",
            "Complete championship point breakdown per player per game",
            "Season archive links to full brackets and official results",
          ]}
          seasonName={label}
          primaryHref={view ? `/seasons/${view.slug}` : "/seasons"}
          primaryLabel={view ? "Open the season hub" : "Browse seasons"}
        />
      ) : (
        <section className="mx-auto max-w-7xl space-y-10 px-4 py-12 sm:px-6 sm:py-16 lg:px-8">
          {podium.length > 0 && (
            <Reveal>
              <div className="panel-strong relative overflow-hidden rounded-[2rem] p-6 sm:p-8">
                <div aria-hidden="true" className="pointer-events-none absolute -top-24 -right-16 size-72 rounded-full bg-gold/15 blur-[90px]" />
                <Badge variant="gold" size="lg">
                  <Crown className="size-3" aria-hidden="true" /> Overall Championship
                </Badge>
                <h2 className="heading-display relative mt-4 text-2xl font-bold text-ink sm:text-3xl">
                  Overall podium
                </h2>
                <div className="relative mt-6 grid gap-3 sm:grid-cols-3">
                  {podium.map((row) => (
                    <div
                      key={row.participantId}
                      className="rounded-2xl border border-line bg-night-950/40 p-4"
                    >
                      <p className="flex items-center gap-2 text-[0.64rem] font-semibold tracking-[0.14em] text-faint uppercase">
                        <Medal className="size-3.5 text-gold" aria-hidden="true" /> Rank {row.rank}
                      </p>
                      <p className="font-display mt-2 text-lg font-semibold text-ink">{row.fullName}</p>
                      <p className="mt-1 text-sm text-muted tabular-nums">
                        Avg {row.overallScore} · {row.totalPoints} pts · {row.gamesEntered} games
                      </p>
                    </div>
                  ))}
                </div>
              </div>
            </Reveal>
          )}

          <div className="space-y-6">
            {[...byGame.entries()].map(([gameKey, rows]) => {
              const meta = getGameMeta(gameKey);
              const Icon = meta.icon;
              return (
                <Reveal key={gameKey}>
                  <div className="panel rounded-3xl p-5 sm:p-6">
                    <div className="flex flex-wrap items-center justify-between gap-3">
                      <div className="flex items-center gap-3">
                        <span
                          className="flex size-10 items-center justify-center rounded-xl border border-white/10 bg-white/[0.04]"
                          style={{ color: meta.accentHex }}
                        >
                          <Icon className="size-4.5" aria-hidden="true" />
                        </span>
                        <div>
                          <h3 className="font-display text-xl font-semibold text-ink">{meta.name}</h3>
                          {championNames.get(gameKey) && (
                            <p className="text-sm text-gold">Champion: {championNames.get(gameKey)}</p>
                          )}
                        </div>
                      </div>
                    </div>
                    <div className="mt-4 overflow-hidden rounded-2xl border border-line">
                      <div className="grid grid-cols-[4rem_1fr_4rem] items-center gap-2 border-b border-line bg-white/[0.03] px-4 py-2.5 text-[0.62rem] font-semibold tracking-[0.14em] text-faint uppercase">
                        <span>Place</span>
                        <span>Player</span>
                        <span className="text-right">Points</span>
                      </div>
                      {rows.map((row) => (
                        <div
                          key={`${row.gameKey}-${row.participantId}`}
                          className="grid grid-cols-[4rem_1fr_4rem] items-center gap-2 border-b border-line/60 px-4 py-2.5 text-sm last:border-0"
                        >
                          <span className="text-muted">
                            {PLACE_LABELS[row.position] ?? `#${row.position}`}
                          </span>
                          <span className="font-medium text-ink">{row.fullName}</span>
                          <span className="text-right font-display font-semibold text-ink tabular-nums">
                            {row.points}
                          </span>
                        </div>
                      ))}
                    </div>
                  </div>
                </Reveal>
              );
            })}
          </div>
        </section>
      )}
    </>
  );
}
