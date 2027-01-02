import "server-only";
import { and, eq, inArray, ne, sql } from "drizzle-orm";
import { getDb, type Database } from "@/db";
import {
  admins,
  seasonAdminAssignments,
  seasonGames,
  seasonSettings,
  seasons,
  seasonSetupProgress,
  type GameKnockoutConfig,
  type GameQualificationConfig,
  type SeasonConfig,
  type SeasonStatus,
} from "@/db/schema";
import {
  createDefaultSeasonConfig,
  createDefaultSeasonGames,
  SETUP_STEPS,
  TOTAL_SETUP_STEPS,
} from "@/db/schema/season-config";
import { hasPermission } from "@/lib/auth/permissions";
import type { SessionAdmin } from "@/lib/auth/session";
import { logAudit } from "@/lib/auth/audit";
import { utcToDateString } from "@/lib/datetime";
import {
  createSeasonSchema,
  stepSchemas,
  type OperationsStepInput,
} from "@/lib/validation/season-setup";
import { reviewSeason, type ReviewResult } from "./review";
import { validateFixtureFeasibility, validateKnockoutConfiguration } from "./feasibility";
import {
  applySetupStep,
  buildWizardState,
  normalizeConfig,
  type SeasonPatch,
  type WizardState,
} from "./setup-mapping";
import { zodFieldErrors, type ActionResult } from "./errors";
import { autoSetupSeason } from "@/lib/competition/auto-setup";

/* -------------------------------------------------------------------------- */
/*  Loaders                                                                   */
/* -------------------------------------------------------------------------- */

export interface SeasonBundle {
  season: typeof seasons.$inferSelect;
  config: SeasonConfig;
  games: (typeof seasonGames.$inferSelect)[];
  progress: typeof seasonSetupProgress.$inferSelect | null;
}

export type DatabaseOrTx = Database | Parameters<Parameters<Database["transaction"]>[0]>[0];

export async function loadSeasonBundle(
  seasonId: string,
  db?: Database,
): Promise<SeasonBundle | null> {
  const conn = db ?? (await getDb());
  const [season] = await conn.select().from(seasons).where(eq(seasons.id, seasonId)).limit(1);
  if (!season) return null;
  const [settingsRow] = await conn
    .select()
    .from(seasonSettings)
    .where(eq(seasonSettings.seasonId, seasonId))
    .limit(1);
  const games = await conn
    .select()
    .from(seasonGames)
    .where(eq(seasonGames.seasonId, seasonId))
    .orderBy(seasonGames.sortOrder);
  const [progress] = await conn
    .select()
    .from(seasonSetupProgress)
    .where(eq(seasonSetupProgress.seasonId, seasonId))
    .limit(1);
  return {
    season,
    config: normalizeConfig(settingsRow?.settings),
    games,
    progress: progress ?? null,
  };
}

export function computeReviewFromBundle(bundle: SeasonBundle): ReviewResult {
  const tz = bundle.config.calendar.timezone;
  return reviewSeason({
    season: {
      name: bundle.season.name,
      slug: bundle.season.slug,
      edition: bundle.season.edition,
      description: bundle.season.description,
      logoUrl: bundle.season.logoUrl,
      bannerUrl: bundle.season.bannerUrl,
      heroImageUrl: bundle.season.heroImageUrl,
      accentColor: bundle.season.accentColor,
      registrationOpensAt: bundle.season.registrationOpensAt,
      registrationClosesAt: bundle.season.registrationClosesAt,
      startsAt: bundle.season.startsAt,
      endsAt: bundle.season.endsAt,
    },
    config: bundle.config,
    games: bundle.games.map((g) => ({
      gameKey: g.gameKey,
      name: g.name,
      enabled: g.enabled,
      capacity: g.capacity,
      minParticipants: g.minParticipants,
      feeKobo: g.feeKobo,
      matchFormat: g.matchFormat,
      scoringFormat: g.scoringFormat,
      groupCount: g.groupCount,
      groupDurationDays: g.groupDurationDays,
      qualification: g.qualification as GameQualificationConfig,
      knockout: g.knockout as GameKnockoutConfig,
    })),
    competitionStartDate: bundle.season.startsAt
      ? utcToDateString(bundle.season.startsAt, tz)
      : null,
    competitionEndDate: bundle.season.endsAt
      ? utcToDateString(bundle.season.endsAt, tz)
      : null,
  });
}

