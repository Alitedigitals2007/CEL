import type { Metadata } from "next";
import { Paperclip, ShieldAlert } from "lucide-react";
import { desc, eq, inArray } from "drizzle-orm";
import { getDb } from "@/db";
import { requirePermissionPage } from "@/lib/auth/session";
import { complaintEvidence, complaints, fixtures } from "@/db/schema/competition";
import { participants } from "@/db/schema";
import { EmptyState, Table, TableWrap, Td, Th } from "@/components/ui/feedback";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { resolveComplaintAction } from "@/app/admin/competition-actions";

export const dynamic = "force-dynamic";

export const metadata: Metadata = { title: "Complaints" };

export default async function AdminComplaintsPage() {
  await requirePermissionPage("complaints.manage");
  const db = await getDb();
  const rows = await db
    .select({ complaint: complaints, fixture: fixtures })
    .from(complaints)
    .innerJoin(fixtures, eq(complaints.fixtureId, fixtures.id))
    .orderBy(desc(complaints.createdAt))
    .limit(100);

  const complaintIds = rows.map((r) => r.complaint.id);
  const evidenceRows = complaintIds.length
    ? await db
        .select({
          complaintId: complaintEvidence.complaintId,
          fileRecordId: complaintEvidence.fileRecordId,
        })
        .from(complaintEvidence)
        .where(inArray(complaintEvidence.complaintId, complaintIds))
    : [];
  const evidenceByComplaint = new Map<string, string[]>();
  for (const row of evidenceRows) {
    const list = evidenceByComplaint.get(row.complaintId) ?? [];
    list.push(row.fileRecordId);
    evidenceByComplaint.set(row.complaintId, list);
  }

  const participantIds = [
    ...new Set(
      rows
        .flatMap(({ fixture, complaint }) => [
          fixture.homeParticipantId,
          fixture.awayParticipantId,
          complaint.raisedByParticipantId,
        ])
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
        <h1 className="heading-display mt-2 text-3xl font-bold text-ink sm:text-4xl">Complaints</h1>
        <p className="mt-2 max-w-2xl text-sm text-muted">
          Investigate and resolve player disputes and complaints. Review supporting evidence before resolving or voiding.
        </p>
      </div>

      {rows.length === 0 ? (
        <EmptyState icon={<ShieldAlert className="size-5" aria-hidden="true" />} title="No complaints yet" />
      ) : (
        <TableWrap>
          <Table>
            <thead>
              <tr>
                <Th>Fixture</Th>
                <Th>Raised by</Th>
                <Th>Category</Th>
                <Th>Explanation</Th>
                <Th>Evidence</Th>
                <Th>Status</Th>
                <Th>Created</Th>
                <Th className="text-right">Actions</Th>
              </tr>
            </thead>
            <tbody>
              {rows.map(({ complaint, fixture }) => {
                const homeName = fixture.homeParticipantId
                  ? names.get(fixture.homeParticipantId) ?? fixture.homeParticipantId
                  : "—";
                const awayName = fixture.awayParticipantId
                  ? names.get(fixture.awayParticipantId) ?? fixture.awayParticipantId
                  : "—";
                const evidence = evidenceByComplaint.get(complaint.id) ?? [];
                return (
                  <tr key={complaint.id} className="transition-colors hover:bg-white/[0.02]">
                    <Td className="text-xs">
                      <span className="font-medium text-ink">{homeName}</span>
                      <span className="text-faint"> vs </span>
                      <span className="font-medium text-ink">{awayName}</span>
                    </Td>
                    <Td className="text-xs text-muted">
                      {names.get(complaint.raisedByParticipantId) ?? complaint.raisedByParticipantId}
                    </Td>
                    <Td className="text-xs">{complaint.category.replaceAll("_", " ")}</Td>
                    <Td className="max-w-xs text-xs text-muted">{complaint.explanation}</Td>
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
                              <Paperclip className="size-3" aria-hidden="true" /> {index + 1}
                            </a>
                          ))}
                        </div>
                      )}
                    </Td>
                    <Td>
                      <Badge
                        variant={
                          complaint.status === "open"
                            ? "danger"
                            : complaint.status === "resolved"
                              ? "success"
                              : "outline"
                        }
                        size="sm"
                      >
                        {complaint.status}
                      </Badge>
                    </Td>
                    <Td className="whitespace-nowrap text-xs text-muted">
                      {complaint.createdAt.toISOString().slice(0, 10)}
                    </Td>
                    <Td className="text-right">
                      {complaint.status === "open" && (
                        <>
                          <form
                            action={async () => {
                              "use server";
                              await resolveComplaintAction({
                                complaintId: complaint.id,
                                resolution: "Complaint resolved — score adjustment applied.",
                                outcome: "approved",
                              });
                            }}
                            className="inline"
                          >
                            <Button type="submit" variant="secondary" size="sm">Resolve</Button>
                          </form>
                          <form
                            action={async () => {
                              "use server";
                              await resolveComplaintAction({
                                complaintId: complaint.id,
                                resolution: "Complaint dismissed — fixture voided.",
                                outcome: "void",
                              });
                            }}
                            className="inline"
                          >
                            <Button type="submit" variant="danger" size="sm">Void</Button>
                          </form>
                        </>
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
