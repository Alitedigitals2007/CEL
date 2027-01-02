import type { Metadata } from "next";
import { ListOrdered } from "lucide-react";
import { PageHero } from "@/components/public/page-hero";
import { getFeaturedSeasonView } from "@/lib/seasons/page-data";
import { computePublicStandings } from "@/lib/seasons/public-competition";
import { EmptyState, Table, TableWrap, Td, Th } from "@/components/ui/feedback";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Group Standings",
  description: "Group tables for every game in the current CEL season, calculated server-side from official results.",
};

export default async function StandingsPage() {
  const view = await getFeaturedSeasonView();
  const seasonId = view?.id ?? "";
  const standings = seasonId ? await computePublicStandings(seasonId) : [];

  const byGame = new Map<string, typeof standings>();
  for (const s of standings) {
    const list = byGame.get(s.gameKey) ?? [];
    list.push(s);
    byGame.set(s.gameKey, list);
  }

  return (
    <>
      <PageHero
        eyebrow="Standings"
        title={
          <>
            Four groups per game.
            <br />
            <span className="text-gradient-volt">Top finishers advance.</span>
          </>
        }
        description="Group tables are calculated by the backend from official results only — wins, draws, losses, score difference and points, with head-to-head tie-breakers."
      />

      <section className="mx-auto max-w-7xl space-y-12 px-4 py-12 sm:px-6 sm:py-16 lg:px-8">
        {standings.length === 0 ? (
          <EmptyState
            icon={<ListOrdered className="size-5" aria-hidden="true" />}
            title="Standings appear once the group stage begins"
            description="After registration closes, confirmed and paid participants are drawn randomly into groups for each game. The draw is persisted server-side and cannot be manually reshuffled."
          />
        ) : (
          byGame.size > 0 &&
          [...byGame.entries()].map(([gameKey, groups]) => (
            <div key={gameKey} className="space-y-8">
              <h2 className="heading-display text-2xl font-bold text-ink sm:text-3xl">{gameKey}</h2>
              <div className="grid grid-cols-[repeat(1,minmax(0,1fr))] gap-6 lg:grid-cols-2">
                {groups.map((group) => (
                  <div key={group.groupName} className="panel min-w-0 rounded-3xl p-5">
                    <p className="mb-3 font-display text-lg font-semibold text-ink">{group.groupName}</p>
                    <TableWrap>
                      <Table>
                        <thead>
                          <tr>
                            <Th>#</Th>
                            <Th>Player</Th>
                            <Th>P</Th>
                            <Th>W</Th>
                            <Th>D</Th>
                            <Th>L</Th>
                            <Th>GD</Th>
                            <Th>Pts</Th>
                          </tr>
                        </thead>
                        <tbody>
                          {group.rows.map((row, index) => (
                            <tr key={row.participantId} className="transition-colors hover:bg-white/[0.02]">
                              <Td>{index + 1}</Td>
                              <Td className="truncate max-w-[12rem] text-sm font-medium text-ink">{row.fullName}</Td>
                              <Td className="text-xs">{row.played}</Td>
                              <Td className="text-xs">{row.won}</Td>
                              <Td className="text-xs">{row.drawn}</Td>
                              <Td className="text-xs">{row.lost}</Td>
                              <Td className="text-xs">{row.scoreDiff > 0 ? `+${row.scoreDiff}` : row.scoreDiff}</Td>
                              <Td className="font-display text-sm font-bold">{row.points}</Td>
                            </tr>
                          ))}
                        </tbody>
                      </Table>
                    </TableWrap>
                  </div>
                ))}
              </div>
            </div>
          ))
        )}
      </section>
    </>
  );
}
