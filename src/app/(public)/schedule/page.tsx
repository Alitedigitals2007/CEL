import type { Metadata } from "next";
import { CalendarDays, Gamepad2 } from "lucide-react";
import { PageHero } from "@/components/public/page-hero";
import { getDb } from "@/db";
import { seasonGames } from "@/db/schema";
import { eq } from "drizzle-orm";
import { getFeaturedSeasonView } from "@/lib/seasons/page-data";
import { listPublicFixtures } from "@/lib/seasons/public-competition";
import { EmptyState, TableWrap } from "@/components/ui/feedback";
import { Badge } from "@/components/ui/badge";
import { getGameMeta } from "@/lib/games/meta";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Schedule & Fixtures",
  description:
    "Official CEL fixtures, daily release times and match deadlines. Fixtures are released every evening at 8:00 PM WAT.",
};

function fixtureStatusVariant(status: string) {
  switch (status) {
    case "scheduled":
      return "outline";
    case "released":
      return "brand";
    case "awaiting_result":
    case "result_submitted":
      return "warning";
    case "disputed":
      return "danger";
    case "approved":
      return "success";
    case "walkover":
      return "volt";
    case "void":
      return "default";
    case "cancelled":
      return "danger";
    default:
      return "outline";
  }
}

export default async function SchedulePage() {
  const view = await getFeaturedSeasonView();
  const seasonId = view?.id ?? "";
  const fixtures = seasonId ? await listPublicFixtures(seasonId) : [];

  const db = await getDb();
  const gameRows = seasonId
    ? await db
        .select({ gameKey: seasonGames.gameKey, name: seasonGames.name })
        .from(seasonGames)
        .where(eq(seasonGames.seasonId, seasonId))
    : [];
  const gameNameByKey = new Map(gameRows.map((g) => [g.gameKey, g.name]));

  // Group fixtures by game key.
  const byGame = new Map<string, typeof fixtures>();
  for (const f of fixtures) {
    const list = byGame.get(f.gameKey) ?? [];
    list.push(f);
    byGame.set(f.gameKey, list);
  }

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
        description="Official CEL fixtures, daily release times and match deadlines."
      >
        <section className="mx-auto max-w-7xl space-y-10 px-4 py-12 sm:px-6 sm:py-16 lg:px-8">
          {fixtures.length === 0 ? (
            <EmptyState
              icon={<CalendarDays className="size-5" aria-hidden="true" />}
              title="No fixtures yet"
              description="Fixtures are generated after groups are allocated and released on the competition schedule."
            />
          ) : (
            <>
              <div className="flex items-center justify-between gap-3">
                <p className="eyebrow">Fixtures by game</p>
                <span className="text-xs font-semibold text-muted uppercase tracking-[0.2em]">
                  {fixtures.length} fixtures
                </span>
              </div>
              <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
                {[...byGame.entries()].map(([gameKey, rows]) => {
                  const meta = getGameMeta(
                    gameKey,
                    gameNameByKey.get(gameKey) ?? gameKey,
                  );
                  const Icon = meta.icon;
                  return (
                    <article
                      key={gameKey}
                      className="panel rounded-3xl p-5 sm:p-6 overflow-hidden"
                    >
                      <div className="mb-4 flex items-center gap-2.5">
                        <span
                          className="flex size-9 shrink-0 items-center justify-center rounded-2xl border border-white/10 bg-white/[0.04]"
                          style={{ color: meta.accentHex }}
                        >
                          <Icon className="size-5" aria-hidden="true" />
                        </span>
                        <div>
                          <h3 className="font-display text-lg font-semibold tracking-tight text-ink">
                            {meta.name}
                          </h3>
                          <p className="text-[0.64rem] text-muted uppercase tracking-[0.18em]">
                            {rows.length} fixture{rows.length !== 1 ? "s" : ""}
                          </p>
                        </div>
                      </div>
                      <div className="space-y-2">
                        {rows.map((f) => {
                          const released = f.status !== "scheduled";
                          return (
                            <div
                              key={f.id}
                              className="flex items-center justify-between gap-3 rounded-xl border border-white/10 bg-night-900/40 p-3 hover:border-white/20 transition-colors"
                            >
                              <div className="min-w-0 flex-1">
                                <div className="flex items-center gap-2">
                                  <span className="text-[0.68rem] font-semibold tracking-[0.12em] text-faint uppercase">
                                    {f.stage}
                                  </span>
                                  <Badge variant={fixtureStatusVariant(f.status)} size="sm">
                                    {f.status.replaceAll("_", " ").toUpperCase()}
                                  </Badge>
                                </div>
                                <p className="mt-0.5 truncate text-lg font-semibold text-ink">
                                  {f.homeName ?? "TBD"} vs {f.awayName ?? "TBD"}
                                </p>
                              </div>
                              <div className="flex flex-col items-end gap-1">
                                <span className="text-[0.66rem] font-mono text-faint">
                                  {f.scheduledDate}
                                </span>
                                <span className="font-mono text-sm tabular-nums text-ink">
                                  {f.homeScore !== null ? `${f.homeScore}-${f.awayScore}` : "—"}
                                </span>
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    </article>
                  );
                })}
              </div>
            </>
          )}
        </section>
      </PageHero>
    </>
  );
}
