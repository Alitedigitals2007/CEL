import Link from "next/link";
import {
  ArrowRight,
  ArrowUpRight,
  CalendarDays,
  CircleDot,
  Users,
  Wallet,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Progress } from "@/components/ui/feedback";
import { Reveal } from "@/components/motion/reveal";
import { formatDate } from "@/lib/datetime";
import { formatNaira } from "@/lib/utils";
import type { SeasonView } from "@/lib/seasons/public-view";
import type { SeasonStatus } from "@/db/schema/season-config";

const STATUS_COPY: Record<SeasonStatus, { label: string; variant: "live" | "volt" | "warning" | "brand" | "default" | "success" }> = {
  draft: { label: "Draft", variant: "default" },
  setup: { label: "In setup", variant: "default" },
  ready: { label: "Ready", variant: "brand" },
  upcoming: { label: "Upcoming", variant: "warning" },
  registration_open: { label: "Registration open", variant: "volt" },
  registration_closed: { label: "Registration closed", variant: "default" },
  preparation: { label: "Preparation", variant: "brand" },
  live: { label: "Live now", variant: "live" },
  completed: { label: "Season complete", variant: "success" },
  archived: { label: "Archived", variant: "default" },
};

const TICKER = [
  "eFootball",
  "Dream League Soccer",
  "Call of Duty Mobile",
  "Free Fire",
  "4 groups per game",
  "Single round-robin",
  "Random knockout draw",
  "Overall Champion",
];

export function GameTicker() {
  const items = [...TICKER, ...TICKER];
  return (
    <div className="relative border-y border-line bg-night-900/60 py-4">
      <div className="mask-fade-x flex overflow-hidden" aria-hidden="true">
        <div className="animate-marquee flex w-max shrink-0 items-center gap-8 pr-8">
          {items.map((item, index) => (
            <span
              key={`${item}-${index}`}
              className="flex items-center gap-8 text-sm font-semibold tracking-[0.14em] whitespace-nowrap text-muted uppercase"
            >
              {item}
              <CircleDot className="size-3.5 text-volt" />
            </span>
          ))}
        </div>
      </div>
    </div>
  );
}

