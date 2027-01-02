import type { Metadata } from "next";
import Link from "next/link";
import { ArrowUpRight, CreditCard } from "lucide-react";
import { requirePermissionPage } from "@/lib/auth/session";
import {
  listAdminPayments,
  listWebhookEvents,
} from "@/lib/registration/admin-service";
import {
  AdminVerifyPaymentButton,
  MarkPaymentFailedButton,
  MarkPaymentPaidButton,
  RefundPaymentButton,
} from "@/components/admin/registration-admin-actions";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { EmptyState, Table, TableWrap, Td, Th } from "@/components/ui/feedback";
import { formatDateTime } from "@/lib/datetime";
import { formatNaira } from "@/lib/utils";

export const dynamic = "force-dynamic";

export const metadata: Metadata = { title: "Payments" };

const PAYMENT_STATUS_META: Record<
  string,
  { label: string; variant: "success" | "warning" | "danger" | "outline" }
> = {
  initialized: { label: "Initialized", variant: "outline" },
  pending: { label: "Pending", variant: "warning" },
  success: { label: "Success", variant: "success" },
  failed: { label: "Failed", variant: "danger" },
  abandoned: { label: "Abandoned", variant: "danger" },
  reversed: { label: "Reversed", variant: "danger" },
};

export default async function AdminPaymentsPage({
  searchParams,
}: {
  searchParams: Promise<{ seasonId?: string; status?: string; search?: string }>;
}) {
  await requirePermissionPage("payments.manage");
  const { seasonId, status, search } = await searchParams;
  const rows = await listAdminPayments({
    seasonId: seasonId || undefined,
    status: status || undefined,
    search: search || undefined,
  });
  const webhooks = await listWebhookEvents(10);

  return (
    <div className="space-y-7">
      <div>
        <p className="eyebrow">Money</p>
        <h1 className="heading-display mt-2 text-3xl font-bold text-ink sm:text-4xl">Payments</h1>
        <p className="mt-2 max-w-2xl text-sm text-muted">
          Every Paystack transaction, webhook event and manual reconciliation. Amounts are compared
          server-side before a registration is activated.
        </p>
      </div>

      <form method="get" className="grid gap-4 rounded-2xl border border-line bg-white/[0.02] p-4 sm:grid-cols-4">
        <div>
          <label htmlFor="payment-status" className="mb-1.5 block text-[0.8rem] font-medium text-ink/90">
            Status
          </label>
          <select
            id="payment-status"
            name="status"
            defaultValue={status ?? ""}
            className="w-full rounded-xl border border-line-strong bg-night-900/70 px-3.5 py-2.5 text-sm text-ink"
          >
            <option value="">All statuses</option>
            {Object.entries(PAYMENT_STATUS_META).map(([key, meta]) => (
              <option key={key} value={key}>{meta.label}</option>
            ))}
          </select>
        </div>
        <div className="sm:col-span-3">
          <label htmlFor="payment-search" className="mb-1.5 block text-[0.8rem] font-medium text-ink/90">
            Search
          </label>
          <input
            id="payment-search"
            name="search"
            type="search"
            defaultValue={search ?? ""}
            placeholder="Reference, player name, email or CEL Player ID…"
            className="w-full rounded-xl border border-line-strong bg-night-900/70 px-3.5 py-2.5 text-sm text-ink"
          />
        </div>
        <div className="flex items-end sm:col-span-4">
          <Button type="submit" variant="secondary" size="md">Filter</Button>
        </div>
      </form>

      {rows.length === 0 ? (
        <EmptyState
          icon={<CreditCard className="size-5" aria-hidden="true" />}
          title="No payments found"
          description="Payments appear as players start checkout. Try a different status or search term."
        />
      ) : (
        <TableWrap>
          <Table>
            <thead>
              <tr>
                <Th>When</Th>
                <Th>Reference</Th>
                <Th>Player</Th>
                <Th>Season</Th>
                <Th className="text-right">Amount</Th>
                <Th>Status</Th>
                <Th>Channel</Th>
                <Th>Paid</Th>
                <Th className="text-right">Actions</Th>
              </tr>
            </thead>
            <tbody>
              {rows.map((row) => {
                const meta = PAYMENT_STATUS_META[row.status] ?? {
                  label: row.status,
                  variant: "outline" as const,
                };
                const actionable =
                  row.status === "initialized" || row.status === "pending";
                return (
                  <tr key={row.id} className="transition-colors hover:bg-white/[0.02]">
                    <Td className="whitespace-nowrap text-xs text-muted">{formatDateTime(row.createdAt)}</Td>
                    <Td>
                      <code className="text-[0.68rem] text-faint">{row.reference}</code>
                    </Td>
                    <Td>
                      <div className="min-w-0">
                        <p className="truncate text-sm font-medium text-ink">{row.participantName}</p>
                        <p className="truncate text-xs text-faint">{row.participantEmail}</p>
                      </div>
                    </Td>
                    <Td className="whitespace-nowrap text-xs text-muted">{row.seasonName}</Td>
                    <Td className="whitespace-nowrap text-right font-display text-sm font-semibold tabular-nums">
                      {formatNaira(row.amountKobo)} {row.currency}
                    </Td>
                    <Td>
                      <Badge variant={meta.variant} size="sm">{meta.label}</Badge>
                    </Td>
                    <Td className="whitespace-nowrap text-xs text-muted">{row.channel ?? "—"}</Td>
                    <Td className="whitespace-nowrap text-xs text-muted">
                      {row.paidAt ? formatDateTime(row.paidAt) : "—"}
                    </Td>
                    <Td className="text-right">
                      <div className="flex flex-wrap justify-end gap-2">
                        {actionable && (
                          <>
                            <AdminVerifyPaymentButton reference={row.reference} />
                            <MarkPaymentPaidButton reference={row.reference} />
                          </>
                        )}
                        {row.status === "success" ? (
                          <RefundPaymentButton reference={row.reference} />
                        ) : (
                          <MarkPaymentFailedButton reference={row.reference} />
                        )}
                        <Link
                          href={`/admin/registrations?search=${encodeURIComponent(row.reference)}`}
                          className="inline-flex items-center gap-1 text-xs text-volt hover:underline"
                          title="Open registration"
                        >
                          Registration <ArrowUpRight className="size-3" aria-hidden="true" />
                        </Link>
                      </div>
                    </Td>
                  </tr>
                );
              })}
            </tbody>
          </Table>
        </TableWrap>
      )}

      <section>
        <h2 className="font-display mb-3 text-lg font-semibold tracking-tight text-ink">Recent webhook events</h2>
        {webhooks.length === 0 ? (
          <EmptyState
            icon={<CreditCard className="size-5" aria-hidden="true" />}
            title="No webhook events recorded"
            description="Paystack webhook deliveries appear here after payments are made."
          />
        ) : (
          <TableWrap>
            <Table>
              <thead>
                <tr>
                  <Th>When</Th>
                  <Th>Event</Th>
                  <Th>Reference</Th>
                  <Th>Signature</Th>
                  <Th>Processed</Th>
                  <Th>Error</Th>
                </tr>
              </thead>
              <tbody>
                {webhooks.map((event) => (
                  <tr key={event.id} className="transition-colors hover:bg-white/[0.02]">
                    <Td className="whitespace-nowrap text-xs text-muted">{formatDateTime(event.createdAt)}</Td>
                    <Td>
                      <code className="text-[0.68rem] text-faint">{event.eventType}</code>
                    </Td>
                    <Td className="whitespace-nowrap font-mono text-[0.68rem] text-faint">{event.reference ?? "—"}</Td>
                    <Td>{event.signatureValid ? "Valid" : "Invalid"}</Td>
                    <Td>{event.processedAt ? formatDateTime(event.processedAt) : "—"}</Td>
                    <Td className="max-w-xs break-all text-xs text-danger">{event.error ?? "—"}</Td>
                  </tr>
                ))}
              </tbody>
            </Table>
          </TableWrap>
        )}
      </section>
    </div>
  );
}
