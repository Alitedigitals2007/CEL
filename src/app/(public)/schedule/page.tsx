import type { Metadata } from "next";
import { CalendarDays, Gamepad2 } from "lucide-react";
import { PageHero } from "@/components/public/page-hero";
import { getDb } from "@/db";
import { seasonGames } from "@/db/schema";
import { eq } from "drizzle-orm";
import { getFeaturedSeasonView } from "@/lib/seasons/page-data";
import { listPublicFixtures } from "@/lib/seasons/public-competition";
import { EmptyState, Table, TableWrap, Td, Th } from "@/components/ui/feedback";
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
            <TableWrap>
              <Table>
                <thead>
                  <tr>
                    <Th>Game</Th>
                    <Th>Date</Th>
                    <Th>Round</Th>
                    <Th>Home</Th>
                    <Th>Away</Th>
                    <Th>Status</Th>
                    <Th className="text-right">Result</Th>
                  </tr>
                </thead>
                <tbody>
                  {fixtures.map((f) => {
                    const meta = getGameMeta(f.gameKey, gameNameByKey.get(f.gameKey) ?? f.gameKey);
                    const Icon = meta.icon;
                    return (
                      <tr key={f.id} className="transition-colors hover:bg-white/[0.02]">
                        <Td className="flex items-center gap-2 whitespace-nowrap">
                          <span
                            className="flex size-8 shrink-0 items-center justify-center rounded-lg border border-white/10 bg-white/[0.04]"
                            style={{ color: meta.accentHex }}
                          >
                            <Icon className="size-4" aria-hidden="true" />
                          </span>
                          <span className="text-sm font-medium text-ink">{meta.name}</span>
                        </Td>
                        <Td className="whitespace-nowrap text-xs">{f.scheduledDate}</Td>
                        <Td className="text-xs text-muted">{f.stage}</Td>
                        <Td className="truncate max-w-[16rem]">{f.homeName ?? "—"}</Td>
                        <Td className="truncate max-w-[16rem]">{f.awayName ?? "—"}</Td>
                        <Td>
                          <Badge variant={fixtureStatusVariant(f.status)} size="sm">
                            {f.status.replaceAll("_", " ").toUpperCase()}
                          </Badge>
                        </Td>
                        <Td className="text-right">
                          {f.homeScore !== null ? (
                            <span className="font-mono text-xs">
                              {f.homeScore}-{f.awayScore}
                            </span>
                          ) : (
                            <span className="text-xs text-muted">Pending</span>
                          )}
                        </Td>
                      </tr>
                    );
                  })}
                </tbody>
              </Table>
            </TableWrap>
          )}
        </section>
      </PageHero>
    </>
  );
}