function toWizardState(bundle: SeasonBundle): WizardState {
  return buildWizardState({
    season: bundle.season,
    games: bundle.games,
    config: bundle.config,
    progress: bundle.progress,
  });
}

/* -------------------------------------------------------------------------- */
/*  Slug helper                                                               */
/* -------------------------------------------------------------------------- */

export function slugify(input: string): string {
  return input
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 64);
}

async function uniqueSlug(db: Database, base: string): Promise<string> {
  const root = slugify(base) || "season";
  let candidate = root;
  for (let i = 2; i < 100; i += 1) {
    const [existing] = await db
      .select({ id: seasons.id })
      .from(seasons)
      .where(eq(seasons.slug, candidate))
      .limit(1);
    if (!existing) return candidate;
    candidate = `${root}-${i}`;
  }
  return `${root}-${Date.now().toString(36)}`;
}

/* -------------------------------------------------------------------------- */
/*  Create season draft                                                       */
/* -------------------------------------------------------------------------- */

export async function createSeasonDraft(
  actor: SessionAdmin,
  input: unknown,
): Promise<ActionResult<{ id: string; state: WizardState }>> {
  if (!hasPermission(actor, "seasons.manage")) {
    return { ok: false, error: "You do not have permission to create seasons." };
  }

  const parsed = createSeasonSchema.safeParse(input);
  if (!parsed.success) {
    return {
      ok: false,
      error: "Please check the season details.",
      fieldErrors: zodFieldErrors(parsed.error),
    };
  }

  const data = parsed.data;
  const db = await getDb();

  const [duplicateNumber] = await db
    .select({ id: seasons.id, name: seasons.name })
    .from(seasons)
    .where(eq(seasons.seasonNumber, data.seasonNumber))
    .limit(1);
  if (duplicateNumber) {
    return {
      ok: false,
      error: "That season number is already in use.",
      fieldErrors: {
        seasonNumber: `Season number ${data.seasonNumber} is already used by "${duplicateNumber.name}".`,
      },
    };
  }

  const slug = await uniqueSlug(db, `season-${data.seasonNumber}-${data.edition}`);
  const config = createDefaultSeasonConfig();
  const defaultGames = createDefaultSeasonGames();
  const seasonId = crypto.randomUUID();

  try {
    await db.transaction(async (tx) => {
      const now = new Date();
      await tx.insert(seasons).values({
        id: seasonId,
        name: data.name,
        slug,
        seasonNumber: data.seasonNumber,
        edition: data.edition,
        description: "",
        status: "setup",
        accentColor: "#3d7bff",
        createdBy: actor.id,
        createdAt: now,
        updatedAt: now,
      });
      await tx.insert(seasonSettings).values({
        seasonId,
        settings: config,
        updatedAt: now,
      });
      await tx.insert(seasonGames).values(
        defaultGames.map((game) => ({
          seasonId,
          gameKey: game.gameKey,
          name: game.name,
          enabled: game.enabled,
          capacity: game.capacity,
          minParticipants: game.minParticipants,
          feeKobo: game.feeKobo,
          matchFormat: game.matchFormat,
          scoringFormat: game.scoringFormat,
          groupCount: game.groupCount,
          groupDurationDays: game.groupDurationDays,
          qualification: game.qualification,
          knockout: game.knockout,
          sortOrder: game.sortOrder,
          createdAt: now,
          updatedAt: now,
        })),
      );
      await tx.insert(seasonSetupProgress).values({
        seasonId,
        currentStep: 1,
        completedSteps: [],
        lastSavedAt: now,
        updatedAt: now,
      });
      await logAudit(
        {
          adminId: actor.id,
          seasonId,
          action: "season.created",
          entityType: "season",
          entityId: seasonId,
          summary: `Created season "${data.name}" (Season ${data.seasonNumber}, ${data.edition})`,
          metadata: { seasonNumber: data.seasonNumber, edition: data.edition, slug },
        },
        tx as unknown as Database,
      );
    });
  } catch (error) {
    console.error("[seasons] failed to create season draft", error);
    return { ok: false, error: "Could not create the season. Please try again." };
  }

  const bundle = await loadSeasonBundle(seasonId);
  if (!bundle) return { ok: false, error: "Season was created but could not be loaded." };
  return { ok: true, data: { id: seasonId, state: toWizardState(bundle) } };
}

