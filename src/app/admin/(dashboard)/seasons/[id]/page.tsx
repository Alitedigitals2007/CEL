import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import {
  ArrowUpRight,
  CalendarDays,
  Check,
  CircleAlert,
  ExternalLink,
  Eye,
  EyeOff,
  ListChecks,
  Settings2,
  ShieldCheck,
} from "lucide-react";
import { requireAdminPage } from "@/lib/auth/session";
import { hasPermission } from "@/lib/auth/permissions";
import {
  computeReviewFromBundle,
  loadSeasonBundle,
} from "@/lib/seasons/setup-service";
import { PUBLIC_STATUSES } from "@/lib/seasons/public-queries";
import { seasonStatusMeta } from "@/lib/seasons/status";
import { SeasonStatusBadge } from "@/components/admin/status-badge";
import { SeasonControls } from "@/components/admin/season-controls";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Progress } from "@/components/ui/feedback";
import { formatDate, formatDateTime } from "@/lib/datetime";
import { formatNaira } from "@/lib/utils";
import type { SeasonStatus } from "@/db/schema/season-config";
import { cn } from "@/lib/utils";

export const dynamic = "force-dynamic";

export const metadata: Metadata = { title: "Season control room" };

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

const PHASES: {
  key: string;
  label: string;
  statuses: SeasonStatus[];
}[] = [
  { key: "setup", label: "Setup", statuses: ["draft", "setup", "ready"] },
  { key: "upcoming", label: "Upcoming", statuses: ["upcoming"] },
  { key: "registration_open", label: "Registration open", statuses: ["registration_open"] },
  { key: "registration_closed", label: "Registration closed", statuses: ["registration_closed"] },
  { key: "preparation", label: "Preparation", statuses: ["preparation"] },
  { key: "live", label: "Live", statuses: ["live"] },
  { key: "completed", label: "Completed", statuses: ["completed"] },
  { key: "archived", label: "Archived", statuses: ["archived"] },
];

function FactRow({
  label,
  children,
}: {
  label: string;
  children: React.ReactNode;
}) {
  return (
    <div className="flex items-baseline justify-between gap-4 border-b border-line/70 py-2.5 last:border-b-0">
      <dt className="shrink-0 text-xs text-faint">{label}</dt>
      <dd className="min-w-0 text-right text-sm font-medium text-ink">{children}</dd>
    </div>
  );
}

