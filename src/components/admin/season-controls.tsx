"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import {
  Archive,
  ArrowRight,
  CircleCheck,
  DoorClosed,
  DoorOpen,
  Hammer,
  Lock,
  Pause,
  Play,
  Rocket,
  Trophy,
  type LucideIcon,
} from "lucide-react";
import { toast } from "sonner";
import {
  setSeasonPausedAction,
  transitionSeasonAction,
} from "@/app/admin/actions";
import type { SeasonTransitionAction } from "@/lib/seasons/setup-service";
import type { SeasonStatus } from "@/db/schema/season-config";
import { Button } from "@/components/ui/button";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { FormField, Textarea } from "@/components/ui/input";
import { cn } from "@/lib/utils";

interface ActionMeta {
  label: string;
  description: string;
  icon: LucideIcon;
  permission: "seasons.manage" | "seasons.archive" | "seasons.publish";
  highImpact?: boolean;
  variant: "primary" | "secondary" | "brand";
  confirmTitle?: string;
  confirmBody?: string;
  confirmLabel?: string;
  doneMessage: string;
}

const ACTION_META: Record<SeasonTransitionAction, ActionMeta> = {
  open_registration: {
    label: "Open registration",
    description:
      "Players can register for enabled games, reserve a slot and pay the entry fee via Paystack.",
    icon: DoorOpen,
    permission: "seasons.manage",
    variant: "primary",
    doneMessage: "Registration is now open",
  },
  close_registration: {
    label: "Close registration",
    description:
      "Stop accepting new registrations. Paid, confirmed entries are kept; unpaid reservations expire.",
    icon: DoorClosed,
    permission: "seasons.manage",
    variant: "secondary",
    doneMessage: "Registration closed",
  },
  reopen_registration: {
    label: "Reopen registration",
    description: "Open registration again for a short window if slots remain.",
    icon: DoorOpen,
    permission: "seasons.manage",
    variant: "primary",
    doneMessage: "Registration reopened",
  },
  start_preparation: {
    label: "Start preparation",
    description:
      "Confirm participants, generate groups with the random draw and prepare fixtures and brackets.",
    icon: Hammer,
    permission: "seasons.manage",
    variant: "primary",
    doneMessage: "Preparation started",
  },
  launch_competition: {
    label: "Launch competition",
    description:
      "Go Live. Fixtures release daily, players submit results with evidence, and standings begin counting.",
    icon: Rocket,
    permission: "seasons.manage",
    highImpact: true,
    variant: "brand",
    confirmTitle: "Launch the competition?",
    confirmBody:
      "The season moves to Live. Fixtures will release on the daily schedule, results submission opens to players and the competition clock starts.",
    confirmLabel: "Launch competition",
    doneMessage: "Competition is live",
  },
  complete_season: {
    label: "Complete season",
    description:
      "Lock results, finalise game champions, championship points and the Overall Championship.",
    icon: Trophy,
    permission: "seasons.archive",
    highImpact: true,
    variant: "secondary",
    confirmTitle: "Complete this season?",
    confirmBody:
      "All results are locked, championship points are finalised and champions are recorded. This cannot be undone from the console.",
    confirmLabel: "Complete season",
    doneMessage: "Season completed",
  },
  archive_season: {
    label: "Archive season",
    description:
      "Move the completed season into the permanent archive. It stays publicly accessible and is never deleted.",
    icon: Archive,
    permission: "seasons.archive",
    variant: "secondary",
    doneMessage: "Season archived",
  },
};

const AVAILABLE: Partial<Record<SeasonStatus, SeasonTransitionAction[]>> = {
  upcoming: ["open_registration"],
  registration_open: ["close_registration"],
  registration_closed: ["reopen_registration", "start_preparation"],
  preparation: ["launch_competition"],
  live: ["complete_season"],
  completed: ["archive_season"],
};

export type PermissionChecker = (permission: string) => boolean;

