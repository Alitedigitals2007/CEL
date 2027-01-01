import type { Metadata } from "next";
import { ListChecks } from "lucide-react";
import { desc, eq } from "drizzle-orm";
import { getDb } from "@/db";
import { requirePermissionPage } from "@/lib/auth/session";
import { resultSubmissions, fixtures } from "@/db/schema/competition";
import { EmptyState, Table, TableWrap, Td, Th } from "@/components/ui/feedback";
import { Button } from "@/components/ui/button";
import { approveResultAction, rejectResultAction } from "@/app/admin/competition-actions";

export const dynamic = "force-dynamic";

export const metadata: Metadata = { title: "Results Queue" };

export default async function AdminResultsPage() {
  await requirePermissionPage("results.review");
  const db = await getDb();
  const rows = await db
    .select({ submission: resultSubmissions, fixture: fixtures })
    .from(resultSubmissions)
    .innerJoin(fixtures, eq(resultSubmissions.fixtureId, fixtures.id))
    .orderBy(desc(resultSubmissions.submittedAt))
    .limit(100);

  return (
    <div className="space-y-7">
      <div>
        <p className="eyebrow">Competition</p>
        <h1 className="heading-display mt-2 text-3xl font-bold text-ink sm:text-4xl">Results Queue</h1>
        <p className="mt-2 max-w-2xl text-sm text-muted">
          Review submitted results, approve or reject them. Approved results become official.
        </p>
      </div>

      {rows.length === 0 ? (
        <EmptyState icon={<ListChecks className="size-5" aria-hidden="true" />} title="No submissions yet" />
      ) : (
        <TableWrap>
          <Table>
            <thead>
              <tr>
                <Th>Fixture</Th>
                <Th>Score</Th>
                <Th>Status</Th>
                <Th>Submitted</Th>
                <Th className="text-right">Actions</Th>
              </tr>
            </thead>
            <tbody>
              {rows.map(({ submission, fixture }) => (
                <tr key={submission.id} className="transition-colors hover:bg-white/[0.02]">
                  <Td className="text-xs text-muted">
                    {fixture.homeParticipantId ?? "—"} vs {fixture.awayParticipantId ?? "—"}
                  </Td>
                  <Td className="whitespace-nowrap font-display text-sm font-semibold tabular-nums">
                    {submission.homeScore} – {submission.awayScore}
                  </Td>
                  <Td className="text-xs">{submission.status}</Td>
                  <Td className="whitespace-nowrap text-xs text-muted">
                    {submission.submittedAt.toISOString().slice(0, 10)}
                  </Td>
                  <Td className="text-right">
                    <form
                      action={async () => {
                        "use server";
                        await approveResultAction({ submissionId: submission.id });
                      }}
                      className="inline"
                    >
                      <Button type="submit" variant="secondary" size="sm">Approve</Button>
                    </form>
                    <form
                      action={async () => {
                        "use server";
                        await rejectResultAction({ submissionId: submission.id, reason: "Rejected by admin" });
                      }}
                      className="inline"
                    >
                      <Button type="submit" variant="danger" size="sm">Reject</Button>
                    </form>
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