/* -------------------------------------------------------------------------- */
/*  Save wizard step                                                           */
/* -------------------------------------------------------------------------- */

function canEditSetup(status: SeasonStatus): boolean {
  return status === "draft" || status === "setup" || status === "ready";
}

export async function saveSetupStep(
  actor: SessionAdmin,
  seasonId: string,
  step: number,
  rawInput: unknown,
): Promise<ActionResult<{ state: WizardState; review: ReviewResult }>> {
  if (!hasPermission(actor, "seasons.manage")) {
    return { ok: false, error: "You do not have permission to edit season setup." };
  }
  if (step < 1 || step > TOTAL_SETUP_STEPS - 1) {
    return { ok: false, error: "Invalid setup step." };
  }

  const schema = stepSchemas[step as keyof typeof stepSchemas];
  const parsed = schema.safeParse(rawInput);
  if (!parsed.success) {
    return {
      ok: false,
      error: "Please fix the highlighted fields before continuing.",
      fieldErrors: zodFieldErrors(parsed.error),
    };
  }

  const db = await getDb();
  const bundle = await loadSeasonBundle(seasonId, db);
  if (!bundle) return { ok: false, error: "Season not found." };
  if (!canEditSetup(bundle.season.status)) {
    return {
      ok: false,
      error:
        "This season has already been published. Setup is locked — critical settings can only be changed through an audited change request.",
    };
  }

  let stepInput: unknown = parsed.data;
  let matchedManagers: { adminId: string; roleKey: string; adminEmail: string }[] = [];

  /* ------------------------- Step-specific validation ------------------------ */
  if (step === 1) {
    const data = stepInput as { slug: string };
    const [conflict] = await db
      .select({ id: seasons.id })
      .from(seasons)
      .where(and(eq(seasons.slug, data.slug), ne(seasons.id, seasonId)))
      .limit(1);
    if (conflict) {
      return {
        ok: false,
        error: "That public slug is already taken.",
        fieldErrors: { slug: "This URL slug is already used by another season." },
      };
    }
  }

  if (step === 2) {
    const data = stepInput as {
      games: { name: string; enabled: boolean; capacity: number; groupCount: number }[];
    };
    const fieldErrors: Record<string, string> = {};
    data.games.forEach((game, index) => {
      if (game.enabled && game.groupCount > game.capacity) {
        fieldErrors[`games.${index}.groupCount`] =
          `${game.name}: ${game.groupCount} groups cannot be filled with ${game.capacity} participants.`;
      }
    });
    if (Object.keys(fieldErrors).length > 0) {
      return { ok: false, error: "Some game settings are not valid.", fieldErrors };
    }
  }

  if (step === 5) {
    const mergedConfig = applySetupStep(step, bundle.config, stepInput).config;
    const issues = validateFixtureFeasibility({
      games: bundle.games.map((g) => ({
        gameKey: g.gameKey,
        name: g.name,
        enabled: g.enabled,
        capacity: g.capacity,
        minParticipants: g.minParticipants,
        groupCount: g.groupCount,
        groupDurationDays: g.groupDurationDays,
        qualification: g.qualification as GameQualificationConfig,
        knockout: g.knockout as GameKnockoutConfig,
      })),
      groupStageDays: mergedConfig.calendar.groupStageDays,
      fixtureDistributionDays: mergedConfig.groups.fixtureDistributionDays,
      maxMatchesPerParticipantPerDay: mergedConfig.groups.maxMatchesPerParticipantPerDay,
    });
    if (issues.length > 0) {
      const fieldErrors: Record<string, string> = {};
      for (const issue of issues) {
        const key = issue.path.startsWith("groups.")
          ? issue.path.slice("groups.".length)
          : issue.path;
        if (!(key in fieldErrors)) fieldErrors[key] = issue.message;
      }
      return {
        ok: false,
        error: "The available dates and daily limits cannot accommodate all fixtures yet.",
        fieldErrors,
        issues,
      };
    }
  }

  if (step === 6) {
    const mergedConfig = applySetupStep(step, bundle.config, stepInput).config;
    const issues = validateKnockoutConfiguration(
      bundle.games.map((g) => ({
        gameKey: g.gameKey,
        name: g.name,
        enabled: g.enabled,
        capacity: g.capacity,
        minParticipants: g.minParticipants,
        groupCount: g.groupCount,
        groupDurationDays: g.groupDurationDays,
        qualification: g.qualification as GameQualificationConfig,
        knockout: g.knockout as GameKnockoutConfig,
      })),
      mergedConfig.knockout,
    );
    if (issues.length > 0) {
      return {
        ok: false,
        error: "The knockout format does not match the enabled games and qualification rules.",
        fieldErrors: { knockout: issues[0].message },
        issues,
      };
    }
  }

  if (step === 9) {
    const data = stepInput as { featuredGameKey: string };
    if (data.featuredGameKey) {
      const match = bundle.games.find(
        (g) => g.gameKey === data.featuredGameKey && g.enabled,
      );
      if (!match) {
        return {
          ok: false,
          error: "Featured game must be an enabled game in this season.",
          fieldErrors: { featuredGameKey: "Choose one of the enabled games." },
        };
      }
    }
  }

  if (step === 10) {
    const data = stepInput as OperationsStepInput;
    const emails = [
      ...new Set(
        data.managers
          .map((m) => m.adminEmail.trim().toLowerCase())
          .filter((email) => email.length > 0),
      ),
    ];
    const fieldErrors: Record<string, string> = {};
    const adminByEmail = new Map<string, { id: string; email: string }>();
    if (emails.length > 0) {
      const found = await db
        .select({ id: admins.id, email: admins.email })
        .from(admins)
        .where(and(inArray(admins.email, emails), eq(admins.isActive, true)));
      for (const admin of found) adminByEmail.set(admin.email.toLowerCase(), admin);
    }
    data.managers.forEach((manager, index) => {
      const email = manager.adminEmail.trim().toLowerCase();
      if (email.length > 0 && !adminByEmail.has(email)) {
        fieldErrors[`managers.${index}.adminEmail`] =
          "No active administrator account uses this email.";
      }
    });
    if (Object.keys(fieldErrors).length > 0) {
      return {
        ok: false,
        error: "Some manager assignments could not be matched to an administrator.",
        fieldErrors,
      };
    }
    matchedManagers = data.managers
      .map((manager) => {
        const email = manager.adminEmail.trim().toLowerCase();
        const admin = adminByEmail.get(email);
        return admin
          ? { adminId: admin.id, roleKey: manager.roleKey, adminEmail: admin.email }
          : null;
      })
      .filter((value): value is { adminId: string; roleKey: string; adminEmail: string } => value !== null);
    stepInput = {
      ...data,
      managers: data.managers
        .map((manager) => ({
          roleKey: manager.roleKey,
          adminEmail: manager.adminEmail.trim().toLowerCase(),
        }))
        .filter((manager) => manager.adminEmail.length > 0),
    };
  }

  /* ---------------------------- Apply mapping ---------------------------- */
  const mapping = applySetupStep(step, bundle.config, stepInput);
  if (step === 2 && !mapping.games) {
    return { ok: false, error: "Game configuration is missing." };
  }

  try {
    await db.transaction(async (tx) => {
      const now = new Date();

      if (step === 2 && mapping.games) {
        for (const game of mapping.games) {
          await tx
            .insert(seasonGames)
            .values({
              seasonId,
              gameKey: game.gameKey,
              name: game.name,
              enabled: game.enabled,
              capacity: game.capacity,
              minParticipants: game.minParticipants,
              feeKobo: game.feeKobo,
              matchFormat: game.matchFormat,
              scoringFormat: game.scoringFormat,
              groupCount: game.groupCount,
              groupDurationDays: game.groupDurationDays,
              qualification: game.qualification,
              knockout: game.knockout,
              sortOrder: game.sortOrder,
              createdAt: now,
              updatedAt: now,
            })
            .onConflictDoUpdate({
              target: [seasonGames.seasonId, seasonGames.gameKey],
              set: {
                name: game.name,
                enabled: game.enabled,
                capacity: game.capacity,
                minParticipants: game.minParticipants,
                feeKobo: game.feeKobo,
                matchFormat: game.matchFormat,
                scoringFormat: game.scoringFormat,
                groupCount: game.groupCount,
                groupDurationDays: game.groupDurationDays,
                qualification: game.qualification,
                knockout: game.knockout,
                sortOrder: game.sortOrder,
                updatedAt: now,
              },
            });
        }
      }

      // Saving any step on a "Ready" season returns it to Setup until re-validated.
      const nextStatus: SeasonStatus =
        bundle.season.status === "ready" ? "setup" : bundle.season.status;

      await tx
        .update(seasons)
        .set({
          ...mapping.seasonPatch,
          status: nextStatus,
          updatedAt: now,
        } satisfies Partial<typeof seasons.$inferInsert> & SeasonPatch)
        .where(eq(seasons.id, seasonId));

      await tx
        .insert(seasonSettings)
        .values({ seasonId, settings: mapping.config, updatedAt: now })
        .onConflictDoUpdate({
          target: seasonSettings.seasonId,
          set: { settings: mapping.config, updatedAt: now },
        });

      if (step === 10) {
        await tx
          .delete(seasonAdminAssignments)
          .where(eq(seasonAdminAssignments.seasonId, seasonId));
        if (matchedManagers.length > 0) {
          await tx.insert(seasonAdminAssignments).values(
            matchedManagers.map((manager) => ({
              seasonId,
              adminId: manager.adminId,
              roleKey: manager.roleKey,
              assignedBy: actor.id,
            })),
          );
        }
      }

      const previousCompleted = bundle.progress?.completedSteps ?? [];
      const completedSteps = [...new Set([...previousCompleted, step])].sort((a, b) => a - b);
      const previousStep = bundle.progress?.currentStep ?? 1;
      const currentStep = Math.min(
        TOTAL_SETUP_STEPS,
        Math.max(previousStep, step + 1),
      );
      await tx
        .insert(seasonSetupProgress)
        .values({
          seasonId,
          currentStep,
          completedSteps,
          lastSavedAt: now,
          updatedAt: now,
        })
        .onConflictDoUpdate({
          target: seasonSetupProgress.seasonId,
          set: { currentStep, completedSteps, lastSavedAt: now, updatedAt: now },
        });

      const stepMeta = SETUP_STEPS.find((s) => s.step === step);
      await logAudit(
        {
          adminId: actor.id,
          seasonId,
          action: "season.setup_step_saved",
          entityType: "season",
          entityId: seasonId,
          summary: `Saved setup step ${step} — ${stepMeta?.title ?? "Setup"}`,
          metadata: { step, stepKey: stepMeta?.key ?? null, status: nextStatus },
        },
        tx as unknown as Database,
      );
    });
  } catch (error) {
    console.error("[seasons] failed to save setup step", error);
    return {
      ok: false,
      error: "The changes could not be saved. Please try again.",
    };
  }

  const updated = await loadSeasonBundle(seasonId);
  if (!updated) return { ok: false, error: "Season could not be reloaded." };
  return {
    ok: true,
    data: { state: toWizardState(updated), review: computeReviewFromBundle(updated) },
  };
}

