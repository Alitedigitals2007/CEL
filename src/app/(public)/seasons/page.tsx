import type { Metadata } from "next";
import Link from "next/link";
import { ArrowUpRight, CalendarDays, Gamepad2, Trophy, Users } from "lucide-react";
import { PageHero } from "@/components/public/page-hero";
import { Badge } from "@/components/ui/badge";
import { EmptyState } from "@/components/ui/feedback";
import { listPublicSeasons } from "@/lib/seasons/public-queries";
import { seasonStatusMeta } from "@/lib/seasons/status";
import { formatDate } from "@/lib/datetime";
import { formatNaira } from "@/lib/utils";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Seasons",
  description:
    "Every CEL season — current competitions, completed seasons and the archive. Old seasons stay online forever.",
};

export default async function SeasonsPage() {
  const seasons = await listPublicSeasons();

  return (
    <>
      <PageHero
        eyebrow="Competition archive"
        title={
          <>
            Every season.
            <br />
            <span className="text-gradient-brand">Every chapter.</span>
          </>
        }
        description="Each CEL season has its own games, groups, fixtures, brackets and champions. Old seasons are never deleted — they remain here as part of the league's history."
      />

      <section className="mx-auto max-w-7xl px-4 py-12 sm:px-6 sm:py-16 lg:px-8">
        {seasons.length === 0 ? (
          <EmptyState
            icon={<Trophy className="size-5" aria-hidden="true" />}
            title="No published seasons yet"
            description="The organising team is setting up the first season. Once it is published you will find its hub, schedule and results here."
            action={
              <Link
                href="/rules"
                className="text-sm font-semibold text-volt underline-offset-4 hover:underline"
              >
                Read the competition rules
              </Link>
            }
          />
        ) : (
          <div className="grid gap-5 lg:grid-cols-2">
            {seasons.map((season) => {
              const status = seasonStatusMeta(season.status);
              const enabledGames = season.games.filter((g) => g.enabled);
              return (
                <article
                  key={season.id}
                  className="panel shine-hover group relative overflow-hidden rounded-3xl p-6 transition-all duration-300 hover:border-white/20 sm:p-7"
                >
                  <div
                    aria-hidden="true"
                    className="pointer-events-none absolute -top-24 -right-24 size-64 rounded-full bg-brand/15 blur-[80px] transition-opacity duration-500 group-hover:opacity-100"
                  />
                  <div className="relative flex flex-wrap items-center gap-2.5">
                    <Badge variant={status.variant} size="lg" dot={status.variant === "live" || status.variant === "volt"}>
                      {status.label}
                    </Badge>
                    <span className="text-xs font-semibold tracking-[0.18em] text-faint uppercase">
                      Season {String(season.seasonNumber).padStart(2, "0")}
                      {season.edition ? ` · ${season.edition}` : ""}
                    </span>
                  </div>

                  <h2 className="heading-display relative mt-4 text-3xl font-bold text-ink">
                    {season.name}
                  </h2>
                  <p className="relative mt-3 line-clamp-3 max-w-xl text-sm leading-relaxed text-muted">
                    {season.description || status.description}
                  </p>

                  <dl className="relative mt-6 grid grid-cols-2 gap-4 border-t border-line pt-5 sm:grid-cols-4">
                    <div>
                      <dt className="flex items-center gap-1.5 text-[0.62rem] font-semibold tracking-[0.16em] text-faint uppercase">
                        <Gamepad2 className="size-3.5" aria-hidden="true" /> Games
                      </dt>
                      <dd className="font-display mt-1 text-lg font-semibold text-ink">
                        {enabledGames.length}
                      </dd>
                    </div>
                    <div>
                      <dt className="flex items-center gap-1.5 text-[0.62rem] font-semibold tracking-[0.16em] text-faint uppercase">
                        <Users className="size-3.5" aria-hidden="true" /> Players
                      </dt>
                      <dd className="font-display mt-1 text-lg font-semibold text-ink">
                        {season.stats.participants}
                      </dd>
                    </div>
                    <div>
                      <dt className="flex items-center gap-1.5 text-[0.62rem] font-semibold tracking-[0.16em] text-faint uppercase">
                        <CalendarDays className="size-3.5" aria-hidden="true" /> Window
                      </dt>
                      <dd className="mt-1 text-sm font-medium text-ink">
                        {season.startsAt ? formatDate(season.startsAt) : "TBA"}
                      </dd>
                    </div>
                    <div>
                      <dt className="text-[0.62rem] font-semibold tracking-[0.16em] text-faint uppercase">
                        Entry from
                      </dt>
                      <dd className="font-display mt-1 text-lg font-semibold text-ink">
                        {enabledGames.length > 0
                          ? formatNaira(Math.min(...enabledGames.map((g) => g.feeKobo)))
                          : "TBA"}
                      </dd>
                    </div>
                  </dl>

                  <div className="relative mt-6 flex flex-wrap items-center gap-3">
                    <Link
                      href={`/seasons/${season.slug}`}
                      className="inline-flex items-center gap-1.5 rounded-xl bg-white/[0.06] px-4 py-2.5 text-sm font-semibold text-ink transition-colors hover:bg-white/[0.11]"
                    >
                      Open season hub <ArrowUpRight className="size-4" aria-hidden="true" />
                    </Link>
                    {season.status === "registration_open" && (
                      <Link
                        href="/register"
                        className="text-sm font-semibold text-volt underline-offset-4 hover:underline"
                      >
                        Registration is open →
                      </Link>
                    )}
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </section>
    </>
  );
}
