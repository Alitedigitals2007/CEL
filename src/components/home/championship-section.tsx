import Link from "next/link";
import { ArrowUpRight, Calculator, Crown, Layers, Percent } from "lucide-react";
import { Reveal } from "@/components/motion/reveal";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";

const POINTS = [
  { place: "1st", points: 100 },
  { place: "2nd", points: 90 },
  { place: "3rd", points: 80 },
  { place: "4th", points: 75 },
  { place: "5th–8th", points: 65 },
  { place: "9th–12th", points: 50 },
  { place: "13th–16th", points: 35 },
  { place: "17th–20th", points: 20 },
  { place: "21st–30th", points: 10 },
];

const SAMPLE = [
  { game: "eFootball", place: "2nd", points: 90, color: "#38bdf8" },
  { game: "CODM", place: "1st", points: 100, color: "#fb923c" },
  { game: "Free Fire", place: "5th", points: 65, color: "#facc15" },
];

const maxPoints = 100;
const sampleAvg = Math.round((SAMPLE.reduce((sum, s) => sum + s.points, 0) / SAMPLE.length) * 10) / 10;

export function ChampionshipSection() {
  return (
    <section className="relative py-16 sm:py-24">
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <div className="grid gap-10 lg:grid-cols-[0.95fr_1.05fr] lg:items-start lg:gap-14">
          <Reveal>
            <p className="eyebrow">Overall Championship</p>
            <h2 className="heading-display mt-3 text-4xl font-bold text-ink sm:text-5xl">
              Win your games.
              <br />
              <span className="text-gradient-volt">Average decides the crown.</span>
            </h2>
            <p className="mt-5 text-base leading-relaxed text-muted sm:text-lg">
              Every knockout placement converts into championship points. Your Overall Score is the
              sum of all your game points divided by the number of games you entered — so playing
              more games well beats dominating just one.
            </p>

            <div className="panel mt-7 rounded-3xl p-5 sm:p-6">
              <div className="flex items-center gap-2 text-xs font-semibold tracking-[0.16em] text-faint uppercase">
                <Calculator className="size-4 text-volt" aria-hidden="true" />
                The formula
              </div>
              <div className="font-display mt-4 flex flex-wrap items-center gap-x-3 gap-y-2 text-xl font-semibold text-ink sm:text-2xl">
                <span className="rounded-xl border border-brand/30 bg-brand/10 px-3 py-1.5 text-[color:var(--accent)]">
                  Overall Score
                </span>
                <span className="text-muted">=</span>
                <span className="flex flex-col items-center gap-1 text-base sm:text-lg">
                  <span className="px-2 text-center text-ink">Σ game championship points</span>
                  <span className="h-px w-full bg-white/30" />
                  <span className="px-2 text-center text-ink">games entered</span>
                </span>
              </div>
              <ul className="mt-5 space-y-2.5 text-sm text-muted">
                <li className="flex items-start gap-2.5">
                  <Layers className="mt-0.5 size-4 shrink-0 text-volt" aria-hidden="true" />
                  You must enter and compete in <strong className="text-ink">at least 2 games</strong> to
                  qualify for the Overall crown.
                </li>
                <li className="flex items-start gap-2.5">
                  <Percent className="mt-0.5 size-4 shrink-0 text-volt" aria-hidden="true" />
                  Each game&apos;s points follow the same scale — consistency across titles pays off.
                </li>
              </ul>
            </div>

            <div className="mt-6 flex flex-wrap gap-3">
              <Button asChild variant="secondary" size="md">
                <Link href="/leaderboard">
                  Overall Leaderboard <ArrowUpRight aria-hidden="true" />
                </Link>
              </Button>
              <Button asChild variant="ghost" size="md">
                <Link href="/rules">Read the scoring rules</Link>
              </Button>
            </div>
          </Reveal>

          <Reveal delay={0.1}>
            <div className="panel-strong relative overflow-hidden rounded-[2rem] p-5 sm:p-7">
              <div
                aria-hidden="true"
                className="pointer-events-none absolute -top-24 -right-24 size-72 rounded-full bg-gold/15 blur-[90px]"
              />

              <div className="relative flex items-center justify-between gap-3">
                <div>
                  <p className="text-[0.66rem] font-semibold tracking-[0.2em] text-faint uppercase">
                    Championship points scale
                  </p>
                  <h3 className="font-display mt-1 text-xl font-semibold text-ink">
                    Placement → points
                  </h3>
                </div>
                <Badge variant="gold">
                  <Crown className="size-3" aria-hidden="true" /> Top 8 rewarded
                </Badge>
              </div>

              <div className="relative mt-6 space-y-2">
                {POINTS.map((row) => (
                  <div key={row.place} className="flex items-center gap-3">
                    <span className="w-[4.6rem] shrink-0 text-xs font-semibold text-muted tabular-nums">
                      {row.place}
                    </span>
                    <div className="h-6 flex-1 overflow-hidden rounded-lg bg-white/[0.04]">
                      <div
                        className={
                          row.place === "1st"
                            ? "flex h-full items-center justify-end rounded-lg bg-gradient-to-r from-gold/70 to-gold pr-2"
                            : "flex h-full items-center justify-end rounded-lg bg-gradient-to-r from-brand/35 to-brand pr-2"
                        }
                        style={{ width: `${(row.points / maxPoints) * 100}%` }}
                      >
                        <span
                          className={
                            row.place === "1st"
                              ? "text-[0.68rem] font-bold text-night-950 tabular-nums"
                              : "text-[0.68rem] font-bold text-[#f8fafc] tabular-nums"
                          }
                        >
                          {row.points}
                        </span>
                      </div>
                    </div>
                  </div>
                ))}
              </div>

              <div className="relative mt-7 rounded-2xl border border-line bg-night-950/60 p-4 sm:p-5">
                <p className="text-[0.66rem] font-semibold tracking-[0.18em] text-faint uppercase">
                  Worked example
                </p>
                <div className="mt-3 space-y-2">
                  {SAMPLE.map((row) => (
                    <div key={row.game} className="flex items-center justify-between gap-3 text-sm">
                      <span className="flex items-center gap-2 text-ink/90">
                        <span
                          aria-hidden="true"
                          className="size-2 rounded-full"
                          style={{ backgroundColor: row.color }}
                        />
                        {row.game}
                        <span className="text-xs text-faint">· {row.place}</span>
                      </span>
                      <span className="font-semibold text-ink tabular-nums">{row.points} pts</span>
                    </div>
                  ))}
                </div>
                <div className="mt-4 flex items-end justify-between gap-3 border-t border-line pt-4">
                  <div>
                    <p className="text-xs text-muted">
                      (90 + 100 + 65) ÷ 3 games entered
                    </p>
                    <p className="mt-0.5 text-[0.68rem] text-faint">255 ÷ 3 = Overall Score</p>
                  </div>
                  <p className="font-display text-4xl font-bold tracking-tight text-volt tabular-nums">
                    {sampleAvg}
                  </p>
                </div>
              </div>
            </div>
          </Reveal>
        </div>
      </div>
    </section>
  );
}