/* -------------------------------------------------------------------------- */
/*  Ready / Publish                                                           */
/* -------------------------------------------------------------------------- */

export async function markSeasonReady(
  actor: SessionAdmin,
  seasonId: string,
): Promise<ActionResult<{ status: SeasonStatus; review: ReviewResult }>> {
  if (!hasPermission(actor, "seasons.publish")) {
    return { ok: false, error: "You do not have permission to mark seasons as ready." };
  }
  const db = await getDb();
  const bundle = await loadSeasonBundle(seasonId, db);
  if (!bundle) return { ok: false, error: "Season not found." };
  if (!canEditSetup(bundle.season.status)) {
    return { ok: false, error: "This season has already been published." };
  }

  const review = computeReviewFromBundle(bundle);
  if (!review.readyToPublish) {
    return {
      ok: false,
      error: "Resolve the validation errors before marking this season ready.",
      issues: review.errors,
      warnings: review.warnings,
    };
  }

  await db
    .update(seasons)
    .set({ status: "ready", updatedAt: new Date() })
    .where(eq(seasons.id, seasonId));

  await logAudit({
    adminId: actor.id,
    seasonId,
    action: "season.marked_ready",
    entityType: "season",
    entityId: seasonId,
    summary: `Marked "${bundle.season.name}" as Ready`,
    metadata: { previousStatus: bundle.season.status, warnings: review.warnings.length },
  });

  return { ok: true, data: { status: "ready", review } };
}

