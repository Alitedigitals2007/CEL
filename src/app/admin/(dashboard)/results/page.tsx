import type { Metadata } from "next";
import { ListChecks, Paperclip } from "lucide-react";
import { desc, eq, inArray } from "drizzle-orm";
import { getDb } from "@/db";
import { requirePermissionPage } from "@/lib/auth/session";
import { resultEvidence, resultSubmissions, fixtures } from "@/db/schema/competition";
import { participants } from "@/db/schema";
import { EmptyState, Table, TableWrap, Td, Th } from "@/components/ui/feedback";
import { Badge } from "@/components/ui/badge";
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

  const submissionIds = rows.map((r) => r.submission.id);
  const evidenceRows = submissionIds.length
    ? await db
        .select({
          submissionId: resultEvidence.resultSubmissionId,
          fileRecordId: resultEvidence.fileRecordId,
        })
        .from(resultEvidence)
        .where(inArray(resultEvidence.resultSubmissionId, submissionIds))
    : [];
  const evidenceBySubmission = new Map<string, string[]>();
  for (const row of evidenceRows) {
    const list = evidenceBySubmission.get(row.submissionId) ?? [];
    list.push(row.fileRecordId);
    evidenceBySubmission.set(row.submissionId, list);
  }

  const participantIds = [
    ...new Set(
      rows
        .flatMap(({ fixture }) => [fixture.homeParticipantId, fixture.awayParticipantId])
        .filter((v): v is string => Boolean(v)),
    ),
  ];
  const nameRows = participantIds.length
    ? await db
        .select({ id: participants.id, fullName: participants.fullName })
        .from(participants)
        .where(inArray(participants.id, participantIds))
    : [];
  const names = new Map(nameRows.map((r) => [r.id, r.fullName]));

  return (
    <div className="space-y-7">
      <div>
        <p className="eyebrow">Competition</p>
        <h1 className="heading-display mt-2 text-3xl font-bold text-ink sm:text-4xl">Results Queue</h1>
        <p className="mt-2 max-w-2xl text-sm text-muted">
          Review submitted results, evidence, approve or reject them. Approved results become official.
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
                <Th>Evidence</Th>
                <Th>Submitted</Th>
                <Th className="text-right">Actions</Th>
              </tr>
            </thead>
            <tbody>
              {rows.map(({ submission, fixture }) => {
                const homeName = fixture.homeParticipantId
                  ? names.get(fixture.homeParticipantId) ?? fixture.homeParticipantId
                  : "—";
                const awayName = fixture.awayParticipantId
                  ? names.get(fixture.awayParticipantId) ?? fixture.awayParticipantId
                  : "—";
                const evidence = evidenceBySubmission.get(submission.id) ?? [];
                const pending = submission.status === "pending";
                return (
                  <tr key={submission.id} className="transition-colors hover:bg-white/[0.02]">
                    <Td className="text-xs">
                      <span className="font-medium text-ink">{homeName}</span>
                      <span className="text-faint"> vs </span>
                      <span className="font-medium text-ink">{awayName}</span>
                      {fixture.scheduledDate && (
                        <p className="mt-0.5 text-[0.68rem] text-faint">{fixture.scheduledDate}</p>
                      )}
                    </Td>
                    <Td className="whitespace-nowrap font-display text-sm font-semibold tabular-nums">
                      {submission.homeScore} – {submission.awayScore}
                    </Td>
                    <Td>
                      <Badge variant={pending ? "warning" : "outline"} size="sm">
                        {submission.status.replaceAll("_", " ")}
                      </Badge>
                    </Td>
                    <Td>
                      {evidence.length === 0 ? (
                        <span className="text-xs text-faint">None</span>
                      ) : (
                        <div className="flex flex-wrap gap-1.5">
                          {evidence.map((fileId, index) => (
                            <a
                              key={fileId}
                              href={`/api/evidence/${fileId}`}
                              target="_blank"
                              rel="noreferrer"
                              className="inline-flex items-center gap-1 rounded-md border border-line bg-white/[0.04] px-2 py-1 text-[0.68rem] text-volt hover:underline"
                            >
                              <Paperclip className="size-3" aria-hidden="true" /> Evidence {index + 1}
                            </a>
                          ))}
                        </div>
                      )}
                    </Td>
                    <Td className="whitespace-nowrap text-xs text-muted">
                      {submission.submittedAt.toISOString().slice(0, 10)}
                    </Td>
                    <Td className="text-right">
                      {pending && (
                        <>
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
                        </>
                      )}
                      {submission.status === "disputed" && (
                        <form
                          action={async () => {
                            "use server";
                            await approveResultAction({ submissionId: submission.id });
                          }}
                          className="inline"
                        >
                          <Button type="submit" variant="secondary" size="sm">Approve as official</Button>
                        </form>
                      )}
                    </Td>
                  </tr>
                );
              })}
            </tbody>
          </Table>
        </TableWrap>
      )}
    </div>
  );
}
