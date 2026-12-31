"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  AlertTriangle,
  ArrowUpRight,
  BadgeCheck,
  CalendarDays,
  Check,
  ChevronLeft,
  ChevronRight,
  CircleAlert,
  ClipboardList,
  Crown,
  ExternalLink,
  Gamepad2,
  GitBranch,
  ListOrdered,
  Lock,
  Palette,
  Rocket,
  Save,
  ShieldCheck,
  Sparkles,
  Users,
  type LucideIcon,
} from "lucide-react";
import { toast } from "sonner";
import {
  markSeasonReadyAction,
  publishSeasonAction,
  saveSetupStepAction,
} from "@/app/admin/actions";
import { SETUP_STEPS } from "@/db/schema/season-config";
import type { SeasonSetupFormState } from "@/lib/validation/season-setup";
import type { WizardState } from "@/lib/seasons/setup-mapping";
import type { ReviewResult } from "@/lib/seasons/review";
import type { ValidationIssue } from "@/lib/seasons/feasibility";
import { cn, formatNaira } from "@/lib/utils";
import { formatDateTime } from "@/lib/datetime";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { Progress } from "@/components/ui/feedback";
import { SeasonStatusBadge } from "@/components/admin/status-badge";
import {
  BrandingStepForm,
  CalendarStepForm,
  ChampionshipStepForm,
  GamesStepForm,
  GroupsStepForm,
  IdentityStepForm,
  KnockoutStepForm,
  OperationsStepForm,
  RegistrationStepForm,
  ResultsStepForm,
} from "./step-forms";

const STEP_ICONS: Record<number, LucideIcon> = {
  1: Sparkles,
  2: Gamepad2,
  3: ClipboardList,
  4: CalendarDays,
  5: ListOrdered,
  6: GitBranch,
  7: ShieldCheck,
  8: Crown,
  9: Palette,
  10: Users,
  11: Rocket,
};

const REVIEW_STEP = 11;

export interface AdminOption {
  id: string;
  name: string;
  email: string;
}

function buildStepPayload(form: SeasonSetupFormState, step: number): unknown {
  switch (step) {
    case 1:
      return form.identity;
    case 2:
      return { games: form.games };
    case 3:
      return form.registration;
    case 4:
      return form.calendar;
    case 5:
      return form.groups;
    case 6:
      return form.knockout;
    case 7:
      return form.results;
    case 8:
      return form.championship;
    case 9:
      return form.branding;
    case 10:
      return form.operations;
    default:
      return null;
  }
}

/** Map a review issue path (e.g. "games.0.capacity") to the wizard step that owns it. */
export function issueStep(path: string): number {
  if (path.startsWith("identity.") || path === "slug" || path === "season") return 1;
  if (path.startsWith("games")) return 2;
  if (path.startsWith("registration")) return 3;
  if (path.startsWith("calendar")) return 4;
  if (path.startsWith("groups")) return 5;
  if (path.startsWith("knockout")) return 6;
  if (path.startsWith("results")) return 7;
  if (path.startsWith("championship") || path.startsWith("champion")) return 8;
  if (path.startsWith("branding")) return 9;
  if (path.startsWith("operations")) return 10;
  return 11;
}

function IssueList({
  issues,
  tone,
  onFix,
}: {
  issues: ValidationIssue[];
  tone: "error" | "warning";
  onFix?: (step: number) => void;
}) {
  const styles =
    tone === "error"
      ? "border-danger/25 bg-danger/[0.06] text-danger"
      : "border-warning/25 bg-warning/[0.06] text-warning";
  return (
    <ul className="space-y-2">
      {issues.map((issue, index) => {
        const step = issueStep(issue.path);
        return (
          <li
            key={`${issue.path}-${index}`}
            className={cn("flex items-start gap-3 rounded-xl border px-4 py-3 text-sm", styles)}
          >
            {tone === "error" ? (
              <CircleAlert className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
            ) : (
              <AlertTriangle className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
            )}
            <div className="min-w-0 flex-1">
              <p className="leading-snug">{issue.message}</p>
              <p className="mt-1 font-mono text-[0.66rem] opacity-70">{issue.path}</p>
            </div>
            {onFix && step <= 10 && (
              <button
                type="button"
                onClick={() => onFix(step)}
                className="shrink-0 rounded-lg border border-current/30 px-2.5 py-1 text-xs font-semibold transition-colors hover:bg-white/10"
              >
                Fix
              </button>
            )}
          </li>
        );
      })}
    </ul>
  );
}