export async function publishSeason(
  actor: SessionAdmin,
  seasonId: string,
  options?: { confirm?: boolean },
): Promise<ActionResult<{ status: SeasonStatus; review: ReviewResult }>> {
  if (!hasPermission(actor, "seasons.publish")) {
    return { ok: false, error: "You do not have permission to publish seasons." };
  }
  if (!options?.confirm) {
    return { ok: false, error: "Publishing is a high-impact action. Confirm to continue." };
  }
  const db = await getDb();
  const bundle = await loadSeasonBundle(seasonId, db);
  if (!bundle) return { ok: false, error: "Season not found." };
  if (!canEditSetup(bundle.season.status)) {
    return { ok: false, error: "This season has already been published." };
  }

  const review = computeReviewFromBundle(bundle);
  if (!review.readyToPublish) {
    return {
      ok: false,
      error: "Resolve the validation errors before publishing this season.",
      issues: review.errors,
      warnings: review.warnings,
    };
  }

  const status: SeasonStatus = bundle.config.registration.autoOpenRegistrationOnPublish
    ? "registration_open"
    : "upcoming";
  const now = new Date();

  await db
    .update(seasons)
    .set({ status, publishedAt: now, updatedAt: now })
    .where(eq(seasons.id, seasonId));

  await logAudit({
    adminId: actor.id,
    seasonId,
    action: "season.published",
    entityType: "season",
    entityId: seasonId,
    summary: `Published "${bundle.season.name}" with status ${status}`,
    metadata: {
      previousStatus: bundle.season.status,
      newStatus: status,
      autoOpenRegistration: bundle.config.registration.autoOpenRegistrationOnPublish,
    },
  });

  return { ok: true, data: { status, review } };
}

