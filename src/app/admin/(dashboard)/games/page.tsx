import type { Metadata } from "next";
import Link from "next/link";
import { Gamepad2 } from "lucide-react";
import { requirePermissionPage } from "@/lib/auth/session";
import { listSeasonGamesAdmin } from "@/lib/admin/admin-service";
import { getRegistrationSeasonOptions } from "@/lib/registration/admin-service";
import { SeasonGameRowActions } from "@/components/admin/admin-game-actions";
import { Badge } from "@/components/ui/badge";
import { EmptyState, Table, TableWrap, Td, Th } from "@/components/ui/feedback";
import { formatNaira } from "@/lib/utils";

export const dynamic = "force-dynamic";

export const metadata: Metadata = { title: "Games" };

export default async function AdminGamesPage({
  searchParams,
}: {
  searchParams: Promise<{ seasonId?: string }>;
}) {
  await requirePermissionPage("games.manage");
  const { seasonId } = await searchParams;
  const seasons = await getRegistrationSeasonOptions();
  const selectedSeasonId =
    seasonId && seasons.some((s) => s.id === seasonId) ? seasonId : seasons[0]?.id;
  const games = selectedSeasonId ? await listSeasonGamesAdmin(selectedSeasonId) : [];

  return (
    <div className="space-y-7">
      <div>
        <p className="eyebrow">Competition</p>
        <h1 className="heading-display mt-2 text-3xl font-bold text-ink sm:text-4xl">Games</h1>
        <p className="mt-2 max-w-2xl text-sm text-muted">
          Per-season game settings. Changes are audit-logged.
        </p>
      </div>

      <div className="flex flex-wrap items-center gap-2">
        {seasons.map((season) => (
          <Link
            key={season.id}
            href={`/admin/games?seasonId=${season.id}`}
            className={`rounded-full border px-3 py-1 text-xs font-semibold transition-colors ${
              selectedSeasonId === season.id
                ? "border-volt/40 bg-volt/10 text-volt"
                : "border-line bg-white/[0.03] text-muted hover:border-white/20 hover:text-ink"
            }`}
          >
            {season.name}
          </Link>
        ))}
      </div>

      {games.length === 0 ? (
        <EmptyState icon={<Gamepad2 className="size-5" aria-hidden="true" />} title="No games found" />
      ) : (
        <TableWrap>
          <Table>
            <thead>
              <tr>
                <Th>Game</Th>
                <Th>Season</Th>
                <Th>Fee</Th>
                <Th>Status</Th>
                <Th>Actions</Th>
              </tr>
            </thead>
            <tbody>
              {games.map(({ game, season }) => (
                <tr key={game.id} className="transition-colors hover:bg-white/[0.02]">
                  <Td>
                    <p className="truncate text-sm font-medium text-ink">{game.name}</p>
                    <p className="truncate text-xs text-faint">{game.gameKey}</p>
                  </Td>
                  <Td className="whitespace-nowrap text-xs text-muted">{season.name}</Td>
                  <Td className="whitespace-nowrap font-display text-sm font-semibold tabular-nums">
                    {formatNaira(game.feeKobo)}
                  </Td>
                  <Td>
                    <Badge variant={game.enabled ? "success" : "danger"} size="sm">
                      {game.enabled ? "Enabled" : "Disabled"}
                    </Badge>
                  </Td>
                  <Td>
                    <SeasonGameRowActions
                      gameId={game.id}
                      initialEnabled={game.enabled}
                      initialCapacity={game.capacity}
                      initialFeeKobo={game.feeKobo}
                    />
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
