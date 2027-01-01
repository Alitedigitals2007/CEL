import type { Metadata } from "next";
import { BarChart } from "lucide-react";
import { requirePermissionPage } from "@/lib/auth/session";
import { getPlatformReportCounts } from "@/lib/admin/admin-service";
import { ExportCountsButton } from "@/components/admin/admin-report-actions";
import { EmptyState, Table, TableWrap, Td, Th } from "@/components/ui/feedback";

export const dynamic = "force-dynamic";

export const metadata: Metadata = { title: "Reports" };

export default async function AdminReportsPage() {
  await requirePermissionPage("reports.view");
  const counts = await getPlatformReportCounts();

  const rows = [
    { label: "Seasons", value: counts.seasons },
    { label: "Published seasons", value: counts.publishedSeasons },
    { label: "Active registrations", value: counts.activeRegistrations },
    { label: "Pending payments", value: counts.pendingPayments },
    { label: "Successful payments", value: counts.successfulPayments },
    { label: "Active players", value: counts.activePlayers },
    { label: "Active game entries", value: counts.activeEntries },
    { label: "Published announcements", value: counts.publishedAnnouncements },
    { label: "Active administrators", value: counts.activeAdmins },
  ];

  return (
    <div className="space-y-7">
      <div>
        <p className="eyebrow">Insights</p>
        <h1 className="heading-display mt-2 text-3xl font-bold text-ink sm:text-4xl">Reports</h1>
        <p className="mt-2 max-w-2xl text-sm text-muted">
          Platform-level counts. Detailed competition reports depend on later phases.
        </p>
      </div>

      <div className="flex justify-end">
        <ExportCountsButton counts={counts as unknown as Record<string, number>} />
      </div>

      {rows.length === 0 ? (
        <EmptyState icon={<BarChart className="size-5" aria-hidden="true" />} title="No report data" />
      ) : (
        <TableWrap>
          <Table>
            <thead>
              <tr>
                <Th>Metric</Th>
                <Th className="text-right">Count</Th>
              </tr>
            </thead>
            <tbody>
              {rows.map((row) => (
                <tr key={row.label} className="transition-colors hover:bg-white/[0.02]">
                  <Td className="text-sm text-ink">{row.label}</Td>
                  <Td className="whitespace-nowrap text-right font-display text-lg font-bold tabular-nums">
                    {row.value}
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