/* -------------------------------------------------------------------------- */
/*  Season status transitions (post-publish operations)                        */
/* -------------------------------------------------------------------------- */

export type SeasonTransitionAction =
  | "open_registration"
  | "close_registration"
  | "reopen_registration"
  | "start_preparation"
  | "launch_competition"
  | "complete_season"
  | "archive_season";

interface TransitionDefinition {
  label: string;
  from: SeasonStatus[];
  to: SeasonStatus;
  permission: string;
  highImpact?: boolean;
}

const TRANSITIONS: Record<SeasonTransitionAction, TransitionDefinition> = {
  open_registration: {
    label: "Open registration",
    from: ["upcoming", "registration_closed"],
    to: "registration_open",
    permission: "seasons.manage",
  },
  close_registration: {
    label: "Close registration",
    from: ["registration_open"],
    to: "registration_closed",
    permission: "seasons.manage",
  },
  reopen_registration: {
    label: "Reopen registration",
    from: ["registration_closed"],
    to: "registration_open",
    permission: "seasons.manage",
  },
  start_preparation: {
    label: "Start preparation",
    from: ["registration_closed"],
    to: "preparation",
    permission: "seasons.manage",
  },
  launch_competition: {
    label: "Launch competition",
    from: ["preparation"],
    to: "live",
    permission: "seasons.manage",
    highImpact: true,
  },
  complete_season: {
    label: "Complete season",
    from: ["live"],
    to: "completed",
    permission: "seasons.archive",
    highImpact: true,
  },
  archive_season: {
    label: "Archive season",
    from: ["completed"],
    to: "archived",
    permission: "seasons.archive",
  },
};

