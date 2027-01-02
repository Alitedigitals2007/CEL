import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import {
  Activity,
  ArrowUpRight,
  CalendarDays,
  ClipboardList,
  History,
  Plus,
  Radio,
  ShieldAlert,
  Trophy,
  UserPlus,
} from "lucide-react";
import { getSessionAdmin } from "@/lib/auth/session";
import { hasPermission } from "@/lib/auth/permissions";
import { listAdminSeasons, listAuditLogs } from "@/lib/seasons/admin-queries";
import { wipeDatabaseAction } from "@/app/admin/wipe-database";
import { SeasonStatusBadge } from "@/components/admin/status-badge";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { EmptyState, Progress } from "@/components/ui/feedback";
import { formatDate, formatDateTime } from "@/lib/datetime";
import { cn } from "@/lib/utils";

export const dynamic = "force-dynamic";

export const metadata: Metadata = { title: "Dashboard" };

function actionTone(action: string): string {
  if (action.includes("published") || action.includes("launch")) return "bg-volt/15 text-volt";
  if (action.includes("paused") || action.includes("ready")) return "bg-warning/15 text-warning";
  if (action.includes("login") || action.includes("logout")) return "bg-white/[0.06] text-muted";
  if (action.includes("created")) return "bg-brand/15 text-[color:var(--accent)]";
  return "bg-success/15 text-success";
}

