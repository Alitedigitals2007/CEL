import type { Metadata } from "next";
import { ListChecks } from "lucide-react";
import { PageHero } from "@/components/public/page-hero";
import { getFeaturedSeasonView } from "@/lib/seasons/page-data";
import { listPublicOfficialResults } from "@/lib/seasons/public-competition";
import { EmptyState, Table, TableWrap, Td, Th } from "@/components/ui/feedback";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Official Results",
  description:
    "Official, approved CEL match results. Pending and disputed results are never shown publicly.",
};

export default async function ResultsPage() {
  const view = await getFeaturedSeasonView();
    const seasonId = view?.id ?? "";
  const results = seasonId ? await listPublicOfficialResults(seasonId) : [];

  return (
    <>
      <PageHero
        eyebrow="Results"
        title={
          <>
            Only official results.
            <br />
            <span className="text-gradient-volt">Nothing pending.</span>
          </>
        }
        description="Official, approved CEL match results. Pending and disputed results are never shown publicly."
      />
      <section className="mx-auto max-w-7xl space-y-10 px-4 py-12 sm:px-6 sm:py-16 lg:px-8">
        {results.length === 0 ? (
          <EmptyState
            icon={<ListChecks className="size-5" aria-hidden="true" />}
            title="No official results yet"
            description="Results appear once submissions are confirmed and approved."
          />
        ) : (
          <TableWrap>
            <Table>
              <thead>
                <tr>
                  <Th>Date</Th>
                  <Th>Home</Th>
                  <Th>Score</Th>
                  <Th>Away</Th>
                  <Th>Outcome</Th>
                </tr>
              </thead>
              <tbody>
                {results.map((r) => (
                  <tr key={r.fixtureId} className="transition-colors hover:bg-white/[0.02]">
                    <Td>{r.scheduledDate}</Td>
                    <Td className="truncate max-w-[20rem]">{r.homeName ?? "—"}</Td>
                    <Td className="font-display text-sm font-semibold tabular-nums text-center">
                      {r.homeScore} – {r.awayScore}
                    </Td>
                    <Td className="truncate max-w-[20rem]">{r.awayName ?? "—"}</Td>
                    <Td className="text-xs capitalize">{r.outcome}</Td>
                  </tr>
                ))}
              </tbody>
            </Table>
          </TableWrap>
        )}
      </section>
    </>
  );
}
