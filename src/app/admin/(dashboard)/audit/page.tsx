import type { Metadata } from "next";
import { ScrollText } from "lucide-react";
import { requirePermissionPage } from "@/lib/auth/session";
import { listAuditLogs } from "@/lib/seasons/admin-queries";
import { Badge } from "@/components/ui/badge";
import { EmptyState, Table, TableWrap, Td, Th } from "@/components/ui/feedback";
import { formatDateTime } from "@/lib/datetime";

export const dynamic = "force-dynamic";

export const metadata: Metadata = { title: "Audit log" };

export default async function AuditLogPage() {
  await requirePermissionPage("audit.view");
  const logs = await listAuditLogs(150);

  return (
    <div className="space-y-7">
      <div>
        <p className="eyebrow">Accountability</p>
        <h1 className="heading-display mt-2 text-3xl font-bold text-ink sm:text-4xl">Audit log</h1>
        <p className="mt-2 max-w-2xl text-sm text-muted">
          Every important administrative action — sign-ins, season setup saves, status changes,
          publishing, draws, overrides and points adjustments — is recorded here with the actor,
          time and details.
        </p>
      </div>

      {logs.length === 0 ? (
        <EmptyState
          icon={<ScrollText className="size-5" aria-hidden="true" />}
          title="No audit entries yet"
          description="Actions will appear here as administrators use the console."
        />
      ) : (
        <TableWrap>
          <Table>
            <thead>
              <tr>
                <Th>When</Th>
                <Th>Administrator</Th>
                <Th>Action</Th>
                <Th>Summary</Th>
                <Th className="hidden lg:table-cell">Details</Th>
              </tr>
            </thead>
            <tbody>
              {logs.map((log) => (
                <tr key={log.id} className="transition-colors hover:bg-white/[0.02]">
                  <Td className="align-top text-xs whitespace-nowrap text-muted">
                    {formatDateTime(log.createdAt)}
                  </Td>
                  <Td className="align-top">
                    <span className="block text-sm font-medium text-ink">{log.adminName ?? "System"}</span>
                    {log.adminEmail && (
                      <span className="block text-xs text-faint">{log.adminEmail}</span>
                    )}
                  </Td>
                  <Td className="align-top">
                    <Badge variant="outline" className="font-mono text-[0.62rem] tracking-normal normal-case">
                      {log.action}
                    </Badge>
                  </Td>
                  <Td className="max-w-md align-top text-sm text-ink/90">{log.summary}</Td>
                  <Td className="hidden max-w-xs align-top lg:table-cell">
                    {log.metadata ? (
                      <code className="block max-h-24 overflow-y-auto rounded-lg bg-night-950/60 px-2 py-1.5 text-[0.66rem] leading-relaxed break-all whitespace-pre-wrap text-faint">
                        {JSON.stringify(log.metadata)}
                      </code>
                    ) : (
                      <span className="text-xs text-faint">—</span>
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
