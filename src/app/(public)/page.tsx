import Link from "next/link";
import { ArrowUpRight, ShieldCheck, Sparkles, Timer, Trophy } from "lucide-react";
import { Hero } from "@/components/home/hero";
import { GamesShowcase } from "@/components/home/games-showcase";
import { HowItWorks } from "@/components/home/how-it-works";
import { ChampionshipSection } from "@/components/home/championship-section";
import { GameTicker, SeasonSpotlight } from "@/components/home/season-spotlight";
import { Reveal } from "@/components/motion/reveal";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import {
  getFeaturedPublicSeason,
  isRegistrationOpen,
} from "@/lib/seasons/public-queries";
import { toSeasonView } from "@/lib/seasons/public-view";

export const dynamic = "force-dynamic";

const PILLARS = [
  {
    icon: ShieldCheck,
    title: "Fair by design",
    body: "Every rule lives in the backend. Fixtures, standings, draws and points are calculated server-side and audit-logged.",
  },
  {
    icon: Timer,
    title: "Built for campus rhythm",
    body: "Daily fixture drops at 8:00 PM, a 10:00 PM evidence deadline, and automatic approval so the league never stalls.",
  },
  {
    icon: Trophy,
    title: "A home for every season",
    body: "Seasons are never deleted. Old brackets, results and champions stay online as part of the league's history.",
  },
];

export default async function HomePage() {
  const season = await getFeaturedPublicSeason();
  const view = season ? toSeasonView(season) : null;
  const registrationOpen = isRegistrationOpen(season);

  return (
    <>
      <Hero season={view} />
      <GameTicker />
      <GamesShowcase season={view} />
      <HowItWorks />
      <ChampionshipSection />
      <SeasonSpotlight season={view} />

      {/* Principles */}
      <section className="relative py-16 sm:py-20">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="grid gap-4 md:grid-cols-3">
            {PILLARS.map((pillar, index) => {
              const Icon = pillar.icon;
              return (
                <Reveal key={pillar.title} delay={index * 0.07}>
                  <div className="panel h-full rounded-2xl p-6">
                    <span className="flex size-10 items-center justify-center rounded-xl border border-line bg-white/[0.04] text-volt">
                      <Icon className="size-[1.15rem]" aria-hidden="true" />
                    </span>
                    <h3 className="font-display mt-4 text-lg font-semibold tracking-tight text-ink">
                      {pillar.title}
                    </h3>
                    <p className="mt-2 text-sm leading-relaxed text-muted">{pillar.body}</p>
                  </div>
                </Reveal>
              );
            })}
          </div>
        </div>
      </section>

      {/* Final CTA */}
      <section className="relative pb-8 sm:pb-16">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <Reveal>
            <div className="relative overflow-hidden rounded-[2.5rem] border border-volt/20 bg-gradient-to-br from-volt/[0.14] via-night-900 to-night-950 px-6 py-14 text-center sm:px-12 sm:py-20">
              <div
                aria-hidden="true"
                className="bg-dots pointer-events-none absolute inset-0 opacity-40 [mask-image:radial-gradient(ellipse_at_center,black,transparent_70%)]"
              />
              <div
                aria-hidden="true"
                className="pointer-events-none absolute -bottom-32 left-1/2 size-[28rem] -translate-x-1/2 rounded-full bg-volt/10 blur-[100px]"
              />
              <Badge variant="volt" size="lg" className="relative">
                <Sparkles className="size-3" aria-hidden="true" /> Season 1
              </Badge>
              <h2 className="heading-display relative mx-auto mt-5 max-w-3xl text-4xl font-bold text-ink sm:text-6xl">
                Your campus. Your game.
                <br />
                <span className="text-gradient-volt">Your legacy.</span>
              </h2>
              <p className="relative mx-auto mt-5 max-w-xl text-base leading-relaxed text-muted sm:text-lg">
                Lock your slot, show up, submit evidence, climb the table. The Overall Champion is
                decided on the average across every game you enter.
              </p>
              <div className="relative mt-8 flex flex-col items-center justify-center gap-3 sm:flex-row">
                <Button asChild size="xl" variant="primary" className="shine-hover w-full sm:w-auto">
                  <Link href={registrationOpen ? "/register" : view ? `/seasons/${view.slug}` : "/seasons"}>
                    {registrationOpen ? "Register now" : view ? "Open the season hub" : "Browse seasons"}
                    <ArrowUpRight aria-hidden="true" />
                  </Link>
                </Button>
                <Button asChild size="xl" variant="secondary" className="w-full sm:w-auto">
                  <Link href="/rules">Competition rules</Link>
                </Button>
              </div>
            </div>
          </Reveal>
        </div>
      </section>
    </>
  );
}
