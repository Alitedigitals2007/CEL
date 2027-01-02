"use client";

import * as React from "react";
import Link from "next/link";
import { motion } from "motion/react";
import {
  ArrowRight,
  ArrowUpRight,
  CalendarClock,
  CircleDot,
  Gamepad2,
  Sparkles,
  Trophy,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { CelMark } from "@/components/brand/cel-logo";
import { EASE_OUT } from "@/components/motion/reveal";
import { getGameMeta } from "@/lib/games/meta";
import type { SeasonView } from "@/lib/seasons/public-view";
import type { SeasonStatus } from "@/db/schema/season-config";
import { formatDate, formatDateTime } from "@/lib/datetime";
import { formatNaira } from "@/lib/utils";

const STATUS_CHIP: Record<
  SeasonStatus,
  { label: string; variant: "live" | "volt" | "warning" | "brand" | "default" | "success" }
> = {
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

function useNow(enabled: boolean): number | null {
  return React.useSyncExternalStore(
    React.useCallback(
      (onStoreChange: () => void) => {
        if (!enabled) return () => {};
        const timer = window.setInterval(onStoreChange, 1000);
        return () => window.clearInterval(timer);
      },
      [enabled],
    ),
    () => Math.floor(Date.now() / 1000) * 1000,
    () => null,
  );
}

function useCountdown(targetIso: string | null) {
  const now = useNow(Boolean(targetIso));

  if (!targetIso || now === null) return null;
  const diff = new Date(targetIso).getTime() - now;
  if (diff <= 0) return "0m";
  const days = Math.floor(diff / 86_400_000);
  const hours = Math.floor((diff % 86_400_000) / 3_600_000);
  const minutes = Math.floor((diff % 3_600_000) / 60_000);
  if (days > 0) return `${days}d ${hours}h ${minutes}m`;
  if (hours > 0) return `${hours}h ${minutes}m`;
  return `${Math.max(1, minutes)}m`;
}

function countdownContext(season: SeasonView | null): { label: string; target: string | null } | null {
  if (!season) return null;
  const now = Date.now();
  const regOpen = season.registrationOpensAt ? new Date(season.registrationOpensAt).getTime() : null;
  const regClose = season.registrationClosesAt ? new Date(season.registrationClosesAt).getTime() : null;
  const starts = season.startsAt ? new Date(season.startsAt).getTime() : null;

  if (season.status === "registration_open" && regClose && regClose > now) {
    return { label: "Registration closes in", target: season.registrationClosesAt };
  }
  if (season.status === "upcoming" && regOpen && regOpen > now) {
    return { label: "Registration opens in", target: season.registrationOpensAt };
  }
  if ((season.status === "registration_closed" || season.status === "preparation") && starts && starts > now) {
    return { label: "Kick-off in", target: season.startsAt };
  }
  if (season.status === "live" && season.endsAt) {
    return { label: "Season ends in", target: season.endsAt };
  }
  return null;
}

const reveal = {
  hidden: { opacity: 0, y: 20 },
  show: (delay: number) => ({
    opacity: 1,
    y: 0,
    transition: { duration: 0.65, ease: EASE_OUT, delay },
  }),
};

export function Hero({ season }: { season: SeasonView | null }) {
  const games = season?.games.filter((g) => g.enabled) ?? [];
  const chip = season
    ? STATUS_CHIP[season.status]
    : { label: "Details coming soon", variant: "warning" as const };
  const hasGames = games.length > 0;
  const fees = games.map((g) => g.feeKobo);
  const minFee = hasGames ? Math.min(...fees) : null;
  const maxFee = hasGames ? Math.max(...fees) : null;
  const capacities = games.map((g) => g.capacity).filter((c) => c > 0);
  const minCapacity = capacities.length > 0 ? Math.min(...capacities) : null;
  const maxCapacity = capacities.length > 0 ? Math.max(...capacities) : null;
  const seasonLengthDays = (() => {
    if (!season?.startsAt || !season?.endsAt) return null;
    const diff = new Date(season.endsAt).getTime() - new Date(season.startsAt).getTime();
    if (!Number.isFinite(diff) || diff <= 0) return null;
    return Math.max(1, Math.round(diff / 86_400_000));
  })();
  const feeLabel =
    minFee !== null && maxFee !== null
      ? minFee === maxFee
        ? formatNaira(minFee)
        : `From ${formatNaira(minFee)}`
      : "TBA";
  const capacityLabel =
    minCapacity !== null && maxCapacity !== null
      ? minCapacity === maxCapacity
        ? String(minCapacity)
        : `${minCapacity}–${maxCapacity}`
      : "TBA";
  const seasonLabel = season
    ? `${season.name}${season.edition ? ` · ${season.edition}` : ""}`
    : "Campus Esports League";
  const countdown = countdownContext(season);
  const countdownValue = useCountdown(countdown?.target ?? null);

  const primaryHref = season?.registrationOpen
    ? "/register"
    : season
      ? `/seasons/${season.slug}`
      : "/seasons";
  const primaryLabel = season?.registrationOpen
    ? `Register for ${season.name}`
    : season
      ? "Open season hub"
      : "Browse seasons";

  const statusLine = (() => {
    if (!season) return "Registration details will be announced soon.";
    if (season.status === "registration_open") {
      return season.registrationClosesAt
        ? `Registration is open · Closes ${formatDate(season.registrationClosesAt)}`
        : "Registration is open now.";
    }
    if (season.status === "upcoming" && season.registrationOpensAt) {
      return `Registration opens ${formatDateTime(season.registrationOpensAt)} WAT`;
    }
    if (season.status === "live") {
      return season.isPaused ? "Competition is temporarily paused." : "Competition is live — follow the schedule.";
    }
    return `Season status: ${chip.label}`;
  })();

  return (
    <section className="relative overflow-hidden">
      {/* Ambient backdrop */}
      <div aria-hidden="true" className="pointer-events-none absolute inset-0 -z-10">
        <div className="bg-grid mask-fade-b absolute inset-0 opacity-70" />
        <div className="animate-drift absolute -top-48 left-[6%] size-[34rem] rounded-full bg-brand/25 blur-[130px]" />
        <div className="animate-drift absolute top-20 right-[-8%] size-[30rem] rounded-full bg-volt/[0.09] blur-[120px] [animation-delay:-7s]" />
        <div className="absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-white/15 to-transparent" />
      </div>

      <div className="mx-auto grid max-w-7xl gap-14 px-4 pt-10 pb-16 sm:px-6 lg:grid-cols-[1.06fr_0.94fr] lg:items-center lg:gap-12 lg:px-8 lg:pt-16 lg:pb-24">
        {/* Copy */}
        <div>
          <motion.div
            variants={reveal}
            initial="hidden"
            animate="show"
            custom={0}
            className="flex flex-wrap items-center gap-2.5"
          >
            <Badge variant={chip.variant} dot={chip.variant === "live" || chip.variant === "volt"} size="lg">
              {chip.label}
            </Badge>
            <span className="text-xs font-semibold tracking-[0.18em] text-muted uppercase">
              {seasonLabel}
            </span>
          </motion.div>

          <motion.h1
            variants={reveal}
            initial="hidden"
            animate="show"
            custom={0.08}
            className="heading-display mt-5 text-[clamp(2.9rem,8.5vw,5.2rem)] font-bold text-ink"
          >
            The campus is
            <br />
            <span className="text-gradient-volt">the arena.</span>
          </motion.h1>

          <motion.p
            variants={reveal}
            initial="hidden"
            animate="show"
            custom={0.16}
            className="mt-5 max-w-xl text-[0.98rem] leading-relaxed text-muted sm:text-lg"
          >
            Four games. Four groups per game. One Overall Champion. CEL is the season-based
            esports league built for campus competitors — register, compete and climb.
          </motion.p>

          <motion.div
            variants={reveal}
            initial="hidden"
            animate="show"
            custom={0.24}
            className="mt-7 flex flex-col gap-3 sm:flex-row sm:items-center"
          >
            <Button asChild size="lg" variant={season?.registrationOpen ? "primary" : "brand"} className="shine-hover">
              <Link href={primaryHref}>
                {primaryLabel}
                <ArrowUpRight aria-hidden="true" />
              </Link>
            </Button>
            <Button asChild size="lg" variant="secondary">
              <Link href="#games">
                Explore the games
                <ArrowRight aria-hidden="true" />
              </Link>
            </Button>
          </motion.div>

          <motion.p
            variants={reveal}
            initial="hidden"
            animate="show"
            custom={0.3}
            className="mt-4 flex items-start gap-2 text-sm text-muted sm:items-center"
          >
            <CalendarClock className="mt-0.5 size-4 shrink-0 text-volt sm:mt-0" aria-hidden="true" />
            <span>{statusLine}</span>
          </motion.p>

          <motion.dl
            variants={reveal}
            initial="hidden"
            animate="show"
            custom={0.38}
            className="mt-9 grid max-w-xl grid-cols-2 gap-x-6 gap-y-5 border-t border-line pt-6 sm:grid-cols-4"
          >
            <div>
              <dt className="text-[0.66rem] font-semibold tracking-[0.16em] text-faint uppercase">Games</dt>
              <dd className="font-display mt-1 text-2xl font-bold tracking-tight text-ink">
                {hasGames ? games.length : "TBA"}
              </dd>
            </div>
            <div>
              <dt className="text-[0.66rem] font-semibold tracking-[0.16em] text-faint uppercase">Per game</dt>
              <dd className="font-display mt-1 text-2xl font-bold tracking-tight text-ink">
                {feeLabel}
              </dd>
            </div>
            <div>
              <dt className="text-[0.66rem] font-semibold tracking-[0.16em] text-faint uppercase">Slots / game</dt>
              <dd className="font-display mt-1 text-2xl font-bold tracking-tight text-ink">
                {capacityLabel}
              </dd>
            </div>
            <div>
              <dt className="text-[0.66rem] font-semibold tracking-[0.16em] text-faint uppercase">Season length</dt>
              <dd className="font-display mt-1 text-2xl font-bold tracking-tight text-ink">
                {seasonLengthDays ? `${seasonLengthDays} days` : "TBA"}
              </dd>
            </div>
          </motion.dl>
        </div>

        {/* Season pass visual */}
        <motion.div
          initial={{ opacity: 0, y: 28, scale: 0.97 }}
          animate={{ opacity: 1, y: 0, scale: 1 }}
          transition={{ duration: 0.8, ease: EASE_OUT, delay: 0.15 }}
          className="relative mx-auto w-full max-w-md lg:max-w-lg"
        >
          <div aria-hidden="true" className="absolute -inset-6 -z-10">
            <div className="absolute inset-0 rotate-3 rounded-[2.5rem] border border-white/[0.06]" />
            <div className="absolute inset-0 -rotate-2 rounded-[2.5rem] border border-white/[0.04]" />
            <div className="absolute inset-8 rounded-[2.5rem] bg-brand/20 blur-3xl" />
          </div>

          <div className="animate-float relative rounded-[2rem] border border-white/12 bg-gradient-to-b from-white/[0.09] to-white/[0.02] p-5 shadow-[0_40px_120px_-30px_rgba(0,0,0,0.9)] backdrop-blur-xl sm:p-6 [animation-duration:8s]">
            <div className="flex items-center justify-between gap-3">
              <div className="flex items-center gap-2.5">
                <CelMark className="size-8" />
                <div className="leading-none">
                  <p className="text-[0.62rem] font-semibold tracking-[0.22em] text-faint uppercase">
                    {season ? "CEL // Season Pass" : "CEL // League lineup"}
                  </p>
                  <p className="font-display mt-1 text-sm font-semibold text-ink">
                    {season
                      ? `Season ${String(season.seasonNumber).padStart(2, "0")}${season.edition ? ` · ${season.edition}` : ""}`
                      : "Next season"}
                  </p>
                </div>
              </div>
              <Badge variant={chip.variant} dot={chip.variant === "live" || chip.variant === "volt"}>
                {chip.label}
              </Badge>
            </div>

            <div className="mt-5 grid grid-cols-2 gap-2.5">
              {(games.length > 0
                ? games
                : [
                    { gameKey: "efootball", name: "eFootball" },
                    { gameKey: "dls", name: "Dream League Soccer" },
                    { gameKey: "codm", name: "Call of Duty Mobile" },
                    { gameKey: "freefire", name: "Free Fire" },
                  ]
              ).map((game) => {
                const meta = getGameMeta(game.gameKey, game.name);
                const Icon = meta.icon;
                return (
                  <div
                    key={game.gameKey}
                    className={`group relative h-[6.9rem] overflow-hidden rounded-2xl border border-white/10 bg-gradient-to-br ${meta.artClass} p-3.5 transition-transform duration-300 hover:-translate-y-0.5 sm:h-[7.6rem]`}
                  >
                    <span
                      aria-hidden="true"
                      className="font-display pointer-events-none absolute -right-1 -bottom-3 text-[3.6rem] leading-none font-bold tracking-tighter text-white/[0.07] transition-colors group-hover:text-white/[0.11]"
                    >
                      {meta.glyph}
                    </span>
                    <Icon className="size-5" style={{ color: meta.accentHex }} aria-hidden="true" />
                    <div className="absolute bottom-3 left-3.5 right-3">
                      <p className="font-display text-[0.95rem] leading-tight font-semibold text-ink">
                        {meta.shortName}
                      </p>
                      <p className="mt-0.5 truncate text-[0.65rem] text-white/55">{meta.tagline}</p>
                    </div>
                  </div>
                );
              })}
            </div>

            <div className="mt-5 grid grid-cols-2 gap-2 text-xs">
              <div className="rounded-xl border border-white/[0.07] bg-night-950/40 px-3.5 py-2.5">
                <p className="text-[0.6rem] font-semibold tracking-[0.16em] text-faint uppercase">Format</p>
                <p className="mt-1 font-medium text-ink/90">
                  {season
                    ? `${season.config.groups.groupCount} groups · single round-robin`
                    : "Announced with the season"}
                </p>
              </div>
              <div className="rounded-xl border border-white/[0.07] bg-night-950/40 px-3.5 py-2.5">
                <p className="text-[0.6rem] font-semibold tracking-[0.16em] text-faint uppercase">Knockout</p>
                <p className="mt-1 font-medium text-ink/90">
                  {season ? "Random draw · single elimination" : "Announced with the season"}
                </p>
              </div>
            </div>

            <div className="mt-4 flex items-center justify-between gap-3 rounded-xl border border-brand/25 bg-brand/10 px-4 py-3">
              {countdown ? (
                <>
                  <span className="flex items-center gap-2 text-xs font-medium text-ink/85">
                    <Sparkles className="size-3.5 text-volt" aria-hidden="true" />
                    {countdown.label}
                  </span>
                  <span className="font-display text-sm font-bold tracking-wide text-volt tabular-nums">
                    {countdownValue ?? "…"}
                  </span>
                </>
              ) : (
                <>
                  <span className="flex items-center gap-2 text-xs font-medium text-ink/85">
                    <Sparkles className="size-3.5 text-volt" aria-hidden="true" />
                    {season ? "Season hub is live" : "Season details coming soon"}
                  </span>
                  {season && (
                    <Link
                      href={`/seasons/${season.slug}`}
                      className="inline-flex items-center gap-1 text-xs font-semibold text-volt hover:underline"
                    >
                      View <ArrowUpRight className="size-3.5" aria-hidden="true" />
                    </Link>
                  )}
                </>
              )}
            </div>
          </div>

          {/* Floating chips */}
          <div className="animate-float absolute -top-4 -right-2 hidden items-center gap-2 rounded-2xl border border-gold/30 bg-night-900/95 px-3.5 py-2.5 shadow-xl backdrop-blur sm:flex [animation-delay:-2.5s] [animation-duration:7s]">
            <span className="flex size-8 items-center justify-center rounded-xl bg-gold/15 text-gold">
              <Trophy className="size-4" aria-hidden="true" />
            </span>
            <div className="leading-tight">
              <p className="text-[0.6rem] font-semibold tracking-[0.14em] text-faint uppercase">Overall Champion</p>
              <p className="text-xs font-semibold text-ink">Enter 2+ games · every game counts</p>
            </div>
          </div>

          <div className="animate-float absolute -bottom-4 -left-2 hidden items-center gap-2 rounded-2xl border border-white/10 bg-night-900/95 px-3.5 py-2.5 shadow-xl backdrop-blur sm:flex [animation-delay:-4.5s] [animation-duration:9s]">
            <span className="flex size-8 items-center justify-center rounded-xl bg-volt/12 text-volt">
              <Gamepad2 className="size-4" aria-hidden="true" />
            </span>
            <div className="leading-tight">
              <p className="text-[0.6rem] font-semibold tracking-[0.14em] text-faint uppercase">
                {season ? "Season entry" : "League info"}
              </p>
              <p className="text-xs font-semibold text-ink">
                {hasGames && minFee !== null
                  ? `${feeLabel} per game${maxCapacity !== null ? ` · up to ${maxCapacity} players` : ""}`
                  : "Fees & slots announced with the season"}
              </p>
            </div>
          </div>

          <CircleDot
            aria-hidden="true"
            className="absolute -top-8 left-6 hidden size-6 text-white/10 lg:block"
          />
        </motion.div>
      </div>
    </section>
  );
}
