import type { Metadata } from "next";
import Link from "next/link";
import { ArrowUpRight, Check } from "lucide-react";
import { PageHero } from "@/components/public/page-hero";
import { Reveal } from "@/components/motion/reveal";
import { Badge } from "@/components/ui/badge";
import { getGameMeta } from "@/lib/games/meta";
import { getFeaturedSeasonView } from "@/lib/seasons/page-data";
import { formatNaira } from "@/lib/utils";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Games",
  description:
    "The CEL game lineup — eFootball, Dream League Soccer, Call of Duty Mobile and Free Fire — with formats, entry fees and elimination rules.",
};

const DEFAULT_GAMES = [
  {
    key: "efootball",
    name: "eFootball",
    format: "1v1 · Single match",
    rule: "One match decides the tie. If scores are level at full time, extra time and penalties decide the winner using in-game settings.",
    scoring: "1 point for a win, 0 for a loss. Group standings ordered by points, then head-to-head, then score difference.",
  },
  {
    key: "dls",
    name: "Dream League Soccer",
    format: "1v1 · Single match",
    rule: "Standard DLS match with 6-minute halves (or current league default). Screenshot of the final score screen is required.",
    scoring: "1 point for a win, 0 for a loss. Group standings ordered by points, then head-to-head, then score difference.",
  },
  {
    key: "codm",
    name: "Call of Duty Mobile",
    format: "1v1 · Best of 5 rounds",
    rule: "Multiplayer 1v1 Search & Destroy or Kill Confirmed per league setting. First to 3 round wins takes the match.",
    scoring: "Round-by-round score must be evidenced. Disconnections are replayed per the disconnection policy.",
  },
  {
    key: "freefire",
    name: "Free Fire",
    format: "1v1 · First to 3 rounds",
    rule: "Custom room 1v1 with league-specified mode. First player to 3 round wins takes the match; garena username is used for invitations.",
    scoring: "Round-by-round score must be evidenced. Third-party tools or emulators are prohibited on mobile-only rounds.",
  },
];

export default async function GamesPage() {
  const view = await getFeaturedSeasonView();
  const seasonGames = view?.games.filter((g) => g.enabled) ?? [];
  const games = seasonGames.length > 0 ? seasonGames : null;

  return (
    <>
      <PageHero
        eyebrow="The lineup"
        title={
          <>
            Four games.
            <br />
            <span className="text-gradient-volt">Four paths to glory.</span>
          </>
        }
        description="Every CEL season features football, shooter and battle royale titles. Play one, or play them all — the Overall Championship rewards those who compete across multiple games."
      />

      <section className="mx-auto max-w-7xl px-4 py-12 sm:px-6 sm:py-16 lg:px-8">
        <div className="space-y-5">
          {DEFAULT_GAMES.map((fallback, index) => {
            const seasonGame = games?.find((g) => g.gameKey === fallback.key);
            const name = seasonGame?.name ?? fallback.name;
            const meta = getGameMeta(fallback.key, name);
            const Icon = meta.icon;
            const format = seasonGame?.matchFormat ?? fallback.format;

            return (
              <Reveal key={fallback.key} delay={index * 0.05}>
                <article className="panel relative overflow-hidden rounded-[2rem] p-6 sm:p-8">
                  <div
                    aria-hidden="true"
                    className={`pointer-events-none absolute inset-y-0 right-0 w-2/3 bg-gradient-to-l ${meta.artClass} opacity-60`}
                  />
                  <span
                    aria-hidden="true"
                    className="font-display pointer-events-none absolute -right-3 -bottom-10 text-[11rem] leading-none font-bold text-white/[0.045]"
                  >
                    {meta.glyph}
                  </span>

                  <div className="relative grid gap-8 lg:grid-cols-[1fr_1.1fr] lg:items-center">
                    <div>
                      <div className="flex items-center gap-3">
                        <span
                          className="flex size-12 items-center justify-center rounded-2xl border border-white/15 bg-night-950/50"
                          style={{ color: meta.accentHex }}
                        >
                          <Icon className="size-5.5" aria-hidden="true" />
                        </span>
                        <div>
                          <p className="text-[0.62rem] font-semibold tracking-[0.18em] text-faint uppercase">
                            Game {String(index + 1).padStart(2, "0")}
                          </p>
                          <h2 className="font-display text-2xl font-bold tracking-tight text-ink sm:text-3xl">
                            {meta.name}
                          </h2>
                        </div>
                      </div>
                      <p className="mt-4 max-w-lg text-sm leading-relaxed text-muted">{fallback.rule}</p>
                      <div className="mt-5 flex flex-wrap gap-2">
                        <Badge variant="brand">{format}</Badge>
                        {seasonGame ? (
                          <>
                            <Badge variant="outline">{formatNaira(seasonGame.feeKobo)} entry</Badge>
                            <Badge variant="outline">{seasonGame.capacity} slots</Badge>
                            {seasonGame.entries > 0 && (
                              <Badge variant="volt">{seasonGame.entries} registered</Badge>
                            )}
                          </>
                        ) : (
                          <Badge variant="outline">Fee &amp; slots announced with the season</Badge>
                        )}
                      </div>
                    </div>

                    <div className="relative rounded-2xl border border-line bg-night-950/55 p-5 sm:p-6">
                      <p className="text-[0.64rem] font-semibold tracking-[0.18em] text-faint uppercase">
                        Competition format
                      </p>
                      <ul className="mt-4 space-y-3 text-sm leading-relaxed text-ink/85">
                        <li className="flex items-start gap-2.5">
                          <Check className="mt-0.5 size-4 shrink-0 text-volt" aria-hidden="true" />
                          {seasonGame
                            ? `${seasonGame.capacity} player slots · single round-robin groups, then the top finishers advance to the knockout bracket.`
                            : "Single round-robin groups, then the top finishers advance to the knockout bracket. Slot caps are announced with the season."}
                        </li>
                        <li className="flex items-start gap-2.5">
                          <Check className="mt-0.5 size-4 shrink-0 text-volt" aria-hidden="true" />
                          Single-elimination knockout bracket drawn randomly by the backend.
                        </li>
                        <li className="flex items-start gap-2.5">
                          <Check className="mt-0.5 size-4 shrink-0 text-volt" aria-hidden="true" />
                          {fallback.scoring}
                        </li>
                        <li className="flex items-start gap-2.5">
                          <Check className="mt-0.5 size-4 shrink-0 text-volt" aria-hidden="true" />
                          Knockout placement earns championship points toward the Overall crown.
                        </li>
                      </ul>
                    </div>
                  </div>
                </article>
              </Reveal>
            );
          })}
        </div>

        <div className="mt-10 flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-line bg-white/[0.02] px-6 py-5">
          <p className="text-sm text-muted">
            Rules can be adjusted per season by the Competition Manager during setup.
          </p>
          <Link
            href="/rules"
            className="inline-flex items-center gap-1.5 text-sm font-semibold text-volt hover:underline"
          >
            Read the full rules <ArrowUpRight className="size-4" aria-hidden="true" />
          </Link>
        </div>
      </section>
    </>
  );
}
