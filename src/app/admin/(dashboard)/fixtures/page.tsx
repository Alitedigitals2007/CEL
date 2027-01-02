import type { Metadata } from "next";
import { CalendarDays } from "lucide-react";
import { and, eq, inArray } from "drizzle-orm";
import { getDb } from "@/db";
import { requirePermissionPage } from "@/lib/auth/session";
import { participants, seasonGames, seasons } from "@/db/schema";
import { fixtures } from "@/db/schema/competition";
import { EmptyState, Table, TableWrap, Td, Th } from "@/components/ui/feedback";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { generateGroupFixturesAction, releaseFixturesAction, releaseAllFixturesAction } from "@/app/admin/competition-actions";

export const dynamic = "force-dynamic";

export const metadata: Metadata = { title: "Fixtures" };

function fixtureStatusVariant(status: string) {
  switch (status) {
    case "scheduled":
      return "outline";
    case "released":
      return "brand";
    case "awaiting_result":
    case "result_submitted":
      return "warning";
    case "disputed":
    case "cancelled":
    case "void":
      return "danger";
    case "approved":
      return "success";
    case "walkover":
      return "volt";
    default:
      return "outline";
  }
}

export default async function AdminFixturesPage({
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
        .select({ seasonId: seasonGames.seasonId, gameKey: seasonGames.gameKey, name: seasonGames.name })
        .from(seasonGames)
        .where(eq(seasonGames.seasonId, seasonId))
        .orderBy(seasonGames.sortOrder)
    : [];
  const gameKey = selGameKey ?? gameRows[0]?.gameKey ?? "";

  const fixtureRows = seasonId && gameKey
    ? await db
        .select()
        .from(fixtures)
        .where(and(eq(fixtures.seasonId, seasonId), eq(fixtures.gameKey, gameKey)))
        .orderBy(fixtures.scheduledDate, fixtures.matchNumber)
    : [];

  const participantIds = [
    ...new Set(
      fixtureRows
        .flatMap((f) => [f.homeParticipantId, f.awayParticipantId])
        .filter((v): v is string => Boolean(v)),
    ),
  ];
  const nameRows = participantIds.length
    ? await db
        .select({ id: participants.id, fullName: participants.fullName })
        .from(participants)
        .where(inArray(participants.id, participantIds))
    : [];
  const names = new Map(nameRows.map((r) => [r.id, r.fullName]));

  return (
    <div className="space-y-7">
      <div>
        <p className="eyebrow">Competition</p>
        <h1 className="heading-display mt-2 text-3xl font-bold text-ink sm:text-4xl">Fixtures</h1>
        <p className="mt-2 max-w-2xl text-sm text-muted">
          Round-robin fixtures per game. Generate fixtures after groups are allocated, then release
          them daily so players can play. Daily automatic release also runs through the maintenance cron.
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
        <div className="flex flex-wrap gap-3">
          <form
            action={async () => {
              "use server";
              await generateGroupFixturesAction({ seasonId, gameKey, groupIds: [] });
            }}
          >
            <Button type="submit" variant="primary" size="sm">Generate fixtures</Button>
          </form>
          <form
            action={async () => {
              "use server";
              const today = new Date().toISOString().slice(0, 10);
              await releaseFixturesAction({ seasonId, releaseDate: today });
            }}
          >
            <Button type="submit" variant="secondary" size="sm">Release today</Button>
          </form>
          <form
            action={async () => {
              "use server";
              await releaseAllFixturesAction({ seasonId, gameKey });
            }}
          >
            <Button type="submit" variant="secondary" size="sm">Release all</Button>
          </form>
        </div>
      )}

      <div className="mt-8">
        <p className="mb-4 text-sm text-muted">{fixtureRows.length} fixtures</p>
        {fixtureRows.length === 0 ? (
          <EmptyState icon={<CalendarDays className="size-5" aria-hidden="true" />} title="No fixtures yet" />
        ) : (
          <TableWrap>
            <Table>
              <thead>
                <tr>
                  <Th>Date</Th>
                  <Th>Round</Th>
                  <Th>Home</Th>
                  <Th>Away</Th>
                  <Th>Status</Th>
                </tr>
              </thead>
              <tbody>
                {fixtureRows.map((f) => (
                  <tr key={f.id} className="transition-colors hover:bg-white/[0.02]">
                    <Td className="whitespace-nowrap text-xs">{f.scheduledDate}</Td>
                    <Td className="text-xs text-muted">
                      {f.stage} · R{f.roundNumber}
                    </Td>
                    <Td>{f.homeParticipantId ? names.get(f.homeParticipantId) ?? f.homeParticipantId : "—"}</Td>
                    <Td>{f.awayParticipantId ? names.get(f.awayParticipantId) ?? f.awayParticipantId : "—"}</Td>
                    <Td>
                      <Badge variant={fixtureStatusVariant(f.status)} size="sm">
                        {f.status.replaceAll("_", " ").toUpperCase()}
                      </Badge>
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