export function SeasonSpotlight({ season }: { season: SeasonView | null }) {
  if (!season) {
    return (
      <section className="relative py-16 sm:py-24">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <Reveal>
            <div className="panel-strong relative overflow-hidden rounded-[2rem] px-6 py-14 text-center sm:px-12">
              <div aria-hidden="true" className="pointer-events-none absolute inset-0">
                <div className="absolute -top-24 left-1/2 size-80 -translate-x-1/2 rounded-full bg-brand/20 blur-[100px]" />
              </div>
              <Badge variant="warning" size="lg">
                Season in preparation
              </Badge>
              <h2 className="heading-display relative mx-auto mt-5 max-w-2xl text-4xl font-bold text-ink sm:text-5xl">
                The next season is being configured.
              </h2>
              <p className="relative mx-auto mt-4 max-w-xl text-base leading-relaxed text-muted">
                Registration dates, game slots and the competition calendar will be published here
                the moment the season is ready. Check the rules in the meantime.
              </p>
              <div className="relative mt-7 flex flex-wrap justify-center gap-3">
                <Button asChild size="lg" variant="primary">
                  <Link href="/rules">Read the rules</Link>
                </Button>
                <Button asChild size="lg" variant="secondary">
                  <Link href="/seasons">Browse seasons</Link>
                </Button>
              </div>
            </div>
          </Reveal>
        </div>
      </section>
    );
  }

  const chip = STATUS_COPY[season.status];
  const games = season.games.filter((g) => g.enabled);
  const title = `${season.name}${season.edition ? ` · ${season.edition}` : ""}`;

  return (
    <section className="relative py-16 sm:py-24">
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <Reveal>
          <div className="panel-strong relative overflow-hidden rounded-[2rem]">
            <div aria-hidden="true" className="pointer-events-none absolute inset-0">
              <div className="absolute -top-32 -left-20 size-96 rounded-full bg-brand/25 blur-[110px]" />
              <div className="absolute -right-20 -bottom-32 size-96 rounded-full bg-volt/[0.08] blur-[110px]" />
              <div className="bg-grid absolute inset-0 opacity-50 [mask-image:linear-gradient(110deg,black,transparent_65%)]" />
            </div>

            <div className="relative grid gap-8 p-6 sm:p-10 lg:grid-cols-[1.15fr_0.85fr] lg:items-center">
              <div>
                <div className="flex flex-wrap items-center gap-2.5">
                  <Badge variant={chip.variant} size="lg" dot={chip.variant === "live" || chip.variant === "volt"}>
                    {chip.label}
                  </Badge>
                  <span className="text-xs font-semibold tracking-[0.18em] text-muted uppercase">
                    Featured season
                  </span>
                </div>

                <h2 className="heading-display mt-4 text-4xl font-bold text-ink sm:text-5xl">
                  {title}
                </h2>
                <p className="mt-4 max-w-xl text-base leading-relaxed text-muted">
                  {season.description ||
                    "A multi-game campus esports season with four groups per game, a single round-robin group stage and a knockout bracket."}
                </p>

                <dl className="mt-7 grid grid-cols-2 gap-4 sm:grid-cols-4">
                  <div>
                    <dt className="flex items-center gap-1.5 text-[0.64rem] font-semibold tracking-[0.16em] text-faint uppercase">
                      <CalendarDays className="size-3.5" aria-hidden="true" /> Starts
                    </dt>
                    <dd className="font-display mt-1 text-base font-semibold text-ink">
                      {formatDate(season.startsAt)}
                    </dd>
                  </div>
                  <div>
                    <dt className="flex items-center gap-1.5 text-[0.64rem] font-semibold tracking-[0.16em] text-faint uppercase">
                      <CalendarDays className="size-3.5" aria-hidden="true" /> Ends
                    </dt>
                    <dd className="font-display mt-1 text-base font-semibold text-ink">
                      {formatDate(season.endsAt)}
                    </dd>
                  </div>
                  <div>
                    <dt className="flex items-center gap-1.5 text-[0.64rem] font-semibold tracking-[0.16em] text-faint uppercase">
                      <Users className="size-3.5" aria-hidden="true" /> Players
                    </dt>
                    <dd className="font-display mt-1 text-base font-semibold text-ink">
                      {season.stats.participants}
                    </dd>
                  </div>
                  <div>
                    <dt className="flex items-center gap-1.5 text-[0.64rem] font-semibold tracking-[0.16em] text-faint uppercase">
                      <Wallet className="size-3.5" aria-hidden="true" /> Entry
                    </dt>
                    <dd className="font-display mt-1 text-base font-semibold text-ink">
                      {games.length > 0
                        ? `${formatNaira(Math.min(...games.map((g) => g.feeKobo)))}`
                        : "TBA"}
                    </dd>
                  </div>
                </dl>

                <div className="mt-8 flex flex-wrap gap-3">
                  <Button asChild size="lg" variant="brand" className="shine-hover">
                    <Link href={`/seasons/${season.slug}`}>
                      Open season hub <ArrowUpRight aria-hidden="true" />
                    </Link>
                  </Button>
                  <Button asChild size="lg" variant="secondary">
                    <Link href="/schedule">
                      View schedule <ArrowRight aria-hidden="true" />
                    </Link>
                  </Button>
                </div>
              </div>

              <div className="rounded-3xl border border-line bg-night-950/55 p-5 backdrop-blur-sm sm:p-6">
                <p className="text-[0.66rem] font-semibold tracking-[0.18em] text-faint uppercase">
                  {games.length > 0 ? "Slot availability" : "Game lineup"}
                </p>
                {games.length > 0 ? (
                  <>
                    <div className="mt-4 space-y-4">
                      {games.map((game) => {
                        const fill = game.capacity > 0 ? Math.min(100, (game.entries / game.capacity) * 100) : 0;
                        return (
                          <div key={game.gameKey}>
                            <div className="mb-1.5 flex items-center justify-between gap-3 text-sm">
                              <span className="font-medium text-ink">{game.name}</span>
                              <span className="text-xs text-muted tabular-nums">
                                {game.entries}/{game.capacity} · {formatNaira(game.feeKobo)}
                              </span>
                            </div>
                            <Progress
                              value={fill}
                              label={`${game.name} slots filled`}
                              className="bg-white/[0.06]"
                              barClassName={fill >= 100 ? "bg-danger" : "bg-volt"}
                            />
                          </div>
                        );
                      })}
                    </div>
                    <p className="mt-5 border-t border-line pt-4 text-xs leading-relaxed text-faint">
                      Slots are confirmed only after payment is verified. Each game is capped at{" "}
                      {games[0]?.capacity ?? 0} players.
                    </p>
                  </>
                ) : (
                  <p className="mt-4 text-sm leading-relaxed text-muted">
                    Game configuration for this season has not been published yet.
                  </p>
                )}
              </div>
            </div>
          </div>
        </Reveal>
      </div>
    </section>
  );
}
