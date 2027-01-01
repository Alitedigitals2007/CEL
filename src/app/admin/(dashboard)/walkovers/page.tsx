import type { Metadata } from "next";
import { Layers } from "lucide-react";
import { desc, eq } from "drizzle-orm";
import { getDb } from "@/db";
import { requirePermissionPage } from "@/lib/auth/session";
import { walkoverDecisions, fixtures } from "@/db/schema/competition";
import { EmptyState, Table, TableWrap, Td, Th } from "@/components/ui/feedback";

export const dynamic = "force-dynamic";

export const metadata: Metadata = { title: "Walkovers" };

export default async function AdminWalkoversPage() {
  await requirePermissionPage("walkovers.manage");
  const db = await getDb();
  const rows = await db
    .select({
      id: walkoverDecisions.id,
      fixtureId: walkoverDecisions.fixtureId,
      beneficiaryParticipantId: walkoverDecisions.beneficiaryParticipantId,
      homeScore: walkoverDecisions.homeScore,
      awayScore: walkoverDecisions.awayScore,
      reason: walkoverDecisions.reason,
      createdAt: walkoverDecisions.createdAt,
    })
    .from(walkoverDecisions)
    .innerJoin(fixtures, eq(walkoverDecisions.fixtureId, fixtures.id))
    .orderBy(desc(walkoverDecisions.createdAt))
    .limit(100);

  return (
    <div className="space-y-7">
      <div>
        <p className="eyebrow">Competition</p>
        <h1 className="heading-display mt-2 text-3xl font-bold text-ink sm:text-4xl">Walkovers</h1>
        <p className="mt-2 max-w-2xl text-sm text-muted">
          Record walkover decisions when a participant fails to show or forfeits.
        </p>
      </div>

      {rows.length === 0 ? (
        <EmptyState icon={<Layers className="size-5" aria-hidden="true" />} title="No walkovers yet" />
      ) : (
        <TableWrap>
          <Table>
            <thead>
              <tr>
                <Th>Fixture</Th>
                <Th>Beneficiary</Th>
                <Th>Score</Th>
                <Th>Reason</Th>
                <Th>Created</Th>
              </tr>
            </thead>
            <tbody>
              {rows.map((row) => (
                <tr key={row.id} className="transition-colors hover:bg-white/[0.02]">
                  <Td>{row.fixtureId}</Td>
                  <Td>{row.beneficiaryParticipantId}</Td>
                  <Td>{row.homeScore} – {row.awayScore}</Td>
                  <Td>{row.reason}</Td>
                  <Td className="whitespace-nowrap text-xs text-muted">
                    {row.createdAt.toISOString().slice(0, 10)}
                  </Td>
                </tr>
              ))}
            </tbody>
          </Table>
        </TableWrap>
      )}
    </div>
  );
}
