import type { Metadata } from "next";
import Link from "next/link";
import { desc } from "drizzle-orm";
import { ArrowUpRight, CalendarDays, Gamepad2, Plus, Trophy } from "lucide-react";
import { getDb } from "@/db";
import { seasons } from "@/db/schema";
import { SEASON_STATUSES } from "@/db/schema/season-config";
import { requireAdminPage } from "@/lib/auth/session";
import { hasPermission } from "@/lib/auth/permissions";
import { seasonStatusMeta } from "@/lib/seasons/status";
import { SeasonStatusBadge } from "@/components/admin/status-badge";
import { Button } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/feedback";
import { formatDate, formatDateTime } from "@/lib/datetime";
import { cn } from "@/lib/utils";

export const dynamic = "force-dynamic";

export const metadata: Metadata = { title: "Seasons" };

export default async function AdminSeasonsPage({
  searchParams,
}: {
  searchParams: Promise<{ status?: string }>;
}) {
  const admin = await requireAdminPage();
  const { status: statusFilter } = await searchParams;
  const canManage = hasPermission(admin, "seasons.manage");

  const db = await getDb();
  const allSeasons = await db.select().from(seasons).orderBy(desc(seasons.seasonNumber), desc(seasons.createdAt));
  const filtered =
    statusFilter && (SEASON_STATUSES as readonly string[]).includes(statusFilter)
      ? allSeasons.filter((s) => s.status === statusFilter)
      : allSeasons;

  return (
    <div className="space-y-7">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="eyebrow">Competition records</p>
          <h1 className="heading-display mt-2 text-3xl font-bold text-ink sm:text-4xl">Seasons</h1>
          <p className="mt-2 max-w-2xl text-sm text-muted">
            Every season is a permanent record. Draft and setup seasons can be edited; published
            seasons stay accessible and are never deleted.
          </p>
        </div>
        {canManage && (
          <Button asChild variant="primary" size="lg" className="shrink-0">
            <Link href="/admin/seasons/new">
              <Plus aria-hidden="true" /> New season
            </Link>
          </Button>
        )}
      </div>

      {/* Filter chips */}
      <div className="mask-fade-x -mx-1 flex gap-2 overflow-x-auto px-1 pb-1">
        <Link
          href="/admin/seasons"
          className={cn(
            "shrink-0 rounded-full border px-3.5 py-1.5 text-xs font-semibold transition-colors",
            !statusFilter
              ? "border-volt/40 bg-volt/10 text-volt"
              : "border-line bg-white/[0.03] text-muted hover:border-white/20 hover:text-ink",
          )}
        >
          All seasons ({allSeasons.length})
        </Link>
        {SEASON_STATUSES.map((status) => {
          const count = allSeasons.filter((s) => s.status === status).length;
          const meta = seasonStatusMeta(status);
          const active = statusFilter === status;
          return (
            <Link
              key={status}
              href={`/admin/seasons?status=${status}`}
              className={cn(
                "shrink-0 rounded-full border px-3.5 py-1.5 text-xs font-semibold transition-colors",
                active
                  ? "border-volt/40 bg-volt/10 text-volt"
                  : "border-line bg-white/[0.03] text-muted hover:border-white/20 hover:text-ink",
                count === 0 && !active && "opacity-45",
              )}
            >
              {meta.label} ({count})
            </Link>
          );
        })}
      </div>

      {filtered.length === 0 ? (
        <EmptyState
          icon={<Trophy className="size-5" aria-hidden="true" />}
          title={statusFilter ? "No seasons with that status" : "No seasons yet"}
          description={
            statusFilter
              ? "Try a different status filter, or view all seasons."
              : "Create your first season and walk through the 11-step Season Setup Wizard — identity, games, registration, calendar and more."
          }
          action={
            statusFilter ? (
              <Button asChild variant="secondary">
                <Link href="/admin/seasons">View all seasons</Link>
              </Button>
            ) : canManage ? (
              <Button asChild variant="primary">
                <Link href="/admin/seasons/new">
                  <Plus aria-hidden="true" /> Create season
                </Link>
              </Button>
            ) : undefined
          }
        />
      ) : (
        <div className="space-y-3">
          {filtered.map((season) => {
            const editable = ["draft", "setup", "ready"].includes(season.status);
            const meta = seasonStatusMeta(season.status);
            return (
              <article
                key={season.id}
                className="panel flex flex-col gap-5 rounded-2xl p-5 lg:flex-row lg:items-center lg:justify-between"
              >
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <SeasonStatusBadge status={season.status} isPaused={season.isPaused} size="sm" />
                    <span className="text-[0.66rem] font-semibold tracking-[0.16em] text-faint uppercase">
                      Season {String(season.seasonNumber).padStart(2, "0")}
                      {season.edition ? ` · ${season.edition}` : ""}
                    </span>
                    <span className="rounded-md border border-line bg-white/[0.03] px-1.5 py-0.5 font-mono text-[0.66rem] text-faint">
                      /seasons/{season.slug}
                    </span>
                  </div>
                  <h2 className="font-display mt-2 truncate text-xl font-semibold tracking-tight text-ink">
                    {season.name}
                  </h2>
                  <p className="mt-1.5 flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-muted">
                    <span className="inline-flex items-center gap-1.5">
                      <CalendarDays className="size-3.5 text-faint" aria-hidden="true" />
                      {season.startsAt ? formatDate(season.startsAt) : "Not scheduled"}
                      {season.endsAt ? ` → ${formatDate(season.endsAt)}` : ""}
                    </span>
                    <span>Updated {formatDateTime(season.updatedAt)}</span>
                    {season.publishedAt && <span>Published {formatDate(season.publishedAt)}</span>}
                  </p>
                  <p className="mt-1.5 text-xs text-faint">{meta.description}</p>
                </div>

                <div className="flex shrink-0 flex-wrap items-center gap-2 lg:flex-col lg:items-stretch">
                  {editable ? (
                    <Button asChild variant="primary" size="md">
                      <Link href={`/admin/seasons/${season.id}/setup`}>
                        Continue setup <ArrowUpRight aria-hidden="true" />
                      </Link>
                    </Button>
                  ) : (
                    <>
                      <Button asChild variant="secondary" size="md">
                        <Link href={`/admin/seasons/${season.id}`}>
                          Control room <ArrowUpRight aria-hidden="true" />
                        </Link>
                      </Button>
                      <Button asChild variant="ghost" size="md">
                        <Link href={`/seasons/${season.slug}`} target="_blank">
                          <Gamepad2 aria-hidden="true" /> Public hub
                        </Link>
                      </Button>
                    </>
                  )}
                </div>
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
}
