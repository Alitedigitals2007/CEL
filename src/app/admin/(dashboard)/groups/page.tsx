import type { Metadata } from "next";
import Link from "next/link";
import { and, eq, inArray, sql } from "drizzle-orm";
import { Layers } from "lucide-react";
import { getDb } from "@/db";
import { requirePermissionPage } from "@/lib/auth/session";
import { participantGameEntries, participants, seasonGames, seasons } from "@/db/schema";
import { groupMembers, groups } from "@/db/schema/competition";
import { EmptyState, Table, TableWrap, Td, Th } from "@/components/ui/feedback";
import { Button } from "@/components/ui/button";
import { createGroupsAction, assignGroupMembersAction, autoSetupGameAction } from "@/app/admin/competition-actions";

export const dynamic = "force-dynamic";

export const metadata: Metadata = { title: "Groups" };

export default async function AdminGroupsPage({
  searchParams,
}: {
  searchParams: Promise<{ seasonId?: string; gameKey?: string }>;
}) {
  await requirePermissionPage("groups.manage");
  const { seasonId: selSeasonId, gameKey: selGameKey } = await searchParams;
  const db = await getDb();

  const seasonRows = await db
    .select({ id: seasons.id, name: seasons.name })
    .from(seasons)
    .orderBy(seasons.seasonNumber);
  const seasonId = selSeasonId ?? seasonRows[0]?.id ?? "";

  const games = seasonId
    ? await db
        .select({
          seasonId: seasonGames.seasonId,
          gameKey: seasonGames.gameKey,
          name: seasonGames.name,
          groupCount: seasonGames.groupCount,
        })
        .from(seasonGames)
        .where(eq(seasonGames.seasonId, seasonId))
        .orderBy(seasonGames.sortOrder)
    : [];

  const gameKey = selGameKey ?? games[0]?.gameKey ?? "";
  const selectedGame = games.find((g) => g.gameKey === gameKey);

  const groupRows = seasonId && gameKey
    ? await db
        .select({ id: groups.id, name: groups.name, slotIndex: groups.slotIndex })
        .from(groups)
        .where(and(eq(groups.seasonId, seasonId), eq(groups.gameKey, gameKey)))
        .orderBy(groups.slotIndex)
    : [];

  const groupIds = groupRows.map((g) => g.id);
  const members = groupIds.length
    ? await db
        .select({
          groupId: groupMembers.groupId,
          fullName: participants.fullName,
          username: participantGameEntries.gamingUsername,
        })
        .from(groupMembers)
        .innerJoin(participants, eq(groupMembers.participantId, participants.id))
        .leftJoin(participantGameEntries, eq(groupMembers.entryId, participantGameEntries.id))
        .where(inArray(groupMembers.groupId, groupIds))
        .orderBy(participants.fullName)
    : [];

  const activeCountRows = seasonId
    ? await db
        .select({
          gameKey: participantGameEntries.gameKey,
          count: sql<number>`count(*)::int`,
        })
        .from(participantGameEntries)
        .where(
          and(
            eq(participantGameEntries.seasonId, seasonId),
            eq(participantGameEntries.status, "active"),
          ),
        )
        .groupBy(participantGameEntries.gameKey)
    : [];
  const activeCounts = new Map(activeCountRows.map((r) => [r.gameKey, Number(r.count)]));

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
          <select
            id="season"
            name="seasonId"
            defaultValue={seasonId}
            className="w-full rounded-xl border border-line-strong bg-night-900/70 px-3.5 py-2.5 text-sm text-ink"
          >
            <option value="">Select season</option>
            {seasonRows.map((s) => (
              <option key={s.id} value={s.id}>{s.name}</option>
            ))}
          </select>
        </div>
        <div>
          <label htmlFor="game" className="mb-1.5 block text-[0.8rem] font-medium text-ink/90">
            Game
          </label>
          <select
            id="game"
            name="gameKey"
            defaultValue={gameKey}
            className="w-full rounded-xl border border-line-strong bg-night-900/70 px-3.5 py-2.5 text-sm text-ink"
          >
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

      {seasonId && gameKey && (
        <div className="flex flex-wrap items-center gap-3">
          <form
            action={async () => {
              "use server";
              await createGroupsAction({
                seasonId,
                gameKey,
                groupCount: selectedGame?.groupCount ?? 4,
              });
            }}
          >
            <Button type="submit" variant="primary" size="sm">
              Create {selectedGame?.groupCount ?? 4} groups
            </Button>
          </form>
          <form
            action={async () => {
              "use server";
              await assignGroupMembersAction({ seasonId, gameKey, groupIds: [] });
            }}
          >
            <Button type="submit" variant="secondary" size="sm">Assign members</Button>
          </form>
          <form
            action={async () => {
              "use server";
              await autoSetupGameAction({
                seasonId: seasonId,
                gameKey: gameKey,
              });
            }}
          >
            <Button type="submit" variant="secondary" size="sm">Auto-setup game</Button>
          </form>

          <Link href={`/admin/fixtures?seasonId=${seasonId}&gameKey=${gameKey}`} className="text-sm text-volt underline">
            Go to fixtures
          </Link>
        </div>
      )}

      <div className="mt-8 grid gap-5 lg:grid-cols-2">
        {groupRows.length === 0 ? (
          <div className="lg:col-span-2">
            <EmptyState
              icon={<Layers className="size-5" aria-hidden="true" />}
              title="No groups yet"
              description="Create groups for the selected game, then assign active entries automatically."
            />
          </div>
        ) : (
          groupRows.map((group) => {
            const groupMembersList = members.filter((m) => m.groupId === group.id);
            return (
              <div key={group.id} className="panel rounded-2xl p-5">
                <div className="flex items-center justify-between">
                  <h2 className="font-display text-lg font-semibold text-ink">{group.name}</h2>
                  <span className="text-xs text-faint">{groupMembersList.length} members</span>
                </div>
                <ul className="mt-3 space-y-1.5 text-sm text-muted">
                  {groupMembersList.length === 0 ? (
                    <li className="text-faint">No members assigned.</li>
                  ) : (
                    groupMembersList.map((m) => (
                      <li key={`${m.groupId}-${m.fullName}`} className="flex justify-between gap-3">
                        <span className="text-ink">{m.fullName}</span>
                        {m.username && <span className="text-faint">@{m.username}</span>}
                      </li>
                    ))
                  )}
                </ul>
              </div>
            );
          })
        )}
      </div>

      <div className="mt-8">
        <p className="mb-4 text-sm text-muted">Active entries per game</p>
        {games.length === 0 ? (
          <EmptyState icon={<Layers className="size-5" aria-hidden="true" />} title="No games" />
        ) : (
          <TableWrap>
            <Table>
              <thead>
                <tr>
                  <Th>Game</Th>
                  <Th>Active entries</Th>
                  <Th>Configured groups</Th>
                  <Th>Groups created</Th>
                </tr>
              </thead>
              <tbody>
                {games.map((game) => (
                  <tr key={game.gameKey} className="transition-colors hover:bg-white/[0.02]">
                    <Td>{game.name}</Td>
                    <Td>{activeCounts.get(game.gameKey) ?? 0}</Td>
                    <Td>{game.groupCount}</Td>
                    <Td>{game.gameKey === gameKey ? groupRows.length : "—"}</Td>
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
