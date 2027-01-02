import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import {
  ArrowLeft,
  ArrowUpRight,
  CalendarClock,
  CalendarDays,
  ClipboardCheck,
  Crown,
  GitBranch,
  ListOrdered,
  ShieldCheck,
  Users,
  Wallet,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Reveal } from "@/components/motion/reveal";
import { getPublicSeasonBySlug } from "@/lib/seasons/public-queries";
import { seasonStatusMeta } from "@/lib/seasons/status";
import { getGameMeta } from "@/lib/games/meta";
import { formatDate } from "@/lib/datetime";
import { formatNaira } from "@/lib/utils";

export const dynamic = "force-dynamic";

interface PageProps {
  params: Promise<{ slug: string }>;
}

export async function generateMetadata({ params }: PageProps): Promise<Metadata> {
  const { slug } = await params;
  const season = await getPublicSeasonBySlug(slug);
  if (!season) return { title: "Season not found" };
  return {
    title: `${season.name}${season.edition ? ` · ${season.edition}` : ""}`,
    description:
      season.description ||
      `${season.name} on the Campus Esports League — games, format, calendar and registration.`,
  };
}

export default async function SeasonPage({ params }: PageProps) {
  const { slug } = await params;
  const season = await getPublicSeasonBySlug(slug);
  if (!season) notFound();

  const status = seasonStatusMeta(season.status);
  const games = season.games.filter((g) => g.enabled);
  const config = season.config;
  const regOpen = season.status === "registration_open";
  const title = `${season.name}${season.edition ? ` · ${season.edition}` : ""}`;
  const entryFee = games.length > 0 ? Math.min(...games.map((g) => g.feeKobo)) : null;

  const hubLinks = [
    { href: "/schedule", label: "Schedule", icon: CalendarDays },
    { href: "/standings", label: "Standings", icon: ListOrdered },
    { href: "/brackets", label: "Brackets", icon: GitBranch },
    { href: "/leaderboard", label: "Overall Leaderboard", icon: Crown },
  ];

  return (
    <>
      {/* Season hero */}
      <section className="relative overflow-hidden border-b border-line">
        <div aria-hidden="true" className="pointer-events-none absolute inset-0 -z-10">
          <div className="bg-grid mask-fade-b absolute inset-0 opacity-60" />
          <div className="absolute -top-40 left-[8%] size-[30rem] rounded-full bg-brand/25 blur-[130px]" />
          <div className="absolute top-10 right-[2%] size-[22rem] rounded-full bg-volt/[0.07] blur-[110px]" />
        </div>

        <div className="mx-auto max-w-7xl px-4 pt-8 pb-12 sm:px-6 sm:pb-16 lg:px-8">
          <Link
            href="/seasons"
            className="inline-flex items-center gap-1.5 text-sm text-muted transition-colors hover:text-ink"
          >
            <ArrowLeft className="size-4" aria-hidden="true" /> All seasons
          </Link>

          <div className="mt-6 flex flex-wrap items-center gap-2.5">
            <Badge variant={status.variant} size="lg" dot={status.variant === "live" || status.variant === "volt"}>
              {status.label}
            </Badge>
            <span className="text-xs font-semibold tracking-[0.2em] text-muted uppercase">
              Season {String(season.seasonNumber).padStart(2, "0")}
              {season.edition ? ` · ${season.edition}` : ""}
            </span>
            {season.isPaused && <Badge variant="warning">Competition paused</Badge>}
          </div>

          <h1 className="heading-display mt-4 max-w-4xl text-4xl font-bold text-ink sm:text-6xl">
            {title}
          </h1>
          <p className="mt-5 max-w-2xl text-base leading-relaxed text-muted sm:text-lg">
            {season.description || status.description}
          </p>

          <div className="mt-8 flex flex-wrap gap-3">
            {regOpen ? (
              <Button asChild size="lg" variant="primary" className="shine-hover">
                <Link href="/register">
                  Register now <ArrowUpRight aria-hidden="true" />
                </Link>
              </Button>
            ) : (
              <Button asChild size="lg" variant="brand">
                <Link href="/schedule">
                  View schedule <ArrowUpRight aria-hidden="true" />
                </Link>
              </Button>
            )}
            <Button asChild size="lg" variant="secondary">
              <Link href="/rules">Competition rules</Link>
            </Button>
          </div>

          <dl className="mt-10 grid grid-cols-2 gap-px overflow-hidden rounded-2xl border border-line bg-line sm:grid-cols-4">
            {[
              {
                label: "Registration",
                value: regOpen ? "Open now" : season.registrationOpensAt ? formatDate(season.registrationOpensAt) : "TBA",
                sub: season.registrationClosesAt ? `Closes ${formatDate(season.registrationClosesAt)}` : "Dates to be announced",
                icon: ClipboardCheck,
              },
              {
                label: "Competition",
                value: season.startsAt ? formatDate(season.startsAt) : "TBA",
                sub: season.endsAt ? `Ends ${formatDate(season.endsAt)}` : "Calendar to be confirmed",
                icon: CalendarDays,
              },
              {
                label: "Entry fee",
                value: entryFee !== null ? formatNaira(entryFee) : "TBA",
                sub: entryFee !== null ? "Per game · verified via Paystack" : "Announced before registration opens",
                icon: Wallet,
              },
              {
                label: "Players",
                value: String(season.stats.participants),
                sub: `${season.stats.entries} game entries confirmed`,
                icon: Users,
              },
            ].map((item) => {
              const Icon = item.icon;
              return (
                <div key={item.label} className="bg-night-900/70 px-5 py-5">
                  <dt className="flex items-center gap-2 text-[0.64rem] font-semibold tracking-[0.16em] text-faint uppercase">
                    <Icon className="size-3.5 text-volt" aria-hidden="true" />
                    {item.label}
                  </dt>
                  <dd className="font-display mt-2 text-xl font-semibold text-ink">{item.value}</dd>
                  <dd className="mt-0.5 text-xs text-muted">{item.sub}</dd>
                </div>
              );
            })}
          </dl>
        </div>
      </section>

      {/* Games in this season */}
      <section className="mx-auto max-w-7xl px-4 py-12 sm:px-6 sm:py-16 lg:px-8">
        <Reveal className="flex flex-col gap-2 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <p className="eyebrow">Games in this season</p>
            <h2 className="heading-display mt-2 text-3xl font-bold text-ink sm:text-4xl">
              {games.length} titles · {config.groups.groupCount} groups each
            </h2>
          </div>
          <p className="max-w-md text-sm leading-relaxed text-muted">
            Each game runs independently with its own capacity, entry fee and bracket. You may enter
            every game you play.
          </p>
        </Reveal>

        <div className="mt-8 grid gap-4 sm:grid-cols-2">
          {games.map((game) => {
            const meta = getGameMeta(game.gameKey, game.name);
            const Icon = meta.icon;
            return (
              <article
                key={game.gameKey}
                className={`relative overflow-hidden rounded-3xl border border-white/10 bg-gradient-to-br ${meta.artClass} p-6`}
              >
                <span
                  aria-hidden="true"
                  className="font-display pointer-events-none absolute -right-2 -bottom-6 text-[7rem] leading-none font-bold text-white/[0.06]"
                >
                  {meta.glyph}
                </span>
                <div className="relative flex items-start justify-between gap-3">
                  <span
                    className="flex size-11 items-center justify-center rounded-2xl border border-white/15 bg-night-950/40"
                    style={{ color: meta.accentHex }}
                  >
                    <Icon className="size-5" aria-hidden="true" />
                  </span>
                  <Badge variant="outline" className="border-white/15 bg-night-950/40 text-white/75">
                    {game.scoringFormat}
                  </Badge>
                </div>
                <h3 className="font-display relative mt-6 text-2xl font-bold tracking-tight text-white">
                  {meta.name}
                </h3>
                <p className="relative mt-1 text-sm text-white/65">{game.matchFormat}</p>

                <dl className="relative mt-5 grid grid-cols-3 gap-2 text-xs">
                  <div className="rounded-xl border border-white/10 bg-night-950/45 px-3 py-2.5">
                    <dt className="text-[0.58rem] font-semibold tracking-[0.14em] text-white/45 uppercase">Entry</dt>
                    <dd className="mt-1 text-sm font-semibold text-white">{formatNaira(game.feeKobo)}</dd>
                  </div>
                  <div className="rounded-xl border border-white/10 bg-night-950/45 px-3 py-2.5">
                    <dt className="text-[0.58rem] font-semibold tracking-[0.14em] text-white/45 uppercase">Capacity</dt>
                    <dd className="mt-1 text-sm font-semibold text-white">{game.capacity}</dd>
                  </div>
                  <div className="rounded-xl border border-white/10 bg-night-950/45 px-3 py-2.5">
                    <dt className="text-[0.58rem] font-semibold tracking-[0.14em] text-white/45 uppercase">Registered</dt>
                    <dd className="mt-1 text-sm font-semibold text-white">{game.entries}</dd>
                  </div>
                </dl>

                <p className="relative mt-4 text-xs leading-relaxed text-white/55">
                  {game.groupCount} groups · {game.groupDurationDays}-day group stage · top{" "}
                  {Object.values(game.qualification).reduce((sum, value) => sum + (Number(value) || 0), 0) ||
                    "qualifiers"}{" "}
                  per group advance
                </p>
              </article>
            );
          })}
        </div>
      </section>

      {/* Format & calendar */}
      <section className="border-y border-line bg-night-900/40">
        <div className="mx-auto grid max-w-7xl gap-6 px-4 py-12 sm:px-6 sm:py-16 lg:grid-cols-3 lg:px-8">
          <Reveal>
            <div className="panel h-full rounded-3xl p-6">
              <span className="flex size-10 items-center justify-center rounded-xl border border-line bg-white/[0.04] text-volt">
                <ListOrdered className="size-5" aria-hidden="true" />
              </span>
              <h2 className="font-display mt-5 text-xl font-semibold tracking-tight text-ink">
                Group stage
              </h2>
              <ul className="mt-4 space-y-2.5 text-sm leading-relaxed text-muted">
                <li>
                  <strong className="text-ink">{config.groups.groupCount} groups</strong> per game with a single
                  round-robin.
                </li>
                <li>
                  <strong className="text-ink">{config.calendar.groupStageDays} competition days</strong> for the
                  group stage.
                </li>
                <li>
                  Up to{" "}
                  <strong className="text-ink">
                    {config.groups.maxMatchesPerParticipantPerDay} matches per player per day
                  </strong>{" "}
                  across all games.
                </li>
                <li>
                  Top finishers per group advance:{" "}
                  {games[0]
                    ? Object.entries(games[0].qualification)
                        .map(([place, count]) => `${count} × ${place}`)
                        .join(", ")
                    : "TBA"}
                  .
                </li>
              </ul>
            </div>
          </Reveal>

          <Reveal delay={0.06}>
            <div className="panel h-full rounded-3xl p-6">
              <span className="flex size-10 items-center justify-center rounded-xl border border-line bg-white/[0.04] text-volt">
                <GitBranch className="size-5" aria-hidden="true" />
              </span>
              <h2 className="font-display mt-5 text-xl font-semibold tracking-tight text-ink">
                Knockout stage
              </h2>
              <ul className="mt-4 space-y-2.5 text-sm leading-relaxed text-muted">
                <li>
                  <strong className="text-ink">{config.calendar.knockoutStageDays} days</strong> allocated for the
                  knockout rounds.
                </li>
                <li>
                  Bracket drawn <strong className="text-ink">randomly</strong> and persisted server-side — no
                  manual seeding.
                </li>
                <li>
                  {config.knockout.thirdPlace ? "A third-place playoff decides the final podium place." : "No third-place playoff."}
                </li>
                <li>
                  Rounds:{" "}
                  {[
                    config.knockout.roundOf16 && "Round of 16",
                    config.knockout.quarterFinals && "Quarter-finals",
                    config.knockout.semiFinals && "Semi-finals",
                    config.knockout.thirdPlace && "Third-place playoff",
                    config.knockout.final && "Final",
                  ]
                    .filter(Boolean)
                    .join(" → ") || "Final only"}
                  .
                </li>
              </ul>
            </div>
          </Reveal>

          <Reveal delay={0.12}>
            <div className="panel h-full rounded-3xl p-6">
              <span className="flex size-10 items-center justify-center rounded-xl border border-line bg-white/[0.04] text-volt">
                <CalendarClock className="size-5" aria-hidden="true" />
              </span>
              <h2 className="font-display mt-5 text-xl font-semibold tracking-tight text-ink">
                Daily rhythm
              </h2>
              <ul className="mt-4 space-y-2.5 text-sm leading-relaxed text-muted">
                <li>
                  Fixtures released daily at{" "}
                  <strong className="text-ink">{config.calendar.dailyFixtureReleaseTime} WAT</strong>.
                </li>
                <li>
                  Evidence deadline{" "}
                  <strong className="text-ink">{config.calendar.dailyMatchDeadline} WAT</strong> — screenshot
                  proof is compulsory.
                </li>
                <li>
                  Results <strong className="text-ink">auto-approve at {config.results.autoApprovalTime}</strong>{" "}
                  unless a complaint is raised.
                </li>
                <li>
                  No submission by both players → administrative{" "}
                  <strong className="text-ink">{config.results.administrativeDrawScore}</strong>, no points.
                </li>
              </ul>
            </div>
          </Reveal>
        </div>
      </section>

      {/* Overall championship + hub links */}
      <section className="mx-auto max-w-7xl px-4 py-12 sm:px-6 sm:py-16 lg:px-8">
        <div className="grid gap-6 lg:grid-cols-[1.1fr_0.9fr]">
          <div className="panel-strong relative overflow-hidden rounded-3xl p-6 sm:p-8">
            <div aria-hidden="true" className="pointer-events-none absolute -top-20 -right-20 size-60 rounded-full bg-gold/15 blur-[80px]" />
            <Badge variant="gold">Overall Championship</Badge>
            <h2 className="heading-display mt-4 text-3xl font-bold text-ink">
              Enter {config.championship.minGamesForOverall}+ games. Average decides.
            </h2>
            <p className="mt-3 max-w-xl text-sm leading-relaxed text-muted">
              Overall Score = total championship points across all entered games ÷ number of games
              entered. Players must compete in at least {config.championship.minGamesForOverall} games
              to be eligible.
            </p>
            <div className="mt-6 flex flex-wrap gap-2">
              {config.championship.pointsScale.slice(0, 9).map((band, index) => (
                <span
                  key={index}
                  className="inline-flex items-baseline gap-1 rounded-xl border border-line bg-night-950/50 px-3 py-1.5 text-xs text-muted"
                >
                  <span className="font-semibold text-faint">{band.position}</span>
                  <span className="font-display text-sm font-bold text-ink tabular-nums">{band.points}</span>
                </span>
              ))}
            </div>
          </div>

          <div className="panel rounded-3xl p-6 sm:p-8">
            <p className="text-[0.66rem] font-semibold tracking-[0.18em] text-faint uppercase">
              Season hub
            </p>
            <h2 className="font-display mt-2 text-xl font-semibold text-ink">Follow the competition</h2>
            <div className="mt-5 grid gap-2.5 sm:grid-cols-2">
              {hubLinks.map((item) => {
                const Icon = item.icon;
                return (
                  <Link
                    key={item.href}
                    href={item.href}
                    className="group flex items-center justify-between gap-1 rounded-xl border border-line bg-white/[0.03] px-4 py-3 text-sm font-medium text-ink transition-colors hover:border-white/20 hover:bg-white/[0.06]"
                  >
                    <span className="flex items-center gap-2.5">
                      <Icon className="size-4 text-volt" aria-hidden="true" />
                      {item.label}
                    </span>
                    <ArrowUpRight className="size-3.5 text-faint transition-transform group-hover:translate-x-0.5 group-hover:-translate-y-0.5" aria-hidden="true" />
                  </Link>
                );
              })}
            </div>
            <p className="mt-5 flex items-start gap-2 border-t border-line pt-4 text-xs leading-relaxed text-faint">
              <ShieldCheck className="mt-0.5 size-3.5 shrink-0 text-volt" aria-hidden="true" />
              Pending results never appear publicly. Only official, approved results feed standings and
              championship points.
            </p>
          </div>
        </div>
      </section>
    </>
  );
}
