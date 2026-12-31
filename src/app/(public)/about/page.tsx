import type { Metadata } from "next";
import Link from "next/link";
import { ArrowUpRight, Crown, Layers, ShieldCheck, Sparkles } from "lucide-react";
import { PageHero } from "@/components/public/page-hero";
import { Reveal } from "@/components/motion/reveal";
import { Button } from "@/components/ui/button";
import { CelMark } from "@/components/brand/cel-logo";

export const metadata: Metadata = {
  title: "About CEL",
  description:
    "Campus Esports League is a season-based, multi-game esports competition built for campus players — fair by design, premium by experience.",
};

const VALUES = [
  {
    icon: ShieldCheck,
    title: "Fair by design",
    body: "Every rule lives in the backend. Draws are random and persisted, results auto-approve on schedule, and every important admin action is audit-logged.",
  },
  {
    icon: Layers,
    title: "Seasons, not one-offs",
    body: "Each season is a complete, permanent record: games, groups, fixtures, results, brackets, champions and championship points — all preserved.",
  },
  {
    icon: Crown,
    title: "Built for multi-game competitors",
    body: "Enter two or more games and your average championship score decides the Overall Champion. Consistency across titles is rewarded.",
  },
  {
    icon: Sparkles,
    title: "A premium matchday experience",
    body: "Dark-first, fast and mobile-app-like. Follow fixtures, results, tables and brackets from your phone wherever you are.",
  },
];

export default function AboutPage() {
  return (
    <>
      <PageHero
        eyebrow="About the league"
        title={
          <>
            The frontend makes CEL exciting.
            <br />
            <span className="text-gradient-volt">The backend makes it fair.</span>
          </>
        }
        description="Campus Esports League is a season-based, multi-game esports competition built for campus players. We give every match a schedule, every result a fair process and every season a permanent home."
      />

      <section className="mx-auto max-w-7xl px-4 py-12 sm:px-6 sm:py-16 lg:px-8">
        <div className="grid gap-8 lg:grid-cols-[1.1fr_0.9fr] lg:items-start">
          <Reveal>
            <h2 className="heading-display text-3xl font-bold text-ink sm:text-4xl">
              Why CEL exists
            </h2>
            <div className="mt-5 space-y-4 text-base leading-relaxed text-muted">
              <p>
                Campus esports is full of talent and short on structure. Tournaments appear as
                one-off WhatsApp brackets, results get argued over, and when the weekend ends
                nothing remains. CEL changes that.
              </p>
              <p>
                Every season is run like a proper league: registration and verified payments, a
                group stage with daily fixture releases, an evidenced result process with automatic
                approval, a randomly drawn knockout bracket and a championship points system that
                rewards players who compete across multiple games.
              </p>
              <p>
                Behind the scenes, the backend owns every rule and calculation. Admin permissions are
                enforced server-side, payment verification is verified server-side, pending results
                never appear publicly, and important admin actions are recorded in an audit log.
              </p>
            </div>
            <div className="mt-7 flex flex-wrap gap-3">
              <Button asChild variant="primary">
                <Link href="/seasons">
                  Explore seasons <ArrowUpRight aria-hidden="true" />
                </Link>
              </Button>
              <Button asChild variant="secondary">
                <Link href="/rules">Read the rulebook</Link>
              </Button>
            </div>
          </Reveal>

          <Reveal delay={0.1}>
            <div className="panel-strong relative overflow-hidden rounded-[2rem] p-7">
              <div aria-hidden="true" className="pointer-events-none absolute -top-24 -right-20 size-72 rounded-full bg-brand/25 blur-[90px]" />
              <CelMark className="size-14" />
              <p className="eyebrow mt-6">What a season includes</p>
              <ul className="mt-4 space-y-3 text-sm text-ink/85">
                {[
                  "4 games — eFootball, Dream League Soccer, CODM and Free Fire",
                  "30 player slots per game, 4 groups per game",
                  "20-day group stage + 10-day knockout stage",
                  "Daily fixture release at 8:00 PM, evidence deadline at 10:00 PM",
                  "Automatic result approval at 10:00 PM unless a complaint is filed",
                  "Overall Score = total championship points ÷ games entered (min. 2 games)",
                ].map((line) => (
                  <li key={line} className="flex items-start gap-3">
                    <span aria-hidden="true" className="mt-2 size-1.5 shrink-0 rounded-full bg-volt" />
                    {line}
                  </li>
                ))}
              </ul>
            </div>
          </Reveal>
        </div>

        <div className="mt-14 grid gap-4 sm:grid-cols-2">
          {VALUES.map((value, index) => {
            const Icon = value.icon;
            return (
              <Reveal key={value.title} delay={index * 0.05}>
                <div className="panel h-full rounded-3xl p-6">
                  <span className="flex size-11 items-center justify-center rounded-2xl border border-line bg-white/[0.04] text-volt">
                    <Icon className="size-5" aria-hidden="true" />
                  </span>
                  <h3 className="font-display mt-4 text-xl font-semibold tracking-tight text-ink">
                    {value.title}
                  </h3>
                  <p className="mt-2 text-sm leading-relaxed text-muted">{value.body}</p>
                </div>
              </Reveal>
            );
          })}
        </div>
      </section>
    </>
  );
}