function SummaryRow({ label, value }: { label: string; value: React.ReactNode }) {
  return (
    <div className="flex items-baseline justify-between gap-4 border-b border-line/70 py-2 last:border-b-0">
      <dt className="shrink-0 text-xs text-faint">{label}</dt>
      <dd className="min-w-0 text-right text-sm font-medium text-ink">{value}</dd>
    </div>
  );
}

export function SeasonWizard({
  initialState,
  initialReview,
  canManage,
  canPublish,
  adminOptions,
}: {
  initialState: WizardState;
  initialReview: ReviewResult;
  canManage: boolean;
  canPublish: boolean;
  adminOptions: AdminOption[];
}) {
  const router = useRouter();
  const [state, setState] = React.useState<WizardState>(initialState);
  const [review, setReview] = React.useState<ReviewResult>(initialReview);
  const [step, setStep] = React.useState<number>(() => {
    const current = initialState.progress.currentStep;
    return Math.min(Math.max(1, current || 1), REVIEW_STEP);
  });
  const [errors, setErrors] = React.useState<Record<string, string>>({});
  const [dirty, setDirty] = React.useState(false);
  const [saving, setSaving] = React.useState(false);
  const [markingReady, setMarkingReady] = React.useState(false);
  const [publishing, setPublishing] = React.useState(false);
  const [publishOpen, setPublishOpen] = React.useState(false);

  const form = state.form;
  const setupEditable =
    state.status === "draft" || state.status === "setup" || state.status === "ready";
  const canEdit = canManage && setupEditable;
  const completed = React.useMemo(() => new Set(state.progress.completedSteps), [state.progress.completedSteps]);
  const currentMeta = SETUP_STEPS.find((s) => s.step === step) ?? SETUP_STEPS[0];
  const savedPct = Math.round((Math.min(completed.size, 10) / 10) * 100);

  const updateSlice = React.useCallback(
    <K extends keyof SeasonSetupFormState>(key: K, value: SeasonSetupFormState[K]) => {
      setState((prev) => ({ ...prev, form: { ...prev.form, [key]: value } }));
      setDirty(true);
    },
    [],
  );

  const saveStep = React.useCallback(
    async (target: number, options?: { silent?: boolean }): Promise<boolean> => {
      if (target > 10) return true;
      const payload = buildStepPayload(state.form, target);
      setSaving(true);
      setErrors({});
      try {
        const result = await saveSetupStepAction(state.seasonId, target, payload);
        if (!result.ok) {
          setErrors(result.fieldErrors ?? {});
          if (result.issues) {
            setReview((prev) => ({ ...prev, errors: result.issues ?? prev.errors, readyToPublish: false }));
          }
          toast.error(result.error);
          return false;
        }
        setState(result.data.state);
        setReview(result.data.review);
        setDirty(false);
        if (!options?.silent) {
          toast.success(
            target === 10 ? "Step saved — all setup steps are saved" : `Step ${target} saved`,
            { description: result.data.review.readyToPublish ? "Validation passing — ready to publish." : undefined },
          );
        }
        return true;
      } catch (error) {
        console.error("[wizard] save failed", error);
        toast.error("Something went wrong while saving. Please try again.");
        return false;
      } finally {
        setSaving(false);
      }
    },
    [state.form, state.seasonId],
  );

  const jumpTo = React.useCallback(
    async (target: number) => {
      const clamped = Math.min(Math.max(1, target), REVIEW_STEP);
      if (clamped === step) return;
      if (step <= 10 && dirty) {
        if (!canEdit) {
          // Read-only or locked season: discard unsaved edits and just navigate.
          setErrors({});
          setDirty(false);
          setStep(clamped);
          return;
        }
        const ok = await saveStep(step, { silent: true });
        if (!ok) return;
      }
      setErrors({});
      setStep(clamped);
      if (typeof window !== "undefined") {
        window.scrollTo({ top: 0, behavior: "smooth" });
      }
    },
    [canEdit, dirty, saveStep, step],
  );

  const handleContinue = async () => {
    if (step >= REVIEW_STEP) return;
    const ok = await saveStep(step);
    if (!ok) return;
    setStep(Math.min(REVIEW_STEP, step + 1));
    if (typeof window !== "undefined") {
      window.scrollTo({ top: 0, behavior: "smooth" });
    }
  };

  const handleSaveDraft = async () => {
    if (step > 10) {
      toast.info("Everything is already saved — use Mark as Ready or Publish below.");
      return;
    }
    await saveStep(step);
  };

  const handleMarkReady = async () => {
    setMarkingReady(true);
    try {
      const result = await markSeasonReadyAction(state.seasonId);
      if (!result.ok) {
        if (result.issues) setReview((prev) => ({ ...prev, errors: result.issues ?? prev.errors, readyToPublish: false }));
        if (result.warnings) setReview((prev) => ({ ...prev, warnings: result.warnings ?? prev.warnings }));
        toast.error(result.error);
        return;
      }
      setState((prev) => ({ ...prev, status: result.data.status }));
      setReview(result.data.review);
      toast.success("Season marked as Ready", { description: "Validated and ready to publish whenever you are." });
      router.refresh();
    } catch (error) {
      console.error("[wizard] mark ready failed", error);
      toast.error("Could not mark the season ready. Please try again.");
    } finally {
      setMarkingReady(false);
    }
  };

  const handlePublish = async () => {
    setPublishing(true);
    try {
      const result = await publishSeasonAction(state.seasonId, true);
      if (!result.ok) {
        if (result.issues) setReview((prev) => ({ ...prev, errors: result.issues ?? prev.errors, readyToPublish: false }));
        toast.error(result.error);
        setPublishOpen(false);
        return;
      }
      // Lock the wizard immediately; the refreshed server props confirm the new state.
      setState((prev) => ({ ...prev, status: result.data.status }));
      setReview(result.data.review);
      setDirty(false);
      toast.success("Season published", {
        description:
          result.data.status === "registration_open"
            ? "Registration is now open to the public."
            : "The season is now publicly visible as Upcoming.",
      });
      setPublishOpen(false);
      router.refresh();
    } catch (error) {
      console.error("[wizard] publish failed", error);
      toast.error("Could not publish the season. Please try again.");
    } finally {
      setPublishing(false);
    }
  };

  const stepErrors = React.useMemo(() => {
    const map = new Map<number, number>();
    for (const issue of review.errors) {
      const s = issueStep(issue.path);
      map.set(s, (map.get(s) ?? 0) + 1);
    }
    return map;
  }, [review.errors]);

  const enabledGames = state.form.games.filter((g) => g.enabled);
  const randomDraw = state.form.knockout.drawMode;
  const autoOpen = state.form.registration.autoOpenRegistrationOnPublish;

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <SeasonStatusBadge status={state.status} size="md" />
            <span className="text-xs font-semibold tracking-[0.16em] text-faint uppercase">
              Season Setup Wizard
            </span>
          </div>
          <h1 className="heading-display mt-3 truncate text-3xl font-bold text-ink sm:text-4xl">
            {state.seasonName}
          </h1>
          <p className="mt-1.5 text-sm text-muted">
            {!setupEditable ? (
              <span>Published · setup locked — configuration is read-only</span>
            ) : dirty ? (
              <span className="text-warning">Unsaved changes on this step</span>
            ) : state.progress.lastSavedAt ? (
              <>Last saved {formatDateTime(state.progress.lastSavedAt)}</>
            ) : (
              "No changes saved yet"
            )}
            <span className="mx-2 text-faint">·</span>
            <span className="font-mono text-xs text-faint">/seasons/{state.seasonSlug}</span>
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {completed.size === 10 && (
            <Button
              type="button"
              variant="secondary"
              size="md"
              onClick={() => void jumpTo(REVIEW_STEP)}
            >
              <BadgeCheck aria-hidden="true" /> Go to review
            </Button>
          )}
        </div>
      </div>

      {/* Overall progress */}
      <div className="panel rounded-2xl p-4 sm:p-5">
        <div className="mb-2 flex items-center justify-between gap-3 text-xs">
          <span className="font-medium text-muted">
            {completed.size} of 10 setup steps saved
          </span>
          <span className="font-semibold text-ink tabular-nums">{savedPct}%</span>
        </div>
        <Progress
          value={savedPct}
          label="Setup progress"
          barClassName={savedPct === 100 ? "bg-volt" : "bg-brand"}
        />
      </div>

      {!setupEditable ? (
        <div className="flex flex-col gap-3 rounded-2xl border border-line bg-white/[0.02] px-5 py-4 text-sm text-muted sm:flex-row sm:items-center sm:justify-between">
          <p className="flex items-start gap-2.5">
            <Lock className="mt-0.5 size-4 shrink-0 text-faint" aria-hidden="true" />
            <span>
              This season has been published, so setup is locked. Critical settings can only be
              changed through an audited change request.
            </span>
          </p>
          <Button asChild variant="secondary" size="sm" className="shrink-0">
            <Link href={`/admin/seasons/${state.seasonId}`}>
              Control room <ArrowUpRight aria-hidden="true" />
            </Link>
          </Button>
        </div>
      ) : (
        !canManage && (
          <div className="flex items-start gap-3 rounded-2xl border border-warning/30 bg-warning/[0.07] px-5 py-4 text-sm text-warning">
            <AlertTriangle className="mt-0.5 size-4.5 shrink-0" aria-hidden="true" />
            <p>
              You have read-only access to this season. Ask a Super Admin or Season Manager for the{" "}
              <code className="font-mono text-xs">seasons.manage</code> permission to make changes.
            </p>
          </div>
        )
      )}

      {/* Mobile step pills */}
      <div className="mask-fade-x -mx-4 flex gap-2 overflow-x-auto px-4 pb-1 lg:hidden" aria-label="Wizard steps">
        {SETUP_STEPS.map((item) => {
          const active = item.step === step;
          const done = completed.has(item.step) && item.step <= 10;
          const hasErrors = stepErrors.has(item.step);
          return (
            <button
              key={item.step}
              type="button"
              onClick={() => void jumpTo(item.step)}
              aria-current={active ? "step" : undefined}
              className={cn(
                "flex shrink-0 items-center gap-2 rounded-full border px-3.5 py-2 text-xs font-semibold transition-colors",
                active
                  ? "border-volt/45 bg-volt/12 text-volt"
                  : "border-line bg-white/[0.03] text-muted hover:text-ink",
              )}
            >
              <span
                className={cn(
                  "flex size-4.5 items-center justify-center rounded-full text-[0.6rem]",
                  done ? "bg-volt text-night-950" : hasErrors ? "bg-danger text-night-950" : "bg-white/10",
                )}
              >
                {done ? <Check className="size-3" aria-hidden="true" /> : item.step}
              </span>
              {item.title}
            </button>
          );
        })}
      </div>

      <div className="grid gap-6 lg:grid-cols-[17.5rem_minmax(0,1fr)] lg:items-start">
        {/* Desktop step list */}
        <aside className="hidden lg:block">
          <nav aria-label="Wizard steps" className="panel sticky top-24 rounded-2xl p-2.5">
            <ol className="space-y-0.5">
              {SETUP_STEPS.map((item) => {
                const Icon = STEP_ICONS[item.step] ?? Sparkles;
                const active = item.step === step;
                const done = completed.has(item.step) && item.step <= 10;
                const errorCount = stepErrors.get(item.step) ?? 0;
                return (
                  <li key={item.step}>
                    <button
                      type="button"
                      onClick={() => void jumpTo(item.step)}
                      aria-current={active ? "step" : undefined}
                      className={cn(
                        "group flex w-full items-start gap-3 rounded-xl px-2.5 py-2.5 text-left transition-colors",
                        active ? "bg-volt/10" : "hover:bg-white/[0.04]",
                      )}
                    >
                      <span
                        className={cn(
                          "mt-0.5 flex size-7 shrink-0 items-center justify-center rounded-lg border text-[0.68rem] font-bold tabular-nums transition-colors",
                          active
                            ? "border-volt/50 bg-volt text-night-950"
                            : done
                              ? "border-volt/30 bg-volt/10 text-volt"
                              : "border-line bg-white/[0.03] text-faint",
                        )}
                      >
                        {done && !active ? <Check className="size-3.5" aria-hidden="true" /> : item.step}
                      </span>
                      <span className="min-w-0 flex-1">
                        <span className="flex items-center gap-2">
                          <span
                            className={cn(
                              "truncate text-sm font-medium",
                              active ? "text-ink" : "text-ink/80 group-hover:text-ink",
                            )}
                          >
                            {item.title}
                          </span>
                          {errorCount > 0 && (
                            <span
                              title={`${errorCount} validation issue${errorCount === 1 ? "" : "s"}`}
                              className="ml-auto flex size-4 shrink-0 items-center justify-center rounded-full bg-danger/20 text-[0.58rem] font-bold text-danger"
                            >
                              {errorCount}
                            </span>
                          )}
                        </span>
                        <span className="mt-0.5 hidden truncate text-[0.68rem] leading-snug text-faint xl:block">
                          {item.description}
                        </span>
                      </span>
                      <Icon
                        className={cn(
                          "mt-1 hidden size-3.5 shrink-0 xl:block",
                          active ? "text-volt" : "text-faint/60",
                        )}
                        aria-hidden="true"
                      />
                    </button>
                  </li>
                );
              })}
            </ol>
          </nav>
        </aside>

        {/* Step panel */}
        <div className="min-w-0">
          <section className="panel-strong rounded-3xl">
            <header className="border-b border-line px-5 py-5 sm:px-7 sm:py-6">
              <div className="flex flex-wrap items-center gap-2">
                <Badge variant={step === REVIEW_STEP ? "volt" : "brand"}>
                  Step {step} of {REVIEW_STEP}
                </Badge>
                {step === REVIEW_STEP && (
                  <Badge variant={review.readyToPublish ? "success" : "danger"} dot>
                    {review.readyToPublish
                      ? "Validation passing"
                      : `${review.errors.length} error${review.errors.length === 1 ? "" : "s"} to resolve`}
                  </Badge>
                )}
              </div>
              <h2 className="heading-display mt-3 text-2xl font-bold text-ink sm:text-3xl">
                {currentMeta.title}
              </h2>
              <p className="mt-1.5 text-sm leading-relaxed text-muted">{currentMeta.description}</p>
            </header>

            <div className="px-5 py-6 sm:px-7">
              {step <= 10 && (
                <fieldset disabled={!canEdit} className="min-w-0 space-y-6 disabled:opacity-70">
              {step === 1 && (
                <IdentityStepForm
                  value={form.identity}
                  errors={errors}
                  onChange={(identity) => updateSlice("identity", identity)}
                />
              )}
              {step === 2 && (
                <GamesStepForm
                  value={form.games}
                  errors={errors}
                  onChange={(games) => updateSlice("games", games)}
                />
              )}
              {step === 3 && (
                <RegistrationStepForm
                  value={form.registration}
                  errors={errors}
                  onChange={(registration) => updateSlice("registration", registration)}
                />
              )}
              {step === 4 && (
                <CalendarStepForm
                  value={form.calendar}
                  errors={errors}
                  onChange={(calendar) => updateSlice("calendar", calendar)}
                />
              )}
              {step === 5 && (
                <GroupsStepForm
                  value={form.groups}
                  errors={errors}
                  onChange={(groups) => updateSlice("groups", groups)}
                />
              )}
              {step === 6 && (
                <KnockoutStepForm
                  value={form.knockout}
                  errors={errors}
                  onChange={(knockout) => updateSlice("knockout", knockout)}
                />
              )}
              {step === 7 && (
                <ResultsStepForm
                  value={form.results}
                  errors={errors}
                  onChange={(results) => updateSlice("results", results)}
                />
              )}
              {step === 8 && (
                <ChampionshipStepForm
                  value={form.championship}
                  errors={errors}
                  onChange={(championship) => updateSlice("championship", championship)}
                  gameCount={enabledGames.length}
                />
              )}
              {step === 9 && (
                <BrandingStepForm
                  value={form.branding}
                  errors={errors}
                  onChange={(branding) => updateSlice("branding", branding)}
                  games={form.games}
                />
              )}
              {step === 10 && (
                <OperationsStepForm
                  value={form.operations}
                  errors={errors}
                  onChange={(operations) => updateSlice("operations", operations)}
                  adminOptions={adminOptions}
                />
              )}
                </fieldset>
              )}
              {step === REVIEW_STEP && (
                <div className="space-y-6">
                  {/* Readiness */}
                  <div
                    className={cn(
                      "flex flex-col gap-4 rounded-2xl border p-5 sm:flex-row sm:items-center sm:justify-between",
                      !setupEditable
                        ? "border-brand/30 bg-brand/[0.06]"
                        : review.readyToPublish
                          ? "border-success/30 bg-success/[0.06]"
                          : "border-danger/30 bg-danger/[0.06]",
                    )}
                  >
                    <div className="flex items-start gap-3">
                      <span
                        className={cn(
                          "flex size-10 shrink-0 items-center justify-center rounded-xl",
                          !setupEditable
                            ? "bg-brand/15 text-[color:var(--accent)]"
                            : review.readyToPublish
                              ? "bg-success/15 text-success"
                              : "bg-danger/15 text-danger",
                        )}
                      >
                        {!setupEditable || review.readyToPublish ? (
                          <BadgeCheck className="size-5" aria-hidden="true" />
                        ) : (
                          <CircleAlert className="size-5" aria-hidden="true" />
                        )}
                      </span>
                      <div>
                        <p className="font-display text-lg font-semibold text-ink">
                          {!setupEditable
                            ? "This season has been published"
                            : review.readyToPublish
                              ? "This season is ready to publish"
                              : "Fix these errors before publishing"}
                        </p>
                        <p className="mt-0.5 text-sm text-muted">
                          {!setupEditable
                            ? `Current status: ${state.status.replace(/_/g, " ")}. Setup is locked for published seasons — the summary below is the official configuration being used for competition.`
                            : review.readyToPublish
                              ? `Validation passed${review.warnings.length > 0 ? ` with ${review.warnings.length} warning${review.warnings.length === 1 ? "" : "s"}` : " with no warnings"}. Review the summary and publish when ready.`
                              : `The backend validation found ${review.errors.length} error${review.errors.length === 1 ? "" : "s"} that block publishing.`}
                        </p>
                      </div>
                    </div>
                  </div>

                  {review.errors.length > 0 && (
                    <div>
                      <h3 className="font-display mb-2.5 flex items-center gap-2 text-base font-semibold text-ink">
                        <CircleAlert className="size-4 text-danger" aria-hidden="true" /> Blocking errors ({review.errors.length})
                      </h3>
                      <IssueList issues={review.errors} tone="error" onFix={(target) => void jumpTo(target)} />
                    </div>
                  )}

                  {review.warnings.length > 0 && (
                    <div>
                      <h3 className="font-display mb-2.5 flex items-center gap-2 text-base font-semibold text-ink">
                        <AlertTriangle className="size-4 text-warning" aria-hidden="true" /> Warnings ({review.warnings.length})
                      </h3>
                      <IssueList issues={review.warnings} tone="warning" onFix={(target) => void jumpTo(target)} />
                    </div>
                  )}

                  {/* Summary */}
                  <div>
                    <h3 className="font-display mb-2.5 text-base font-semibold text-ink">Season at a glance</h3>
                    <div className="grid gap-3 md:grid-cols-2">
                      <div className="rounded-2xl border border-line bg-white/[0.02] p-4">
                        <p className="mb-1 text-[0.64rem] font-semibold tracking-[0.16em] text-faint uppercase">Identity</p>
                        <dl>
                          <SummaryRow label="Name" value={form.identity.name} />
                          <SummaryRow label="Slug" value={<span className="font-mono text-xs">/seasons/{form.identity.slug}</span>} />
                          <SummaryRow label="Season" value={`#${form.identity.seasonNumber} · ${form.identity.edition}`} />
                          <SummaryRow label="Organiser" value={form.identity.organiser} />
                        </dl>
                      </div>
                      <div className="rounded-2xl border border-line bg-white/[0.02] p-4">
                        <p className="mb-1 text-[0.64rem] font-semibold tracking-[0.16em] text-faint uppercase">Games & entry</p>
                        <dl>
                          <SummaryRow label="Enabled" value={`${enabledGames.length} of ${form.games.length} games`} />
                          <SummaryRow
                            label="Fees"
                            value={Array.from(new Set(enabledGames.map((g) => formatNaira(g.feeKobo)))).join(", ") || "—"}
                          />
                          <SummaryRow
                            label="Capacities"
                            value={Array.from(new Set(enabledGames.map((g) => g.capacity))).join(" / ") || "—"}
                          />
                          <SummaryRow label="Games" value={enabledGames.map((g) => g.name).join(", ") || "None enabled"} />
                        </dl>
                      </div>
                      <div className="rounded-2xl border border-line bg-white/[0.02] p-4">
                        <p className="mb-1 text-[0.64rem] font-semibold tracking-[0.16em] text-faint uppercase">Schedule & format</p>
                        <dl>
                          <SummaryRow
                            label="Competition"
                            value={`${form.calendar.competitionStartDate} → ${form.calendar.competitionEndDate}`}
                          />
                          <SummaryRow
                            label="Stages"
                            value={`${form.calendar.groupStageDays}d groups + ${form.calendar.knockoutStageDays}d knockout`}
                          />
                          <SummaryRow
                            label="Daily"
                            value={`Release ${form.calendar.dailyFixtureReleaseTime} · Deadline ${form.calendar.dailyMatchDeadline}`}
                          />
                          <SummaryRow
                            label="Groups"
                            value={`${form.groups.groupCount} groups · max ${form.groups.maxMatchesPerParticipantPerDay}/player/day`}
                          />
                          <SummaryRow
                            label="Knockout"
                            value={`${randomDraw === "random" ? "Random draw" : randomDraw} · ${form.knockout.qualificationRule === "auto" ? "auto qualification" : form.knockout.qualificationRule}`}
                          />
                        </dl>
                      </div>
                      <div className="rounded-2xl border border-line bg-white/[0.02] p-4">
                        <p className="mb-1 text-[0.64rem] font-semibold tracking-[0.16em] text-faint uppercase">Rules & presentation</p>
                        <dl>
                          <SummaryRow
                            label="Evidence"
                            value={form.results.evidenceRequired ? "Compulsory" : "Optional"}
                          />
                          <SummaryRow
                            label="Auto-approval"
                            value={`${form.results.autoApprovalTime} · admin draws ${form.results.administrativeDrawScore}`}
                          />
                          <SummaryRow
                            label="Overall"
                            value={`Min ${form.championship.minGamesForOverall} games · ${form.championship.pointsScale.length} point bands`}
                          />
                          <SummaryRow
                            label="Public"
                            value={
                              <span className="inline-flex items-center gap-2">
                                <span
                                  aria-hidden="true"
                                  className="inline-block size-3 rounded-full border border-white/20"
                                  style={{ backgroundColor: form.branding.accentColor }}
                                />
                                {form.branding.isPublic ? "Visible" : "Hidden"} · {form.branding.accentColor}
                              </span>
                            }
                          />
                          <SummaryRow
                            label="Managers"
                            value={
                              form.operations.managers.length > 0
                                ? `${form.operations.managers.length} assigned`
                                : "None assigned"
                            }
                          />
                        </dl>
                      </div>
                    </div>
                  </div>

                  {/* Publish actions */}
                  {setupEditable ? (
                    <div className="rounded-2xl border border-line bg-night-950/50 p-5">
                      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
                        <div>
                          <p className="font-display text-lg font-semibold text-ink">Publish this season</p>
                          <p className="mt-1 max-w-xl text-sm leading-relaxed text-muted">
                            {autoOpen
                              ? "On publish the season becomes public and registration opens immediately."
                              : "On publish the season becomes public with status Upcoming. Open registration when you are ready."}{" "}
                            Publishing is a high-impact action and is recorded in the audit log.
                          </p>
                        </div>
                        <div className="flex shrink-0 flex-wrap gap-2">
                          {canPublish ? (
                            <>
                              <Button
                                type="button"
                                variant="secondary"
                                size="md"
                                onClick={handleMarkReady}
                                loading={markingReady}
                                disabled={!review.readyToPublish || publishing}
                              >
                                <BadgeCheck aria-hidden="true" />
                                {state.status === "ready" ? "Re-validate" : "Mark as Ready"}
                              </Button>
                              <Button
                                type="button"
                                variant="primary"
                                size="md"
                                onClick={() => setPublishOpen(true)}
                                disabled={!review.readyToPublish || publishing || !canManage}
                              >
                                <Rocket aria-hidden="true" /> Publish season
                              </Button>
                            </>
                          ) : (
                            <p className="rounded-xl border border-warning/30 bg-warning/[0.07] px-4 py-2.5 text-xs text-warning">
                              You need the <code className="font-mono">seasons.publish</code> permission to publish.
                            </p>
                          )}
                        </div>
                      </div>
                    </div>
                  ) : (
                    <div className="flex flex-col gap-4 rounded-2xl border border-line bg-night-950/50 p-5 sm:flex-row sm:items-center sm:justify-between">
                      <div>
                        <p className="font-display text-lg font-semibold text-ink">Manage this season</p>
                        <p className="mt-1 max-w-xl text-sm leading-relaxed text-muted">
                          Registration windows, preparation, going live, pausing, completing and
                          archiving are handled from the season control room.
                        </p>
                      </div>
                      <Button asChild variant="primary" size="md" className="shrink-0">
                        <Link href={`/admin/seasons/${state.seasonId}`}>
                          Open control room <ArrowUpRight aria-hidden="true" />
                        </Link>
                      </Button>
                    </div>
                  )}
                </div>
              )}
            </div>

            {/* Footer nav */}
            {step <= 10 ? (
              <footer className="flex flex-col-reverse gap-2.5 border-t border-line px-5 py-4 sm:flex-row sm:items-center sm:justify-between sm:px-7">
                <Button
                  type="button"
                  variant="ghost"
                  onClick={() => void jumpTo(step - 1)}
                  disabled={step === 1 || saving}
                  className="sm:mr-auto"
                >
                  <ChevronLeft aria-hidden="true" /> Back
                </Button>
                {canEdit ? (
                  <>
                    <Button
                      type="button"
                      variant="secondary"
                      onClick={handleSaveDraft}
                      loading={saving && !dirty}
                      disabled={saving}
                    >
                      <Save aria-hidden="true" /> Save draft
                    </Button>
                    <Button
                      type="button"
                      variant="primary"
                      onClick={handleContinue}
                      loading={saving}
                    >
                      {step === 10 ? "Save & review" : "Save & continue"}
                      {!saving && <ChevronRight aria-hidden="true" />}
                    </Button>
                  </>
                ) : (
                  <Button
                    type="button"
                    variant="secondary"
                    onClick={() => void jumpTo(step + 1)}
                  >
                    {step === 10 ? "Review" : "Next"}
                    <ChevronRight aria-hidden="true" />
                  </Button>
                )}
              </footer>
            ) : (
              <footer className="flex flex-col gap-2.5 border-t border-line px-5 py-4 sm:flex-row sm:items-center sm:justify-between sm:px-7">
                <Button
                  type="button"
                  variant="ghost"
                  onClick={() => void jumpTo(10)}
                >
                  <ChevronLeft aria-hidden="true" /> Back to Operations & Team
                </Button>
                <Button asChild variant="ghost">
                  <Link href="/admin/seasons">
                    Exit wizard <ExternalLink aria-hidden="true" />
                  </Link>
                </Button>
              </footer>
            )}
          </section>
        </div>
      </div>

      <ConfirmDialog
        open={publishOpen}
        onOpenChange={setPublishOpen}
        title="Publish this season?"
        description={
          autoOpen
            ? `“${form.identity.name}” will become publicly visible and registration will open immediately. Players will be able to register and pay for slots.`
            : `“${form.identity.name}” will become publicly visible with status Upcoming. Setup will be locked against ordinary edits.`
        }
        confirmLabel={publishing ? "Publishing…" : "Yes, publish season"}
        tone="brand"
        loading={publishing}
        onConfirm={() => void handlePublish()}
      >
        <div className="rounded-xl border border-line bg-white/[0.03] p-3.5 text-xs text-muted">
          <p>
            Public URL: <span className="font-mono text-ink">/seasons/{form.identity.slug}</span>
          </p>
          <p className="mt-1">
            Registration:{" "}
            <span className="font-medium text-ink">{autoOpen ? "opens immediately" : "stays closed (Upcoming)"}</span>
          </p>
          <p className="mt-1">
            Games & fees:{" "}
            <span className="font-medium text-ink">
              {enabledGames.length > 0
                ? `${enabledGames.length} game${enabledGames.length === 1 ? "" : "s"} from ${formatNaira(
                    Math.min(...enabledGames.map((g) => g.feeKobo)),
                  )}`
                : "No games enabled yet"}
            </span>
          </p>
        </div>
      </ConfirmDialog>
    </div>
  );
}

export { Save as SaveIcon };
