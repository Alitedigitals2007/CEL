import type { Metadata } from "next";
import { ShieldAlert } from "lucide-react";
import { desc, eq } from "drizzle-orm";
import { getDb } from "@/db";
import { requirePermissionPage } from "@/lib/auth/session";
import { complaints, fixtures } from "@/db/schema/competition";
import { EmptyState, Table, TableWrap, Td, Th } from "@/components/ui/feedback";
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

  return (
    <div className="space-y-7">
      <div>
        <p className="eyebrow">Competition</p>
        <h1 className="heading-display mt-2 text-3xl font-bold text-ink sm:text-4xl">Complaints</h1>
        <p className="mt-2 max-w-2xl text-sm text-muted">
          Investigate and resolve player disputes and complaints. Mark as resolved or void.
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
                <Th>Category</Th>
                <Th>Status</Th>
                <Th>Created</Th>
                <Th className="text-right">Actions</Th>
              </tr>
            </thead>
            <tbody>
              {rows.map(({ complaint, fixture }) => (
                <tr key={complaint.id} className="transition-colors hover:bg-white/[0.02]">
                  <Td>
                    {fixture.homeParticipantId ?? "—"} vs {fixture.awayParticipantId ?? "—"}
                  </Td>
                  <Td className="text-xs">{complaint.category}</Td>
                  <Td className="text-xs">
                    {complaint.status}
                    {complaint.status === "open" && <span className="text-danger">open</span>}
                    {complaint.status === "resolved" && <span className="text-success">resolved</span>}
                  </Td>
                  <Td className="text-xs text-muted">
                    {complaint.createdAt.toISOString().slice(0, 10)}
                  </Td>
                  <Td className="text-right">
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
