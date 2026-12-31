import Link from "next/link";
import { ArrowUpRight, Users } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Progress } from "@/components/ui/feedback";
import { Reveal, Stagger, StaggerItem } from "@/components/motion/reveal";
import { getGameMeta } from "@/lib/games/meta";
import { formatNaira } from "@/lib/utils";
import type { SeasonView } from "@/lib/seasons/public-view";

const FALLBACK_GAMES = [
  { gameKey: "efootball", name: "eFootball", enabled: true, capacity: 30, feeKobo: 50000, matchFormat: "Single match", scoringFormat: "Bo1", entries: 0 },
  { gameKey: "dls", name: "Dream League Soccer", enabled: true, capacity: 30, feeKobo: 50000, matchFormat: "Single match", scoringFormat: "Bo1", entries: 0 },
  { gameKey: "codm", name: "Call of Duty Mobile", enabled: true, capacity: 30, feeKobo: 50000, matchFormat: "Best of 5 rounds", scoringFormat: "Bo5", entries: 0 },
  { gameKey: "freefire", name: "Free Fire", enabled: true, capacity: 30, feeKobo: 50000, matchFormat: "First to 3 rounds", scoringFormat: "Bo5", entries: 0 },
];

export function GamesShowcase({ season }: { season: SeasonView | null }) {
  const source = season ? season.games.filter((g) => g.enabled) : FALLBACK_GAMES;
  const games = source.length > 0 ? source : FALLBACK_GAMES;

  return (
    <section id="games" className="relative py-16 sm:py-24">
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <Reveal className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
          <div className="max-w-2xl">
            <p className="eyebrow">The games</p>
            <h2 className="heading-display mt-3 text-4xl font-bold text-ink sm:text-5xl">
              Four titles.
              <br />
              <span className="text-outline">One campus.</span>
            </h2>
            <p className="mt-4 text-base leading-relaxed text-muted sm:text-lg">
              Every game runs its own group stage and knockout bracket. You can enter as many
              games as you like — your best two or more decide the Overall Championship.
            </p>
          </div>
          {season && (
            <Link
              href={`/seasons/${season.slug}`}
              className="inline-flex shrink-0 items-center gap-1.5 text-sm font-semibold text-volt transition-colors hover:text-white"
            >
              Full season details <ArrowUpRight className="size-4" aria-hidden="true" />
            </Link>
          )}
        </Reveal>

        <Stagger className="mt-10 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {games.map((game) => {
            const meta = getGameMeta(game.gameKey, game.name);
            const Icon = meta.icon;
            const fill = game.capacity > 0 ? Math.min(100, (game.entries / game.capacity) * 100) : 0;
            return (
              <StaggerItem key={game.gameKey} className="h-full">
                <article
                  className={`group relative flex h-full min-h-[21rem] flex-col overflow-hidden rounded-3xl border border-white/10 bg-gradient-to-br ${meta.artClass} p-5 transition-transform duration-300 hover:-translate-y-1.5`}
                >
                  <div
                    aria-hidden="true"
                    className="bg-dots pointer-events-none absolute inset-0 opacity-30 [mask-image:linear-gradient(to_bottom,black,transparent_70%)]"
                  />
                  <span
                    aria-hidden="true"
                    className="font-display pointer-events-none absolute -right-2 bottom-16 text-[6.5rem] leading-none font-bold tracking-tighter text-white/[0.06] transition-all duration-500 group-hover:scale-105 group-hover:text-white/[0.1]"
                  >
                    {meta.glyph}
                  </span>

                  <div className="relative flex items-start justify-between gap-3">
                    <span
                      className="flex size-11 items-center justify-center rounded-2xl border border-white/15 bg-night-950/40 backdrop-blur"
                      style={{ color: meta.accentHex }}
                    >
                      <Icon className="size-5" aria-hidden="true" />
                    </span>
                    <Badge variant="outline" className="border-white/15 bg-night-950/40 text-white/70">
                      {game.scoringFormat}
                    </Badge>
                  </div>

                  <div className="relative mt-auto pt-10">
                    <h3 className="font-display text-[1.45rem] leading-tight font-bold tracking-tight text-white">
                      {meta.name}
                    </h3>
                    <p className="mt-1 text-sm text-white/65">{game.matchFormat}</p>

                    <dl className="mt-4 grid grid-cols-2 gap-2 text-xs">
                      <div className="rounded-xl border border-white/10 bg-night-950/45 px-3 py-2">
                        <dt className="text-[0.6rem] font-semibold tracking-[0.14em] text-white/45 uppercase">
                          Entry
                        </dt>
                        <dd className="mt-0.5 text-sm font-semibold text-white">
                          {formatNaira(game.feeKobo)}
                        </dd>
                      </div>
                      <div className="rounded-xl border border-white/10 bg-night-950/45 px-3 py-2">
                        <dt className="text-[0.6rem] font-semibold tracking-[0.14em] text-white/45 uppercase">
                          Slots
                        </dt>
                        <dd className="mt-0.5 text-sm font-semibold text-white">{game.capacity}</dd>
                      </div>
                    </dl>

                    <div className="mt-4">
                      <div className="mb-1.5 flex items-center justify-between text-[0.7rem] text-white/60">
                        <span className="inline-flex items-center gap-1.5">
                          <Users className="size-3.5" aria-hidden="true" />
                          {game.entries} registered
                        </span>
                        <span className="tabular-nums">{Math.round(fill)}%</span>
                      </div>
                      <Progress
                        value={fill}
                        label={`${meta.name} slots filled`}
                        className="bg-night-950/50"
                        barClassName="bg-white/80"
                      />
                    </div>
                  </div>
                </article>
              </StaggerItem>
            );
          })}
        </Stagger>
      </div>
    </section>
  );
}
