import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { CalendarDays, Gamepad2 } from "lucide-react";
import { PageHero } from "@/components/public/page-hero";
import { getDb } from "@/db";
import { seasonGames } from "@/db/schema";
import { eq } from "drizzle-orm";
import { getFeaturedSeasonView } from "@/lib/seasons/page-data";
import { listPublicFixtures } from "@/lib/seasons/public-competition";
import { EmptyState } from "@/components/ui/feedback";
import { Badge } from "@/components/ui/badge";
import { getGameMeta } from "@/lib/games/meta";

export const dynamic = "force-dynamic";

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

export async function generateMetadata({ params }: { params: Promise<{ gameKey: string }> }): Promise<Metadata> {
  const { gameKey } = await params;
  const meta = getGameMeta(gameKey);
  return {
    title: `${meta.name} Fixtures · CEL`,
    description: `${meta.name} competition fixtures and match schedule.`,
  };
}

export default async function GameSchedulePage({
  params,
}: {
  params: Promise<{ gameKey: string }>;
}) {
  const { gameKey } = await params;
  const meta = getGameMeta(gameKey);
  const view = await getFeaturedSeasonView();
  const seasonId = view?.id ?? "";

  const db = await getDb();
  const [gameRow] = seasonId
    ? await db
        .select({ gameKey: seasonGames.gameKey, name: seasonGames.name, enabled: seasonGames.enabled })
        .from(seasonGames)
        .where(eq(seasonGames.seasonId, seasonId))
    : [];

  if (!gameRow || gameRow.gameKey !== gameKey) notFound();

  const fixtures = seasonId
    ? await listPublicFixtures(seasonId).then((rows) => rows.filter((r) => r.gameKey === gameKey))
    : [];

  return (
    <>
      <PageHero
        eyebrow={`${meta.name} fixtures`}
        title={
          <>
            {meta.name}
            <br />
            <span className="text-gradient-volt">match schedule</span>
          </>
        }
        description={`${meta.name} competition fixtures, daily release times and match deadlines.`}
      >
        <section className="mx-auto max-w-4xl space-y-8 px-4 py-12 sm:px-6 sm:py-16 lg:px-8">
          <div className="flex items-center justify-between gap-3">
            <div>
              <p className="eyebrow">Fixtures</p>
              <h2 className="heading-display mt-2 text-2xl font-bold text-ink sm:text-3xl">
                {fixtures.length} fixture{fixtures.length !== 1 ? "s" : ""}
              </h2>
            </div>
            <span
              className="flex size-9 shrink-0 items-center justify-center rounded-2xl border border-white/10 bg-white/[0.04]"
              style={{ color: meta.accentHex }}
            >
              <Gamepad2 className="size-5" aria-hidden="true" />
            </span>
          </div>

          {fixtures.length === 0 ? (
            <EmptyState
              icon={<CalendarDays className="size-5" aria-hidden="true" />}
              title="No fixtures yet"
              description={`Fixtures for ${meta.name} are generated after groups are allocated and released on the competition schedule.`}
            />
          ) : (
            <div className="space-y-2">
              {fixtures.map((f) => {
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
                      <p className="mt-0.5 text-lg font-semibold text-ink leading-tight">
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
          )}
        </section>
      </PageHero>
    </>
  );
}
