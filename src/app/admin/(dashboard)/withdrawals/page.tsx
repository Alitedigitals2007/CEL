import type { Metadata } from "next";
import { UserMinus } from "lucide-react";
import { desc, eq } from "drizzle-orm";
import { getDb } from "@/db";
import { requirePermissionPage } from "@/lib/auth/session";
import { withdrawals, participants } from "@/db/schema";
import { EmptyState, Table, TableWrap, Td, Th } from "@/components/ui/feedback";
import { Button } from "@/components/ui/button";
import { decideWithdrawalAction } from "@/app/admin/competition-actions";

export const dynamic = "force-dynamic";

export const metadata: Metadata = { title: "Withdrawals" };

export default async function AdminWithdrawalsPage() {
  await requirePermissionPage("withdrawals.manage");
  const db = await getDb();
  const rows = await db
    .select({
      id: withdrawals.id,
      fullName: participants.fullName,
      reason: withdrawals.reason,
      status: withdrawals.status,
      createdAt: withdrawals.createdAt,
    })
    .from(withdrawals)
    .innerJoin(participants, eq(withdrawals.participantId, participants.id))
    .orderBy(desc(withdrawals.createdAt))
    .limit(100);

  return (
    <div className="space-y-7">
      <div>
        <p className="eyebrow">Competition</p>
        <h1 className="heading-display mt-2 text-3xl font-bold text-ink sm:text-4xl">Withdrawals</h1>
        <p className="mt-2 max-w-2xl text-sm text-muted">
          Approve or reject withdrawal requests. Approved withdrawals mark registrations and entries
          withdrawn.
        </p>
      </div>

      {rows.length === 0 ? (
        <EmptyState icon={<UserMinus className="size-5" aria-hidden="true" />} title="No withdrawal requests" />
      ) : (
        <TableWrap>
          <Table>
            <thead>
              <tr>
                <Th>Participant</Th>
                <Th>Reason</Th>
                <Th>Status</Th>
                <Th>Created</Th>
                <Th className="text-right">Actions</Th>
              </tr>
            </thead>
            <tbody>
              {rows.map((row) => (
                <tr key={row.id} className="transition-colors hover:bg-white/[0.02]">
                  <Td>{row.fullName}</Td>
                  <Td>{row.reason}</Td>
                  <Td>{row.status}</Td>
                  <Td className="whitespace-nowrap text-xs text-muted">
                    {row.createdAt.toISOString().slice(0, 10)}
                  </Td>
                  <Td className="text-right">
                    {row.status === "requested" ? (
                      <>
                        <form
                          action={async () => {
                            "use server";
                            await decideWithdrawalAction({
                              withdrawalId: row.id,
                              approve: true,
                              decisionNote: "Approved by admin",
                            });
                          }}
                          className="inline"
                        >
                          <Button type="submit" variant="secondary" size="sm">Approve</Button>
                        </form>
                        <form
                          action={async () => {
                            "use server";
                            await decideWithdrawalAction({
                              withdrawalId: row.id,
                              approve: false,
                              decisionNote: "Rejected by admin",
                            });
                          }}
                          className="inline"
                        >
                          <Button type="submit" variant="danger" size="sm">Reject</Button>
                        </form>
                      </>
                    ) : (
                      <span className="text-xs text-faint">Decided</span>
                    )}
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