export default async function AdminDashboardPage({
  searchParams,
}: {
  searchParams: Promise<{ denied?: string }>;
}) {
  const admin = await getSessionAdmin();
  if (!admin) redirect("/admin/login");
  const { denied } = await searchParams;

  const canManage = hasPermission(admin, "seasons.manage");
  const canViewAudit = hasPermission(admin, "audit.view");
  const [seasons, logs] = await Promise.all([
    listAdminSeasons(),
    canViewAudit ? listAuditLogs(8) : Promise.resolve([]),
  ]);

  const stats = {
    total: seasons.length,
    live: seasons.filter((s) => s.status === "live").length,
    registration: seasons.filter((s) => s.status === "registration_open").length,
    inSetup: seasons.filter((s) => ["draft", "setup", "ready"].includes(s.status)).length,
    published: seasons.filter((s) => s.publishedAt).length,
  };

  const statCards = [
    {
      label: "Total seasons",
      value: stats.total,
      caption: `${stats.published} published`,
      icon: Trophy,
      tone: "text-[color:var(--accent)] bg-brand/12 border-brand/25",
    },
    {
      label: "Live now",
      value: stats.live,
      caption: stats.live > 0 ? "Competition underway" : "No live competition",
      icon: Radio,
      tone: "text-danger bg-danger/12 border-danger/25",
    },
    {
      label: "Registration open",
      value: stats.registration,
      caption: stats.registration > 0 ? "Accepting players" : "No open window",
      icon: UserPlus,
      tone: "text-volt bg-volt/12 border-volt/25",
    },
    {
      label: "In setup",
      value: stats.inSetup,
      caption: "Drafts, setup & ready",
      icon: ClipboardList,
      tone: "text-warning bg-warning/12 border-warning/25",
    },
  ];

  return (
    <div className="space-y-8">
      {/* Header */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="eyebrow">Operations</p>
          <h1 className="heading-display mt-2 text-3xl font-bold text-ink sm:text-4xl">
            Welcome back, {admin.name.split(" ")[0]}.
          </h1>
          <p className="mt-2 text-sm text-muted">
            {seasons.length === 0
              ? "Create your first season to get started."
              : `You have ${stats.inSetup} season${stats.inSetup === 1 ? "" : "s"} in setup and ${stats.registration} open registration window${stats.registration === 1 ? "" : "s"}.`}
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

      {denied && (
        <div
          role="alert"
          className="flex items-start gap-3 rounded-2xl border border-warning/30 bg-warning/10 px-5 py-4 text-sm text-warning"
        >
          <ShieldAlert className="mt-0.5 size-4.5 shrink-0" aria-hidden="true" />
          <div>
            <p className="font-semibold">Access denied</p>
            <p className="mt-0.5 text-warning/80">
              Your role does not include permission for that area. Ask a Super Admin if you need it.
            </p>
          </div>
        </div>
      )}

      {/* Stats */}
      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        {statCards.map((card) => {
          const Icon = card.icon;
          return (
            <div key={card.label} className="panel rounded-2xl p-5">
              <div className="flex items-center justify-between">
                <p className="text-[0.66rem] font-semibold tracking-[0.16em] text-faint uppercase">
                  {card.label}
                </p>
                <span className={cn("flex size-9 items-center justify-center rounded-xl border", card.tone)}>
                  <Icon className="size-4" aria-hidden="true" />
                </span>
              </div>
              <p className="font-display mt-3 text-4xl font-bold tracking-tight text-ink tabular-nums">
                {card.value}
              </p>
              <p className="mt-1 text-xs text-muted">{card.caption}</p>
            </div>
          );
        })}
      </div>

      {canManage && (
        <div className="panel rounded-2xl p-5">
          <div className="flex items-center justify-between gap-3">
            <div>
              <h2 className="font-display text-xl font-semibold tracking-tight text-ink">Danger zone</h2>
              <p className="mt-0.5 text-sm text-muted">Clears every non-admin table. Admins, roles, sessions and audit log are kept.</p>
            </div>
            <form action={async (formData: FormData) => {
              await wipeDatabaseAction();
            }} onSubmit={(e) => {
              if (!window.confirm("This deletes all seasons, games, groups, registrations, payments and fixtures. Cannot be undone.")) {
                e.preventDefault();
              }
            }}>
              <Button type="submit" variant="danger-outline" size="sm">
                Wipe database
              </Button>
            </form>
          </div>
        </div>
      )}

      <div className="grid gap-6 lg:grid-cols-[1.25fr_0.75fr]">
        {/* Seasons */}
        <section>
          <div className="mb-4 flex items-center justify-between gap-3">
            <h2 className="font-display text-xl font-semibold tracking-tight text-ink">Seasons</h2>
            <Link
              href="/admin/seasons"
              className="inline-flex items-center gap-1 text-sm font-medium text-muted transition-colors hover:text-ink"
            >
              View all <ArrowUpRight className="size-3.5" aria-hidden="true" />
            </Link>
          </div>

          {seasons.length === 0 ? (
            <EmptyState
              icon={<Trophy className="size-5" aria-hidden="true" />}
              title="No seasons yet"
              description="Seasons hold every competition record in CEL. Create your first season and walk through the 11-step setup wizard."
              action={
                canManage ? (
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
              {seasons.slice(0, 4).map((season) => {
                const editable = ["draft", "setup", "ready"].includes(season.status);
                const editablePct = Math.min(100, Math.round((Math.max(season.completedSteps.length, 0) / 10) * 100));
                return (
                  <article key={season.id} className="panel rounded-2xl p-5">
                    <div className="flex flex-wrap items-start justify-between gap-3">
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-2">
                          <SeasonStatusBadge status={season.status} isPaused={season.isPaused} size="sm" />
                          <span className="text-[0.66rem] font-semibold tracking-[0.16em] text-faint uppercase">
                            S{String(season.seasonNumber).padStart(2, "0")}
                            {season.edition ? ` · ${season.edition}` : ""}
                          </span>
                        </div>
                        <h3 className="font-display mt-2 truncate text-lg font-semibold tracking-tight text-ink">
                          {season.name}
                        </h3>
                        <p className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-muted">
                          <span className="inline-flex items-center gap-1.5">
                            <CalendarDays className="size-3.5 text-faint" aria-hidden="true" />
                            {season.startsAt ? formatDate(season.startsAt) : "No competition dates yet"}
                            {season.endsAt ? ` → ${formatDate(season.endsAt)}` : ""}
                          </span>
                          <span>
                            {season.enabledGames} of {season.totalGames} games enabled
                          </span>
                        </p>
                      </div>
                      <div className="flex shrink-0 flex-wrap gap-2">
                        {editable ? (
                          <Button asChild size="sm" variant="secondary">
                            <Link href={`/admin/seasons/${season.id}/setup`}>
                              Open setup <ArrowUpRight aria-hidden="true" />
                            </Link>
                          </Button>
                        ) : (
                          <>
                            <Button asChild size="sm" variant="secondary">
                              <Link href={`/admin/seasons/${season.id}`}>Control room</Link>
                            </Button>
                            <Button asChild size="sm" variant="ghost">
                              <Link href={`/seasons/${season.slug}`} target="_blank">
                                Hub
                              </Link>
                            </Button>
                          </>
                        )}
                      </div>
                    </div>

                    {editable && (
                      <div className="mt-4">
                        <div className="mb-1.5 flex items-center justify-between text-[0.68rem] text-faint">
                          <span>
                            Step {Math.min(season.currentStep, 11)} of 11 ·{" "}
                            {season.completedSteps.length}/10 steps saved
                          </span>
                          <span className="tabular-nums">{editablePct}%</span>
                        </div>
                        <Progress value={editablePct} label={`${season.name} setup progress`} barClassName="bg-brand" />
                      </div>
                    )}
                  </article>
                );
              })}
            </div>
          )}
        </section>

        {/* Recent activity */}
        <section>
          <div className="mb-4 flex items-center justify-between gap-3">
            <h2 className="font-display text-xl font-semibold tracking-tight text-ink">Recent activity</h2>
            {canViewAudit ? (
              <Link
                href="/admin/audit"
                className="inline-flex items-center gap-1 text-sm font-medium text-muted transition-colors hover:text-ink"
              >
                Audit log <ArrowUpRight className="size-3.5" aria-hidden="true" />
              </Link>
            ) : (
              <span className="text-xs text-faint">Restricted</span>
            )}
          </div>

          <div className="panel rounded-2xl p-5">
            {logs.length === 0 ? (
              <div className="flex flex-col items-center py-8 text-center">
                <History className="size-6 text-faint" aria-hidden="true" />
                <p className="mt-3 text-sm font-medium text-ink">No activity yet</p>
                <p className="mt-1 text-xs text-muted">
                  {canViewAudit
                    ? "Important admin actions will be recorded here."
                    : "Audit entries are visible to administrators with the audit.view permission."}
                </p>
              </div>
            ) : (
              <ol className="space-y-4">
                {logs.map((log) => (
                  <li key={log.id} className="flex gap-3">
                    <span
                      className={cn(
                        "mt-0.5 flex size-8 shrink-0 items-center justify-center rounded-xl",
                        actionTone(log.action),
                      )}
                    >
                      <Activity className="size-3.5" aria-hidden="true" />
                    </span>
                    <div className="min-w-0 flex-1">
                      <p className="text-sm leading-snug font-medium text-ink">{log.summary}</p>
                      <p className="mt-0.5 flex flex-wrap items-center gap-x-2 text-[0.68rem] text-faint">
                        <span>{log.adminName ?? "System"}</span>
                        <span aria-hidden="true">·</span>
                        <span>{formatDateTime(log.createdAt)}</span>
                      </p>
                    </div>
                  </li>
                ))}
              </ol>
            )}
          </div>

          <div className="panel mt-4 rounded-2xl p-5">
            <p className="text-[0.66rem] font-semibold tracking-[0.16em] text-faint uppercase">Your access</p>
            <div className="mt-3 flex flex-wrap gap-1.5">
              {admin.isSuperAdmin && <Badge variant="volt">Super Admin</Badge>}
              {admin.roles.map((role) => (
                <Badge key={role.key} variant="outline">
                  {role.name}
                </Badge>
              ))}
            </div>
            <p className="mt-3 text-xs leading-relaxed text-muted">
              {admin.isSuperAdmin
                ? "Full access to every season, role and administrative action."
                : `${admin.permissions.length} permissions granted through your assigned role(s).`}
            </p>
          </div>
        </section>
      </div>
    </div>
  );
}
