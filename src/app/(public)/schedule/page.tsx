import type { Metadata } from "next";
import { CalendarDays, Gamepad2 } from "lucide-react";
import Link from "next/link";
import { PageHero } from "@/components/public/page-hero";
import { getDb } from "@/db";
import { seasonGames } from "@/db/schema";
import { eq } from "drizzle-orm";
import { getFeaturedSeasonView } from "@/lib/seasons/page-data";
import { getGameMeta } from "@/lib/games/meta";
import { EmptyState } from "@/components/ui/feedback";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Schedule & Fixtures",
  description:
    "Official CEL fixtures, daily release times and match deadlines. Fixtures are released every evening at 8:00 PM WAT.",
};

export default async function SchedulePage() {
  const view = await getFeaturedSeasonView();
  const seasonId = view?.id ?? "";

  const db = await getDb();
  const gameRows = seasonId
    ? await db
        .select({ gameKey: seasonGames.gameKey, name: seasonGames.name, enabled: seasonGames.enabled })
        .from(seasonGames)
        .orderBy(seasonGames.sortOrder)
    : [];

  return (
    <>
      <PageHero
        eyebrow="Schedule"
        title={
          <>
            Fixtures drop every evening.
            <br />
            <span className="text-gradient-volt">Matches close at 22:00.</span>
          </>
        }
        description="Pick a game to see its match schedule and released fixtures."
      >
        <section className="mx-auto max-w-6xl space-y-10 px-4 py-12 sm:px-6 sm:py-16 lg:px-8">
          <p className="eyebrow text-sm">Select a game</p>
          <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {gameRows.length === 0 ? (
              <EmptyState
                icon={<CalendarDays className="size-5" aria-hidden="true" />}
                title="No games yet"
                description="Games are added during season setup."
              />
            ) : (
              gameRows.map((game) => {
                const meta = getGameMeta(game.gameKey, game.name);
                return (
                  <Link
                    key={game.gameKey}
                    href={`/schedule/${game.gameKey}`}
                    className="group block rounded-3xl border border-white/10 bg-night-900/40 p-5 hover:border-white/20 hover:bg-night-900/60 transition-colors"
                  >
                    <div className="flex items-center justify-between gap-3">
                      <div className="flex items-center gap-2.5">
                        <span
                          className="flex size-9 shrink-0 items-center justify-center rounded-2xl border border-white/10 bg-white/[0.04]"
                          style={{ color: meta.accentHex }}
                        >
                          <Gamepad2 className="size-5" aria-hidden="true" />
                        </span>
                        <div>
                          <h3 className="font-display text-lg font-semibold tracking-tight text-ink group-hover:text-volt transition-colors">
                            {meta.name}
                          </h3>
                          <p className="text-[0.64rem] text-muted uppercase tracking-[0.18em]">
                            {game.enabled ? "Enabled" : "Disabled"}
                          </p>
                        </div>
                      </div>
                      <span className="text-volt/80">Open →</span>
                    </div>
                  </Link>
                );
              })
            )}
          </div>
          <p className="mt-4 text-sm text-muted">
            Each game page shows its released fixtures with opponent names visible only once
            released. Match results appear after the fixture deadline.
          </p>
        </section>
      </PageHero>
    </>
  );
}