export async function transitionSeason(
  actor: SessionAdmin,
  seasonId: string,
  action: SeasonTransitionAction,
  options?: { confirm?: boolean; note?: string },
): Promise<ActionResult<{ status: SeasonStatus }>> {
  const def = TRANSITIONS[action];
  if (!def) return { ok: false, error: "Unknown season action." };
  if (!hasPermission(actor, def.permission)) {
    return { ok: false, error: "You do not have permission to perform this action." };
  }
  if (def.highImpact && !options?.confirm) {
    return { ok: false, error: `${def.label} is a high-impact action and requires confirmation.` };
  }

  const db = await getDb();
  const bundle = await loadSeasonBundle(seasonId, db);
  if (!bundle) return { ok: false, error: "Season not found." };
  if (!def.from.includes(bundle.season.status)) {
    return {
      ok: false,
      error: `"${def.label}" is not available while the season is ${bundle.season.status.replace(/_/g, " ")}.`,
    };
  }
  // Launching requires the setup validation to pass (groups/fixtures are prepared later).
  if (action === "launch_competition") {
    const review = computeReviewFromBundle(bundle);
    if (!review.readyToPublish) {
      return {
        ok: false,
        error: "Season configuration has validation errors. Resolve them before launching.",
        issues: review.errors,
      };
    }
  }

  const now = new Date();
  const patch: Partial<typeof seasons.$inferInsert> = { status: def.to, updatedAt: now };
  if (def.to === "completed") patch.completedAt = now;
  if (def.to === "archived") patch.archivedAt = now;
  if (def.to === "live") {
    patch.isPaused = false;
    patch.pausedAt = null;
  }

  await db.update(seasons).set(patch).where(eq(seasons.id, seasonId));
  // Auto-setup groups and fixtures for the newly live season (creates groups,
  // assigns members, generates round-robin fixtures).
  if (def.to === "live") {
    await autoSetupSeason(seasonId);
  }
  await logAudit({
    adminId: actor.id,
    seasonId,
    action: `season.${action}`,
    entityType: "season",
    entityId: seasonId,
    summary: `${def.label}: "${bundle.season.name}" moved from ${bundle.season.status} to ${def.to}`,
    metadata: { from: bundle.season.status, to: def.to, note: options?.note ?? null },
  });

  return { ok: true, data: { status: def.to } };
}

export async function setSeasonPaused(
  actor: SessionAdmin,
  seasonId: string,
  paused: boolean,
): Promise<ActionResult<{ isPaused: boolean }>> {
  if (!hasPermission(actor, "seasons.manage")) {
    return { ok: false, error: "You do not have permission to pause or resume competition." };
  }
  const db = await getDb();
  const bundle = await loadSeasonBundle(seasonId, db);
  if (!bundle) return { ok: false, error: "Season not found." };
  if (bundle.season.status !== "live") {
    return { ok: false, error: "Only a live season can be paused or resumed." };
  }
  const now = new Date();
  await db
    .update(seasons)
    .set({ isPaused: paused, pausedAt: paused ? now : null, updatedAt: now })
    .where(eq(seasons.id, seasonId));
  await logAudit({
    adminId: actor.id,
    seasonId,
    action: paused ? "season.paused" : "season.resumed",
    entityType: "season",
    entityId: seasonId,
    summary: `${paused ? "Paused" : "Resumed"} competition for "${bundle.season.name}"`,
  });
  return { ok: true, data: { isPaused: paused } };
}

/** Count seasons for dashboard helper without throwing when the DB is offline. */
export async function countSeasons(): Promise<number> {
  try {
    const db = await getDb();
    const [row] = await db.select({ count: sql<number>`count(*)::int` }).from(seasons);
    return row?.count ?? 0;
  } catch {
    return 0;
  }
}