export default async function SeasonControlRoomPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const admin = await requireAdminPage();
  const { id } = await params;
  if (!UUID_RE.test(id)) notFound();

  const bundle = await loadSeasonBundle(id);
  if (!bundle) notFound();

  const { season, config, games, progress } = bundle;
  const review = computeReviewFromBundle(bundle);
  const meta = seasonStatusMeta(season.status);
  const canManage = hasPermission(admin, "seasons.manage");
  const canPublish = hasPermission(admin, "seasons.publish");
  const canArchive = hasPermission(admin, "seasons.archive");

  const permissions: Record<string, boolean> = {
    "seasons.manage": canManage,
    "seasons.publish": canPublish,
    "seasons.archive": canArchive,
  };

  const editable = ["draft", "setup", "ready"].includes(season.status);
  const isPublic = (PUBLIC_STATUSES as string[]).includes(season.status) && config.branding.isPublic;
  const enabledGames = games.filter((g) => g.enabled);
  const completedSteps = progress?.completedSteps?.length ?? 0;
  const setupPct = Math.min(100, Math.round((completedSteps / 10) * 100));
  const fees = Array.from(new Set(enabledGames.map((g) => formatNaira(g.feeKobo))));
  const currentPhaseIndex = Math.max(
    0,
    PHASES.findIndex((phase) => phase.statuses.includes(season.status)),
  );

  const wizardLabel = editable ? "Continue setup" : "View setup";

  return (
    <div className="space-y-6">
      <nav aria-label="Breadcrumb" className="flex flex-wrap items-center gap-1.5 text-sm text-muted">
        <Link href="/admin/seasons" className="transition-colors hover:text-ink">
          Seasons
        </Link>
        <span className="text-faint" aria-hidden="true">
          /
        </span>
        <span className="truncate text-ink">{season.name}</span>
        <span className="text-faint" aria-hidden="true">
          /
        </span>
        <span className="text-faint">Control room</span>
      </nav>

      {/* Header */}
      <section className="panel-strong relative overflow-hidden rounded-3xl p-6 sm:p-8">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -top-24 -right-20 size-64 rounded-full bg-brand/20 blur-[90px]"
        />
        <div className="relative flex flex-col gap-5 lg:flex-row lg:items-start lg:justify-between">
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <SeasonStatusBadge status={season.status} isPaused={season.isPaused} size="md" />
              <Badge variant="outline" size="sm">
                Season {String(season.seasonNumber).padStart(2, "0")}
                {season.edition ? ` · ${season.edition}` : ""}
              </Badge>
              <span className="rounded-md border border-line bg-white/[0.03] px-1.5 py-0.5 font-mono text-[0.68rem] text-faint">
                /seasons/{season.slug}
              </span>
            </div>
            <h1 className="heading-display mt-3 text-3xl font-bold text-ink sm:text-4xl">
              {season.name}
            </h1>
            <p className="mt-2 max-w-2xl text-sm leading-relaxed text-muted">
              {meta.description}
              {season.description ? ` ${season.description}` : ""}
            </p>
            <p className="mt-4 flex flex-wrap items-center gap-x-4 gap-y-1.5 text-xs text-muted">
              <span className="inline-flex items-center gap-1.5">
                <CalendarDays className="size-3.5 text-faint" aria-hidden="true" />
                {season.startsAt ? formatDate(season.startsAt) : "Not scheduled"}
                {season.endsAt ? ` → ${formatDate(season.endsAt)}` : ""}
              </span>
              {season.publishedAt && <span>Published {formatDateTime(season.publishedAt)}</span>}
              <span>Updated {formatDateTime(season.updatedAt)}</span>
            </p>
          </div>

          <div className="flex shrink-0 flex-wrap gap-2">
            <Button asChild variant={editable ? "primary" : "secondary"} size="md">
              <Link href={`/admin/seasons/${season.id}/setup`}>
                <Settings2 aria-hidden="true" /> {wizardLabel}
              </Link>
            </Button>
            {isPublic && (
              <Button asChild variant="ghost" size="md">
                <Link href={`/seasons/${season.slug}`} target="_blank">
                  Public hub <ExternalLink aria-hidden="true" />
                </Link>
              </Button>
            )}
          </div>
        </div>
      </section>

      {/* Lifecycle */}
      <section className="panel rounded-2xl p-4 sm:p-5">
        <div className="mb-3 flex items-center justify-between gap-3">
          <h2 className="font-display text-sm font-semibold tracking-tight text-ink">
            Season lifecycle
          </h2>
          <span className="text-[0.68rem] text-faint">
            Archived seasons remain publicly accessible and are never deleted.
          </span>
        </div>
        <ol className="mask-fade-x -mx-1 flex items-center gap-1 overflow-x-auto px-1 pb-1">
          {PHASES.map((phase, index) => {
            const done = index < currentPhaseIndex;
            const current = index === currentPhaseIndex;
            return (
              <li key={phase.key} className="flex shrink-0 items-center">
                <span
                  aria-current={current ? "step" : undefined}
                  className={cn(
                    "flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-xs font-semibold whitespace-nowrap",
                    current
                      ? "border-volt/50 bg-volt/12 text-volt"
                      : done
                        ? "border-volt/20 bg-volt/[0.04] text-muted"
                        : "border-line bg-white/[0.02] text-faint",
                  )}
                >
                  <span
                    className={cn(
                      "flex size-4 items-center justify-center rounded-full text-[0.58rem] font-bold tabular-nums",
                      current
                        ? "bg-volt text-night-950"
                        : done
                          ? "bg-volt/20 text-volt"
                          : "bg-white/[0.06] text-faint",
                    )}
                  >
                    {done ? <Check className="size-2.5" aria-hidden="true" /> : index + 1}
                  </span>
                  {phase.label}
                </span>
                {index < PHASES.length - 1 && (
                  <span
                    aria-hidden="true"
                    className={cn(
                      "mx-1 h-px w-4 sm:w-6",
                      done ? "bg-volt/30" : "bg-line",
                    )}
                  />
                )}
              </li>
            );
          })}
        </ol>
      </section>

      <div className="grid gap-6 lg:grid-cols-[1.15fr_0.85fr] lg:items-start">
        {/* Actions */}
        <section className="panel-strong rounded-3xl p-6 sm:p-7">
          <div className="mb-5 flex items-start gap-3">
            <span className="flex size-10 shrink-0 items-center justify-center rounded-xl border border-line bg-white/[0.04] text-volt">
              <ListChecks className="size-4.5" aria-hidden="true" />
            </span>
            <div>
              <h2 className="font-display text-xl font-semibold tracking-tight text-ink">
                Status &amp; next steps
              </h2>
              <p className="mt-0.5 text-sm text-muted">
                Move the season through its lifecycle. Every action is permission-checked and written
                to the audit log.
              </p>
            </div>
          </div>

          <SeasonControls
            seasonId={season.id}
            seasonName={season.name}
            status={season.status}
            isPaused={season.isPaused}
            hasPermission={permissions}
          />
        </section>

        {/* Snapshot */}
        <aside className="space-y-4">
          <section className="panel rounded-3xl p-6">
            <div className="flex items-center justify-between gap-3">
              <h2 className="font-display text-lg font-semibold tracking-tight text-ink">
                Setup readiness
              </h2>
              <Badge variant={review.readyToPublish ? "success" : "danger"} dot size="sm">
                {review.readyToPublish ? "Valid" : `${review.errors.length} error${review.errors.length === 1 ? "" : "s"}`}
              </Badge>
            </div>
            <div className="mt-4">
              <div className="mb-1.5 flex items-center justify-between text-[0.68rem] text-faint">
                <span>
                  {completedSteps} of 10 steps saved · step {Math.min(progress?.currentStep ?? 1, 11)} of 11
                </span>
                <span className="tabular-nums">{setupPct}%</span>
              </div>
              <Progress
                value={setupPct}
                label="Setup progress"
                barClassName={setupPct === 100 ? "bg-volt" : "bg-brand"}
              />
            </div>

            {!review.readyToPublish && (
              <div className="mt-4 flex items-start gap-2.5 rounded-xl border border-danger/25 bg-danger/[0.06] px-3.5 py-3 text-xs text-danger">
                <CircleAlert className="mt-0.5 size-3.5 shrink-0" aria-hidden="true" />
                <div className="min-w-0">
                  <p className="font-medium">
                    {review.errors.length} validation error{review.errors.length === 1 ? "" : "s"} block
                    publishing
                  </p>
                  <p className="mt-0.5 leading-relaxed text-danger/80">{review.errors[0]?.message}</p>
                  <Link
                    href={`/admin/seasons/${season.id}/setup`}
                    className="mt-1.5 inline-flex items-center gap-1 font-semibold underline underline-offset-2"
                  >
                    Open the review step <ArrowUpRight className="size-3" aria-hidden="true" />
                  </Link>
                </div>
              </div>
            )}
            {review.readyToPublish && review.warnings.length > 0 && (
              <p className="mt-4 rounded-xl border border-warning/25 bg-warning/[0.06] px-3.5 py-2.5 text-xs text-warning">
                Passing with {review.warnings.length} warning{review.warnings.length === 1 ? "" : "s"}.
              </p>
            )}
          </section>

          <section className="panel rounded-3xl p-6">
            <h2 className="font-display text-lg font-semibold tracking-tight text-ink">
              Season at a glance
            </h2>
            <dl className="mt-3">
              <FactRow label="Competition window">
                {season.startsAt ? formatDate(season.startsAt) : "TBC"}
                {season.endsAt ? ` → ${formatDate(season.endsAt)}` : ""}
              </FactRow>
              <FactRow label="Registration">
                {season.registrationOpensAt ? formatDate(season.registrationOpensAt) : "TBC"}
                {season.registrationClosesAt ? ` → ${formatDate(season.registrationClosesAt)}` : ""}
              </FactRow>
              <FactRow label="Games enabled">
                {enabledGames.length} of {games.length}
              </FactRow>
              <FactRow label="Entry fees">{fees.length > 0 ? fees.join(", ") : "—"}</FactRow>
              <FactRow label="Groups & daily cap">
                {config.groups.groupCount} groups · max {config.groups.maxMatchesPerParticipantPerDay}/player/day
              </FactRow>
              <FactRow label="Daily rhythm">
                Release {config.calendar.dailyFixtureReleaseTime} · deadline {config.calendar.dailyMatchDeadline}
              </FactRow>
              <FactRow label="Overall Championship">
                Min {config.championship.minGamesForOverall} games · {config.championship.pointsScale.length} point bands
              </FactRow>
              <FactRow label="Public visibility">
                {config.branding.isPublic ? (
                  <span className="inline-flex items-center gap-1.5 text-success">
                    <Eye className="size-3.5" aria-hidden="true" /> Public when published
                  </span>
                ) : (
                  <span className="inline-flex items-center gap-1.5 text-muted">
                    <EyeOff className="size-3.5" aria-hidden="true" /> Hidden from public
                  </span>
                )}
              </FactRow>
            </dl>

            <div className="mt-4 flex items-start gap-2.5 rounded-xl border border-line bg-white/[0.02] px-3.5 py-3 text-xs leading-relaxed text-muted">
              <ShieldCheck className="mt-0.5 size-3.5 shrink-0 text-volt" aria-hidden="true" />
              <p>
                {editable
                  ? "Setup can be edited until the season is published. Publishing locks ordinary edits."
                  : "This season is published — setup is locked. Critical changes require an audited change request."}
              </p>
            </div>
          </section>
        </aside>
      </div>
    </div>
  );
}
