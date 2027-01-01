import type { Metadata } from "next";
import { CalendarDays } from "lucide-react";
import { PageHero } from "@/components/public/page-hero";
import { getFeaturedSeasonView } from "@/lib/seasons/page-data";
import { listPublicFixtures } from "@/lib/seasons/public-competition";
import { EmptyState, Table, TableWrap, Td, Th } from "@/components/ui/feedback";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Schedule & Fixtures",
  description:
    "Official CEL fixtures, daily release times and match deadlines. Fixtures are released every evening at 8:00 PM WAT.",
};

export default async function SchedulePage() {
  const view = await getFeaturedSeasonView();
  const seasonId = view?.id ?? "";
  const fixtures = seasonId ? await listPublicFixtures(seasonId) : [];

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
                    <Th>Date</Th>
                    <Th>Home</Th>
                    <Th>Away</Th>
                    <Th>Status</Th>
                    <Th className="text-right">Result</Th>
                  </tr>
                </thead>
                <tbody>
                  {fixtures.map((f) => (
                    <tr key={f.id} className="transition-colors hover:bg-white/[0.02]">
                      <Td>{f.scheduledDate}</Td>
                      <Td className="truncate max-w-[20rem]">{f.homeName ?? "—"}</Td>
                      <Td className="truncate max-w-[20rem]">{f.awayName ?? "—"}</Td>
                      <Td className="text-xs font-mono">{f.status}</Td>
                      <Td className="text-right">{f.homeScore !== null ? `${f.homeScore}-${f.awayScore}` : "Pending"}</Td>
                    </tr>
                  ))}
                </tbody>
              </Table>
            </TableWrap>
          )}
        </section>
      </PageHero>
    </>
  );
}
