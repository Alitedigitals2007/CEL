import type { Metadata } from "next";
import { desc, eq, inArray } from "drizzle-orm";
import { GitBranch, RefreshCw } from "lucide-react";
import { getDb } from "@/db";
import { requirePermissionPage } from "@/lib/auth/session";
import { bracketMatches, bracketStages, knockoutDraws } from "@/db/schema/competition";
import { participantGameEntries, participants, seasonGames, seasons } from "@/db/schema";
import { EmptyState, Table, TableWrap, Td, Th } from "@/components/ui/feedback";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  createKnockoutDrawAction,
  recalculateChampionshipAction,
} from "@/app/admin/competition-actions";

export const dynamic = "force-dynamic";

export const metadata: Metadata = { title: "Knockout Draws" };

export default async function AdminDrawsPage({
  searchParams,
}: {
  searchParams: Promise<{ seasonId?: string; gameKey?: string }>;
}) {
  await requirePermissionPage("fixtures.manage");
  const { seasonId: selSeasonId, gameKey: selGameKey } = await searchParams;
  const db = await getDb();

  const seasonRows = await db
    .select({ id: seasons.id, name: seasons.name })
    .from(seasons)
    .orderBy(seasons.seasonNumber);
  const seasonId = selSeasonId ?? seasonRows[0]?.id ?? "";

  const gameRows = seasonId
    ? await db
        .select({
          seasonId: seasonGames.seasonId,
          gameKey: seasonGames.gameKey,
          name: seasonGames.name,
          qualification: seasonGames.qualification,
        })
        .from(seasonGames)
        .where(eq(seasonGames.seasonId, seasonId))
        .orderBy(seasonGames.sortOrder)
    : [];
  const gameKey = selGameKey ?? gameRows[0]?.gameKey ?? "";
  const selectedGame = gameRows.find((g) => g.gameKey === gameKey);

  const draws = seasonId
    ? await db
        .select()
        .from(knockoutDraws)
        .where(eq(knockoutDraws.seasonId, seasonId))
        .orderBy(desc(knockoutDraws.createdAt))
    : [];
  const drawIds = draws.map((d) => d.id);

  const stages = drawIds.length
    ? await db
        .select()
        .from(bracketStages)
        .where(inArray(bracketStages.drawId, drawIds))
        .orderBy(bracketStages.stageOrder)
    : [];

  const matchRows = drawIds.length
    ? await db
        .select()
        .from(bracketMatches)
        .where(inArray(bracketMatches.drawId, drawIds))
        .orderBy(bracketMatches.bracketPosition)
    : [];

  const entryIds = [
    ...new Set(
      matchRows
        .flatMap((m) => [m.homeEntryId, m.awayEntryId])
        .filter((v): v is string => Boolean(v)),
    ),
  ];
  const nameRows = entryIds.length
    ? await db
        .select({ entryId: participantGameEntries.id, fullName: participants.fullName })
        .from(participantGameEntries)
        .innerJoin(participants, eq(participantGameEntries.participantId, participants.id))
        .where(inArray(participantGameEntries.id, entryIds))
    : [];
  const names = new Map(nameRows.map((r) => [r.entryId, r.fullName]));

  const latestGameDraw = draws.find((d) => d.gameKey === gameKey);

  return (
    <div className="space-y-7">
      <div>
        <p className="eyebrow">Competition</p>
        <h1 className="heading-display mt-2 text-3xl font-bold text-ink sm:text-4xl">Knockout Draws</h1>
        <p className="mt-2 max-w-2xl text-sm text-muted">
          Create knockout draws after the group stage. Qualifiers are drawn randomly into a
          single-elimination bracket and fixtures are generated automatically.
        </p>
      </div>

      <form method="get" className="grid gap-4 rounded-2xl border border-line bg-white/[0.02] p-4 sm:grid-cols-4">
        <div>
          <label htmlFor="season" className="mb-1.5 block text-[0.8rem] font-medium text-ink/90">Season</label>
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
          <label htmlFor="game" className="mb-1.5 block text-[0.8rem] font-medium text-ink/90">Game</label>
          <select
            id="game"
            name="gameKey"
            defaultValue={gameKey}
            className="w-full rounded-xl border border-line-strong bg-night-900/70 px-3.5 py-2.5 text-sm text-ink"
          >
            <option value="">Select game</option>
            {gameRows.map((g) => (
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
              await createKnockoutDrawAction({ seasonId, gameKey, rule: "auto" });
            }}
          >
            <Button type="submit" variant="primary" size="sm">
              Create draw ({(selectedGame?.qualification?.mode ?? "auto").replace("top", "top ")} rule)
            </Button>
          </form>
          {latestGameDraw && (
            <form
              action={async () => {
                "use server";
                await recalculateChampionshipAction({ seasonId, gameKey });
              }}
            >
              <Button type="submit" variant="secondary" size="sm">
                <RefreshCw aria-hidden="true" /> Recalculate championship
              </Button>
            </form>
          )}
        </div>
      )}

      <div className="mt-8 space-y-4">
        {draws.length === 0 ? (
          <EmptyState icon={<GitBranch className="size-5" aria-hidden="true" />} title="No knockout draws yet" />
        ) : (
          <TableWrap>
            <Table>
              <thead>
                <tr>
                  <Th>Game</Th>
                  <Th>Version</Th>
                  <Th>Bracket size</Th>
                  <Th>Qualifiers</Th>
                  <Th>Status</Th>
                  <Th>Created</Th>
                  <Th>Actions</Th>
                </tr>
              </thead>
              <tbody>
                {draws.map((draw) => (
                  <tr key={draw.id} className="transition-colors hover:bg-white/[0.02]">
                    <Td>{draw.gameKey}</Td>
                    <Td>v{draw.version}</Td>
                    <Td>{draw.bracketSize}</Td>
                    <Td>{draw.participantCount}</Td>
                    <Td>
                      <Badge variant="outline" size="sm">{draw.status}</Badge>
                    </Td>
                    <Td className="whitespace-nowrap text-xs text-muted">
                      {draw.createdAt.toISOString().slice(0, 10)}
                    </Td>
                    <Td>
                      <a href={`#draw-${draw.id}`} className="text-xs text-volt underline">
                        View bracket
                      </a>
                    </Td>
                  </tr>
                ))}
              </tbody>
            </Table>
          </TableWrap>
        )}

        {draws.map((draw) => {
          const drawStages = stages.filter((s) => s.drawId === draw.id);
          if (drawStages.length === 0) return null;
          return (
            <div key={draw.id} id={`draw-${draw.id}`} className="panel rounded-2xl p-5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h2 className="font-display text-lg font-semibold text-ink">
                  {draw.gameKey} · Draw v{draw.version}
                </h2>
                <Badge variant="brand" size="sm">{draw.status}</Badge>
              </div>
              <div className="mt-4 grid gap-4 lg:grid-cols-2 xl:grid-cols-3">
                {drawStages.map((stage) => (
                  <div key={stage.id} className="rounded-xl border border-line bg-night-950/40 p-3">
                    <p className="text-[0.64rem] font-semibold tracking-[0.14em] text-faint uppercase">
                      {stage.name}
                    </p>
                    <div className="mt-2 space-y-2">
                      {matchRows
                        .filter((m) => m.stageId === stage.id)
                        .map((match) => (
                          <div key={match.id} className="rounded-lg border border-line bg-white/[0.02] px-2.5 py-2 text-xs">
                            <div className="flex justify-between gap-2">
                              <span className="text-ink">
                                {match.homeEntryId ? names.get(match.homeEntryId) ?? "TBD" : "TBD"}
                              </span>
                              <span className="font-display font-semibold tabular-nums text-ink">
                                {match.homeScore ?? "–"} : {match.awayScore ?? "–"}
                              </span>
                            </div>
                            <div className="mt-1 flex justify-between gap-2">
                              <span className="text-ink">
                                {match.awayEntryId ? names.get(match.awayEntryId) ?? "TBD" : "TBD"}
                              </span>
                            </div>
                            <p className="mt-1 text-[0.6rem] tracking-[0.1em] text-faint uppercase">
                              M{match.bracketPosition} · {match.status}
                            </p>
                          </div>
                        ))}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
