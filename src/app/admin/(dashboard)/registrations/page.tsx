import type { Metadata } from "next";
import Link from "next/link";
import { ArrowUpRight, Users } from "lucide-react";
import { requirePermissionPage } from "@/lib/auth/session";
import {
  listAdminRegistrations,
  getRegistrationSeasonOptions,
} from "@/lib/registration/admin-service";
import { ReleaseReservationsButton } from "@/components/admin/registration-admin-actions";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { EmptyState, Table, TableWrap, Td, Th } from "@/components/ui/feedback";
import { CancelRegistrationButton } from "@/components/admin/registration-admin-actions";
import { formatDateTime } from "@/lib/datetime";
import { formatNaira } from "@/lib/utils";

export const dynamic = "force-dynamic";

export const metadata: Metadata = { title: "Registrations" };

const STATUS_META: Record<string, { label: string; variant: "success" | "warning" | "danger" | "outline" }> = {
  pending_payment: { label: "Pending payment", variant: "warning" },
  active: { label: "Active", variant: "success" },
  cancelled: { label: "Cancelled", variant: "danger" },
  withdrawn: { label: "Withdrawn", variant: "outline" },
  expired: { label: "Expired", variant: "danger" },
};

export default async function AdminRegistrationsPage({
  searchParams,
}: {
  searchParams: Promise<{ seasonId?: string; status?: string; search?: string }>;
}) {
  await requirePermissionPage("registrations.manage");
  const { seasonId, status, search } = await searchParams;
  const seasons = await getRegistrationSeasonOptions();
  const rows = await listAdminRegistrations({
    seasonId: seasonId || undefined,
    status: status || undefined,
    search: search || undefined,
  });

  return (
    <div className="space-y-7">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="eyebrow">Participants</p>
          <h1 className="heading-display mt-2 text-3xl font-bold text-ink sm:text-4xl">Registrations</h1>
          <p className="mt-2 max-w-2xl text-sm text-muted">
            Every registration attempt, pending payment hold and confirmed entry. Slots are only
            confirmed after payment verification.
          </p>
        </div>
        <ReleaseReservationsButton seasonId={seasonId || undefined} />
      </div>

      <form method="get" className="grid gap-4 rounded-2xl border border-line bg-white/[0.02] p-4 sm:grid-cols-4">
        <div>
          <label htmlFor="season-id" className="mb-1.5 block text-[0.8rem] font-medium text-ink/90">
            Season
          </label>
          <select
            id="season-id"
            name="seasonId"
            defaultValue={seasonId ?? ""}
            className="w-full rounded-xl border border-line-strong bg-night-900/70 px-3.5 py-2.5 text-sm text-ink"
          >
            <option value="">All seasons</option>
            {seasons.map((season) => (
              <option key={season.id} value={season.id}>
                {season.name}
                {season.edition ? ` · ${season.edition}` : ""}
              </option>
            ))}
          </select>
        </div>
        <div>
          <label htmlFor="registration-status" className="mb-1.5 block text-[0.8rem] font-medium text-ink/90">
            Status
          </label>
          <select
            id="registration-status"
            name="status"
            defaultValue={status ?? ""}
            className="w-full rounded-xl border border-line-strong bg-night-900/70 px-3.5 py-2.5 text-sm text-ink"
          >
            <option value="">All statuses</option>
            {Object.entries(STATUS_META).map(([key, meta]) => (
              <option key={key} value={key}>{meta.label}</option>
            ))}
          </select>
        </div>
        <div className="sm:col-span-2">
          <label htmlFor="registration-search" className="mb-1.5 block text-[0.8rem] font-medium text-ink/90">
            Search
          </label>
          <input
            id="registration-search"
            name="search"
            type="search"
            defaultValue={search ?? ""}
            placeholder="Name, email, phone, player ID or payment reference…"
            className="w-full rounded-xl border border-line-strong bg-night-900/70 px-3.5 py-2.5 text-sm text-ink"
          />
        </div>
        <div className="flex items-end sm:col-span-4">
          <Button type="submit" variant="secondary" size="md">Filter</Button>
        </div>
      </form>

      {rows.length === 0 ? (
        <EmptyState
          icon={<Users className="size-5" aria-hidden="true" />}
          title="No registrations found"
          description="Try a different season, status or search term. New registrations appear as players start the registration form."
        />
      ) : (
        <TableWrap>
          <Table>
            <thead>
              <tr>
                <Th>When</Th>
                <Th>Player</Th>
                <Th>Season</Th>
                <Th>Games</Th>
                <Th className="text-right">Amount</Th>
                <Th>Status</Th>
                <Th>Payment</Th>
                <Th className="text-right">Actions</Th>
              </tr>
            </thead>
            <tbody>
              {rows.map((row) => {
                const meta = STATUS_META[row.status] ?? {
                  label: row.status,
                  variant: "outline" as const,
                };
                return (
                  <tr key={row.id} className="transition-colors hover:bg-white/[0.02]">
                    <Td className="whitespace-nowrap text-xs text-muted">{formatDateTime(row.createdAt)}</Td>
                    <Td>
                      <div className="min-w-0">
                        <p className="truncate text-sm font-medium text-ink">{row.participantName}</p>
                        <p className="truncate text-xs text-faint">{row.email}</p>
                      </div>
                    </Td>
                    <Td className="whitespace-nowrap text-xs text-muted">{row.seasonName}</Td>
                    <Td>
                      <div className="space-y-0.5">
                        {row.games.map((game) => (
                          <p key={game.gameKey} className="text-xs text-muted">
                            {game.name} — <span className="font-mono">{game.gamingUsername}</span>
                          </p>
                        ))}
                        {row.games.length === 0 && <span className="text-xs text-faint">—</span>}
                      </div>
                    </Td>
                    <Td className="whitespace-nowrap text-right font-display text-sm font-semibold tabular-nums">
                      {formatNaira(row.totalAmountKobo)}
                    </Td>
                    <Td>
                      <Badge variant={meta.variant} size="sm">
                        {meta.label}
                      </Badge>
                    </Td>
                    <Td>
                      {row.latestPaymentReference ? (
                        <Link
                          href={`/admin/payments?search=${encodeURIComponent(row.latestPaymentReference)}`}
                          className="inline-flex items-center gap-1 text-xs text-volt hover:underline"
                        >
                          {row.latestPaymentStatus ?? "—"} <ArrowUpRight className="size-3" aria-hidden="true" />
                        </Link>
                      ) : (
                        <span className="text-xs text-faint">—</span>
                      )}
                    </Td>
                    <Td className="text-right">
                      <CancelRegistrationButton
                        registrationId={row.id}
                        participantName={row.participantName}
                        status={row.status}
                      />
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
