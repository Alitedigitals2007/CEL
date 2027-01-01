import type { Metadata } from "next";
import Link from "next/link";
import { Layers } from "lucide-react";
import { eq } from "drizzle-orm";
import { getDb } from "@/db";
import { requirePermissionPage } from "@/lib/auth/session";
import { seasons } from "@/db/schema/seasons";
import { seasonGames } from "@/db/schema";
import { EmptyState, Table, TableWrap, Td, Th } from "@/components/ui/feedback";
import { Button } from "@/components/ui/button";
import { createGroupsAction, assignGroupMembersAction } from "@/app/admin/competition-actions";

export const dynamic = "force-dynamic";

export const metadata: Metadata = { title: "Groups" };

interface AdminGame {
  seasonId: string;
  gameKey: string;
  name: string;
}

export default async function AdminGroupsPage({
  searchParams,
}: {
  searchParams: Promise<{ seasonId?: string; gameKey?: string }>;
}) {
  await requirePermissionPage("groups.manage");
  const { seasonId: selSeasonId, gameKey: selGameKey } = await searchParams;

  const db = await getDb();
  const [selectedSeason] = selSeasonId
    ? await db.select().from(seasons).where(eq(seasons.id, selSeasonId)).limit(1)
    : [undefined];
  const seasonId = selSeasonId || selectedSeason?.id || "";

  const games: AdminGame[] = seasonId
    ? await db
        .select({
          seasonId: seasonGames.seasonId,
          gameKey: seasonGames.gameKey,
          name: seasonGames.name,
        })
        .from(seasonGames)
        .where(eq(seasonGames.seasonId, seasonId))
        .orderBy(seasonGames.sortOrder)
    : [];

  return (
    <div className="space-y-7">
      <div>
        <p className="eyebrow">Competition</p>
        <h1 className="heading-display mt-2 text-3xl font-bold text-ink sm:text-4xl">Groups</h1>
        <p className="mt-2 max-w-2xl text-sm text-muted">
          Balanced group allocation per game. Groups are created per game, then members are assigned
          automatically from active participant game entries.
        </p>
      </div>

      <form method="get" className="grid gap-4 rounded-2xl border border-line bg-white/[0.02] p-4 sm:grid-cols-4">
        <div>
          <label htmlFor="season" className="mb-1.5 block text-[0.8rem] font-medium text-ink/90">
            Season
          </label>
          <select id="season" name="seasonId" className="w-full rounded-xl border border-line-strong bg-night-900/70 px-3.5 py-2.5 text-sm text-ink">
            <option value="">Select season</option>
            {[games[0]?.seasonId]}
          </select>
        </div>
        <div>
          <label htmlFor="game" className="mb-1.5 block text-[0.8rem] font-medium text-ink/90">
            Game
          </label>
          <select id="game" name="gameKey" className="w-full rounded-xl border border-line-strong bg-night-900/70 px-3.5 py-2.5 text-sm text-ink">
            <option value="">Select game</option>
            {games.map((g) => (
              <option key={g.gameKey} value={g.gameKey}>{g.name}</option>
            ))}
          </select>
        </div>
        <div className="flex items-end">
          <Button type="submit" variant="secondary" size="md">Filter</Button>
        </div>
      </form>

      <div className="flex flex-wrap gap-3">
        {(selSeasonId && selGameKey ? (
          <>
            <form
              action={async () => {
                "use server";
                await createGroupsAction({ seasonId: selSeasonId, gameKey: selGameKey, groupCount: 4 });
              }}
            >
              <Button type="submit" variant="primary" size="sm">Create 4 groups</Button>
            </form>
            <form
              action={async () => {
                "use server";
                await assignGroupMembersAction({ seasonId: selSeasonId, gameKey: selGameKey, groupIds: [] });
              }}
            >
              <Button type="submit" variant="secondary" size="sm">Assign members</Button>
            </form>
          </>
        ) : null)}
      </div>

      <div className="mt-8">
        <p className="mb-4 text-sm text-muted">
          Group memberships for {selGameKey ?? "the selected game"}
        </p>
        {games.length === 0 ? (
          <EmptyState icon={<Layers className="size-5" aria-hidden="true" />} title="No games" />
        ) : (
          <TableWrap>
            <Table>
              <thead>
                <tr>
                  <Th>Game</Th>
                  <Th>Entries</Th>
                  <Th>Actions</Th>
                </tr>
              </thead>
              <tbody>
                {games.map((game) => (
                  <tr key={game.gameKey} className="transition-colors hover:bg-white/[0.02]">
                    <Td>{game.name}</Td>
                    <Td>0</Td>
                    <Td>
                      <Link
                        href={`/admin/groups?seasonId=${game.seasonId}&gameKey=${game.gameKey}`}
                        className="text-volt underline"
                      >
                        View
                      </Link>
                    </Td>
                  </tr>
                ))}
              </tbody>
            </Table>
          </TableWrap>
        )}
      </div>
    </div>
  );
}