export function SeasonControls({
  seasonId,
  seasonName,
  status,
  isPaused,
  hasPermission,
}: {
  seasonId: string;
  seasonName: string;
  status: SeasonStatus;
  isPaused: boolean;
  hasPermission: Record<string, boolean>;
}) {
  const router = useRouter();
  const [pending, setPending] = React.useState<string | null>(null);
  const [pausing, setPausing] = React.useState(false);
  const [confirmAction, setConfirmAction] = React.useState<SeasonTransitionAction | null>(null);
  const [note, setNote] = React.useState("");

  const actions = AVAILABLE[status] ?? [];

  const execute = React.useCallback(
    async (action: SeasonTransitionAction, confirmed: boolean) => {
      setPending(action);
      try {
        const result = await transitionSeasonAction(
          seasonId,
          action,
          confirmed,
          confirmed ? note.trim() || undefined : undefined,
        );
        if (!result.ok) {
          toast.error(result.error);
          return;
        }
        toast.success(ACTION_META[action].doneMessage, {
          description:
            action === "launch_competition"
              ? "Fixtures release daily at the configured release time."
              : `“${seasonName}” is now ${result.data.status.replace(/_/g, " ")}.`,
        });
        setConfirmAction(null);
        setNote("");
        router.refresh();
      } catch (error) {
        console.error("[season-controls] transition failed", error);
        toast.error("Something went wrong. Please try again.");
      } finally {
        setPending(null);
      }
    },
    [note, router, seasonId, seasonName],
  );

  const handleAction = (action: SeasonTransitionAction) => {
    const meta = ACTION_META[action];
    if (meta.highImpact) {
      setConfirmAction(action);
      return;
    }
    void execute(action, false);
  };

  const togglePause = async () => {
    setPausing(true);
    try {
      const result = await setSeasonPausedAction(seasonId, !isPaused);
      if (!result.ok) {
        toast.error(result.error);
        return;
      }
      toast.success(result.data.isPaused ? "Competition paused" : "Competition resumed", {
        description: result.data.isPaused
          ? "Fixtures, deadlines and result windows are frozen until you resume."
          : "The competition clock and daily schedule continue.",
      });
      router.refresh();
    } catch (error) {
      console.error("[season-controls] pause toggle failed", error);
      toast.error("Could not update the competition pause state. Please try again.");
    } finally {
      setPausing(false);
    }
  };

  const confirmedMeta = confirmAction ? ACTION_META[confirmAction] : null;

  const canPause = hasPermission["seasons.manage"] === true;

  return (
    <div className="space-y-4">
      {status === "archived" ? (
        <div className="flex items-start gap-3 rounded-2xl border border-line bg-white/[0.02] px-4 py-4 text-sm text-muted">
          <Lock className="mt-0.5 size-4 shrink-0 text-faint" aria-hidden="true" />
          <p>
            This season is archived and read-only. It remains publicly accessible as part of CEL
            history — nothing is ever deleted.
          </p>
        </div>
      ) : status === "draft" || status === "setup" || status === "ready" ? (
        <div className="flex items-start gap-3 rounded-2xl border border-line bg-white/[0.02] px-4 py-4 text-sm text-muted">
          <CircleCheck className="mt-0.5 size-4 shrink-0 text-volt" aria-hidden="true" />
          <p>
            Status actions begin after publishing. Validate the setup in the wizard and publish the
            season when you are ready.
          </p>
        </div>
      ) : actions.length === 0 ? (
        <div className="flex items-start gap-3 rounded-2xl border border-line bg-white/[0.02] px-4 py-4 text-sm text-muted">
          <Lock className="mt-0.5 size-4 shrink-0 text-faint" aria-hidden="true" />
          <p>No status actions are available from the current season state.</p>
        </div>
      ) : (
        <ul className="space-y-2.5">
          {actions.map((action) => {
            const meta = ACTION_META[action];
            const Icon = meta.icon;
            const allowed = hasPermission[meta.permission] === true;
            const busy = pending === action;
            return (
              <li
                key={action}
                className={cn(
                  "flex flex-col gap-3 rounded-2xl border p-4 sm:flex-row sm:items-center sm:justify-between",
                  meta.highImpact
                    ? "border-brand/25 bg-brand/[0.05]"
                    : "border-line bg-white/[0.02]",
                )}
              >
                <div className="flex items-start gap-3">
                  <span
                    className={cn(
                      "mt-0.5 flex size-10 shrink-0 items-center justify-center rounded-xl border",
                      meta.highImpact
                        ? "border-brand/30 bg-brand/15 text-[color:var(--accent)]"
                        : "border-line bg-white/[0.04] text-volt",
                    )}
                  >
                    <Icon className="size-4.5" aria-hidden="true" />
                  </span>
                  <div className="min-w-0">
                    <p className="flex flex-wrap items-center gap-2 text-sm font-semibold text-ink">
                      {meta.label}
                      {meta.highImpact && (
                        <span className="rounded-full border border-warning/30 bg-warning/10 px-2 py-0.5 text-[0.6rem] font-bold tracking-[0.1em] text-warning uppercase">
                          High impact
                        </span>
                      )}
                    </p>
                    <p className="mt-1 max-w-xl text-xs leading-relaxed text-muted">
                      {meta.description}
                    </p>
                    {!allowed && (
                      <p className="mt-1.5 text-xs text-warning">
                        Requires the <code className="font-mono">{meta.permission}</code> permission.
                      </p>
                    )}
                  </div>
                </div>
                <Button
                  type="button"
                  size="md"
                  variant={meta.variant}
                  className="shrink-0"
                  disabled={!allowed || pending !== null || pausing}
                  loading={busy}
                  onClick={() => handleAction(action)}
                >
                  {!busy && <ArrowRight aria-hidden="true" />}
                  {meta.label}
                </Button>
              </li>
            );
          })}
        </ul>
      )}

      {status === "live" && (
        <div className="flex flex-col gap-3 rounded-2xl border border-line bg-white/[0.02] p-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-start gap-3">
            <span
              className={cn(
                "mt-0.5 flex size-10 shrink-0 items-center justify-center rounded-xl border",
                isPaused
                  ? "border-warning/30 bg-warning/10 text-warning"
                  : "border-line bg-white/[0.04] text-muted",
              )}
            >
              {isPaused ? (
                <Play className="size-4.5" aria-hidden="true" />
              ) : (
                <Pause className="size-4.5" aria-hidden="true" />
              )}
            </span>
            <div>
              <p className="text-sm font-semibold text-ink">
                {isPaused ? "Competition is paused" : "Emergency pause"}
              </p>
              <p className="mt-1 max-w-xl text-xs leading-relaxed text-muted">
                {isPaused
                  ? "Fixtures, deadlines and auto-approval windows are frozen. Resume to continue the daily schedule."
                  : "Temporarily freeze fixtures, deadlines and auto-approval windows without leaving the Live state."}
              </p>
              {!canPause && (
                <p className="mt-1.5 text-xs text-warning">
                  Requires the <code className="font-mono">seasons.manage</code> permission.
                </p>
              )}
            </div>
          </div>
          <Button
            type="button"
            size="md"
            variant={isPaused ? "primary" : "secondary"}
            className="shrink-0"
            disabled={!canPause || pausing || pending !== null}
            loading={pausing}
            onClick={() => void togglePause()}
          >
            {!pausing && (isPaused ? <Play aria-hidden="true" /> : <Pause aria-hidden="true" />)}
            {isPaused ? "Resume competition" : "Pause competition"}
          </Button>
        </div>
      )}

      <ConfirmDialog
        open={confirmAction !== null}
        onOpenChange={(open) => {
          if (!open && pending === null) {
            setConfirmAction(null);
            setNote("");
          }
        }}
        title={confirmedMeta?.confirmTitle ?? "Confirm action"}
        description={confirmedMeta?.confirmBody}
        confirmLabel={
          pending === confirmAction && confirmedMeta ? `${confirmedMeta.label}…` : (confirmedMeta?.confirmLabel ?? "Confirm")
        }
        tone={confirmAction === "complete_season" ? "danger" : "brand"}
        loading={pending !== null}
        onConfirm={() => {
          if (confirmAction) void execute(confirmAction, true);
        }}
      >
        <FormField
          label="Admin note (optional)"
          htmlFor="transition-note"
          hint="Recorded in the audit log with this action."
          optional
        >
          <Textarea
            id="transition-note"
            rows={2}
            value={note}
            maxLength={500}
            onChange={(e) => setNote(e.target.value)}
            placeholder={`Why are you ${confirmedMeta?.label.toLowerCase() ?? "doing this"}?`}
          />
        </FormField>
      </ConfirmDialog>
    </div>
  );
}
