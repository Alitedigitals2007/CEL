import type { Metadata } from "next";
import { GitBranch } from "lucide-react";
import { desc, eq } from "drizzle-orm";
import { getDb } from "@/db";
import { requirePermissionPage } from "@/lib/auth/session";
import { knockoutDraws, bracketStages, bracketMatches } from "@/db/schema/competition";
import { seasonGames } from "@/db/schema";
import { EmptyState, Table, TableWrap, Td, Th } from "@/components/ui/feedback";
import { Button } from "@/components/ui/button";
import { createKnockoutDrawAction } from "@/app/admin/competition-actions";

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

  const gameRows = await db
    .select({ seasonId: seasonGames.seasonId, gameKey: seasonGames.gameKey, name: seasonGames.name })
    .from(seasonGames)
    .orderBy(seasonGames.sortOrder)
    .limit(100);

  const draws = selSeasonId
    ? await db
        .select()
        .from(knockoutDraws)
        .where(eq(knockoutDraws.seasonId, selSeasonId))
        .orderBy(desc(knockoutDraws.createdAt))
    : [];

  const stages = draws.length ? await db
    .select()
    .from(bracketStages)
    .where(eq(bracketStages.seasonId, selSeasonId ?? ""))
    .orderBy(bracketStages.stageOrder)
    : [];

  const matches = draws.length ? await db
    .select()
    .from(bracketMatches)
    .where(eq(bracketMatches.seasonId, selSeasonId ?? ""))
    .orderBy(bracketMatches.bracketPosition)
    : [];

  return (
    <div className="space-y-7">
      <div>
        <p className="eyebrow">Competition</p>
        <h1 className="heading-display mt-2 text-3xl font-bold text-ink sm:text-4xl">Knockout Draws</h1>
        <p className="mt-2 max-w-2xl text-sm text-muted">
          Create knockout draws after the group stage. Qualifiers are drawn randomly into a
          single-elimination bracket.
        </p>
      </div>

      <form method="get" className="grid gap-4 rounded-2xl border border-line bg-white/[0.02] p-4 sm:grid-cols-4">
        <div>
          <label htmlFor="season" className="mb-1.5 block text-[0.8rem] font-medium text-ink/90">Season</label>
          <select id="season" name="seasonId" className="w-full rounded-xl border border-line-strong bg-night-900/70 px-3.5 py-2.5 text-sm text-ink">
            <option value="">Select season</option>
            {gameRows.map((g) => (
              <option key={g.seasonId} value={g.seasonId}>{g.name}</option>
            ))}
          </select>
        </div>
        <div>
          <label htmlFor="game" className="mb-1.5 block text-[0.8rem] font-medium text-ink/90">Game</label>
          <select id="game" name="gameKey" className="w-full rounded-xl border border-line-strong bg-night-900/70 px-3.5 py-2.5 text-sm text-ink">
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

      <div className="flex flex-wrap gap-3">
        {(selSeasonId && selGameKey ? (
          <form
            action={async () => {
              "use server";
              await createKnockoutDrawAction({
                seasonId: selSeasonId,
                gameKey: selGameKey,
                rule: "auto",
              });
            }}
          >
            <Button type="submit" variant="primary" size="sm">Create draw (auto rule)</Button>
          </form>
        ) : null)}
      </div>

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
                  <Th>Status</Th>
                  <Th>Created</Th>
                </tr>
              </thead>
              <tbody>
                {draws.map((draw) => (
                  <tr key={draw.id} className="transition-colors hover:bg-white/[0.02]">
                    <Td>{draw.gameKey}</Td>
                    <Td>{draw.version}</Td>
                    <Td>{draw.bracketSize}</Td>
                    <Td>{draw.status}</Td>
                    <Td className="whitespace-nowrap text-xs text-muted">
                      {draw.createdAt.toISOString().slice(0, 10)}
                    </Td>
                  </tr>
                ))}
              </tbody>
            </Table>
          </TableWrap>
        )}

        {stages.length > 0 && (
          <div>
            <p className="mb-2 text-sm text-muted">Bracket stages</p>
            <div className="flex flex-wrap gap-2">
              {stages.map((stage) => (
                <span key={stage.id} className="rounded-md border border-line bg-white/[0.04] px-2 py-1 text-xs text-muted">
                  {stage.name}
                </span>
              ))}
            </div>
          </div>
        )}

        {matches.length > 0 && (
          <div>
            <p className="mb-2 text-sm text-muted">{matches.length} bracket matches</p>
            <p className="text-xs text-faint">
              Bracket match details are managed through the results workflow.
            </p>
          </div>
        )}
      </div>
    </div>
  );
}
