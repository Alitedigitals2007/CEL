import type { Metadata } from "next";
import { Users } from "lucide-react";
import { requirePermissionPage } from "@/lib/auth/session";
import { listAdminPlayers } from "@/lib/registration/admin-service";
import { Badge } from "@/components/ui/badge";
import { EmptyState, Table, TableWrap, Td, Th } from "@/components/ui/feedback";
import { Button } from "@/components/ui/button";
import { formatDateTime } from "@/lib/datetime";

export const dynamic = "force-dynamic";

export const metadata: Metadata = { title: "Players" };

const STATUS_META: Record<string, { label: string; variant: "success" | "warning" | "danger" | "outline" }> = {
  active: { label: "Active", variant: "success" },
  pending_payment: { label: "Pending payment", variant: "warning" },
  cancelled: { label: "Cancelled", variant: "danger" },
  withdrawn: { label: "Withdrawn", variant: "outline" },
  expired: { label: "Expired", variant: "danger" },
};

export default async function AdminPlayersPage({
  searchParams,
}: {
  searchParams: Promise<{ seasonId?: string; search?: string }>;
}) {
  await requirePermissionPage("participants.manage");
  const { seasonId, search } = await searchParams;
  const players = await listAdminPlayers({
    seasonId: seasonId || undefined,
    search: search || undefined,
  });

  return (
    <div className="space-y-7">
      <div>
        <p className="eyebrow">People</p>
        <h1 className="heading-display mt-2 text-3xl font-bold text-ink sm:text-4xl">Players</h1>
        <p className="mt-2 max-w-2xl text-sm text-muted">
          Participant records, CEL Player IDs and game entries. Personal contact details stay inside
          the admin console and are never published.
        </p>
      </div>

      <form method="get" className="grid gap-4 rounded-2xl border border-line bg-white/[0.02] p-4 sm:grid-cols-4">
        <div className="sm:col-span-3">
          <label htmlFor="player-search" className="mb-1.5 block text-[0.8rem] font-medium text-ink/90">
            Search
          </label>
          <input
            id="player-search"
            name="search"
            type="search"
            defaultValue={search ?? ""}
            placeholder="Name, email, phone, WhatsApp or CEL Player ID…"
            className="w-full rounded-xl border border-line-strong bg-night-900/70 px-3.5 py-2.5 text-sm text-ink"
          />
        </div>
        <div className="flex items-end">
          <Button type="submit" variant="secondary" size="md">Filter</Button>
        </div>
      </form>

      {players.length === 0 ? (
        <EmptyState
          icon={<Users className="size-5" aria-hidden="true" />}
          title="No players found"
          description="Players appear after they start registration. Try a different search term."
        />
      ) : (
        <TableWrap>
          <Table>
            <thead>
              <tr>
                <Th>Player</Th>
                <Th className="hidden sm:table-cell">Contact</Th>
                <Th>CEL Player ID</Th>
                <Th>Registrations</Th>
                <Th>Entries</Th>
                <Th>Joined</Th>
              </tr>
            </thead>
            <tbody>
              {players.map((player) => (
                <tr key={player.id} className="transition-colors hover:bg-white/[0.02]">
                  <Td>
                    <p className="truncate text-sm font-medium text-ink">{player.fullName}</p>
                  </Td>
                  <Td className="hidden max-w-xs sm:table-cell">
                    <p className="truncate text-xs text-muted">{player.email}</p>
                    <p className="truncate text-xs text-faint">{player.phone}</p>
                  </Td>
                  <Td>
                    <code className="text-[0.68rem] text-faint">{player.celPlayerId}</code>
                  </Td>
                  <Td>
                    <div className="flex flex-wrap gap-1.5">
                      {player.registrations.map((registration) => {
                        const meta = STATUS_META[registration.status] ?? {
                          label: registration.status,
                          variant: "outline" as const,
                        };
                        return (
                          <Badge key={registration.id} variant={meta.variant} size="sm" title={registration.seasonName}>
                            {meta.label}
                          </Badge>
                        );
                      })}
                      {player.registrations.length === 0 && <span className="text-xs text-faint">—</span>}
                    </div>
                  </Td>
                  <Td>
                    <div className="space-y-0.5">
                      {player.entries.map((entry) => (
                        <p key={entry.id} className="text-xs text-muted">
                          {entry.gameName} — <span className="font-mono">{entry.gamingUsername}</span>
                        </p>
                      ))}
                      {player.entries.length === 0 && <span className="text-xs text-faint">—</span>}
                    </div>
                  </Td>
                  <Td className="whitespace-nowrap text-xs text-muted">{formatDateTime(player.createdAt)}</Td>
                </tr>
              ))}
            </tbody>
          </Table>
        </TableWrap>
      )}
    </div>
  );
}
