"use server";

import { eq } from "drizzle-orm";
import { getDb } from "@/db";
import { admins } from "@/db/schema";
import { verifyPassword } from "@/lib/auth/password";
import {
  createAdminSession,
  destroyCurrentSession,
  getSessionAdmin,
  setSessionCookie,
} from "@/lib/auth/session";
import { getRequestMeta } from "@/lib/auth/request";
import { logAudit } from "@/lib/auth/audit";
import { hasPermission } from "@/lib/auth/permissions";
import { loginSchema } from "@/lib/validation/season-setup";
import { zodFieldErrors, type ActionResult } from "@/lib/seasons/errors";
import {
  createSeasonDraft,
  markSeasonReady,
  publishSeason,
  saveSetupStep,
  setSeasonPaused,
  transitionSeason,
  type SeasonTransitionAction,
} from "@/lib/seasons/setup-service";
import type { ReviewResult } from "@/lib/seasons/review";
import type { WizardState } from "@/lib/seasons/setup-mapping";
import type { SeasonStatus } from "@/db/schema/season-config";

/* -------------------------------------------------------------------------- */
/*  Login rate limiting (in-memory, per email + IP)                           */
/* -------------------------------------------------------------------------- */

const MAX_ATTEMPTS = 5;
const LOCK_MS = 10 * 60 * 1000;

interface AttemptRecord {
  count: number;
  lockedUntil: number;
}

const attempts = new Map<string, AttemptRecord>();

function attemptKey(email: string, ip: string | null): string {
  return `${email.toLowerCase()}|${ip ?? "unknown"}`;
}

function checkLocked(key: string): number {
  const record = attempts.get(key);
  if (!record) return 0;
  if (record.lockedUntil > Date.now()) return record.lockedUntil - Date.now();
  if (record.lockedUntil !== 0 && record.lockedUntil <= Date.now()) {
    attempts.delete(key);
  }
  return 0;
}

function registerFailure(key: string): void {
  const record = attempts.get(key) ?? { count: 0, lockedUntil: 0 };
  record.count += 1;
  if (record.count >= MAX_ATTEMPTS) {
    record.lockedUntil = Date.now() + LOCK_MS;
    record.count = 0;
  }
  attempts.set(key, record);
  // Opportunistic cleanup to keep the map small.
  if (attempts.size > 5000) {
    const now = Date.now();
    for (const [k, v] of attempts) {
      if (v.lockedUntil !== 0 && v.lockedUntil <= now) attempts.delete(k);
    }
  }
}

/* -------------------------------------------------------------------------- */
/*  Auth                                                                      */
/* -------------------------------------------------------------------------- */

export async function loginAction(
  input: unknown,
): Promise<ActionResult<{ name: string }>> {
  const parsed = loginSchema.safeParse(input);
  if (!parsed.success) {
    return {
      ok: false,
      error: "Enter a valid email address and password.",
      fieldErrors: zodFieldErrors(parsed.error),
    };
  }

  const meta = await getRequestMeta();
  const key = attemptKey(parsed.data.email, meta.ip);
  const lockedMs = checkLocked(key);
  if (lockedMs > 0) {
    const minutes = Math.ceil(lockedMs / 60_000);
    return {
      ok: false,
      error: `Too many failed attempts. Try again in about ${minutes} minute${minutes === 1 ? "" : "s"}.`,
    };
  }

  const db = await getDb();
  const email = parsed.data.email.trim().toLowerCase();
  const [admin] = await db.select().from(admins).where(eq(admins.email, email)).limit(1);

  if (!admin || !admin.isActive) {
    registerFailure(key);
    return { ok: false, error: "Invalid email or password." };
  }

  const valid = await verifyPassword(parsed.data.password, admin.passwordHash);
  if (!valid) {
    registerFailure(key);
    return { ok: false, error: "Invalid email or password." };
  }

  attempts.delete(key);
  const session = await createAdminSession(admin.id, {
    ip: meta.ip,
    userAgent: meta.userAgent,
  });
  await setSessionCookie(session.token, session.expiresAt);

  await db
    .update(admins)
    .set({ lastLoginAt: new Date(), updatedAt: new Date() })
    .where(eq(admins.id, admin.id));

  await logAudit({
    adminId: admin.id,
    action: "auth.login",
    entityType: "admin",
    entityId: admin.id,
    summary: `${admin.name} signed in to the admin console`,
    ip: meta.ip,
  });

  return { ok: true, data: { name: admin.name } };
}

export async function logoutAction(): Promise<void> {
  const admin = await getSessionAdmin();
  if (admin) {
    await logAudit({
      adminId: admin.id,
      action: "auth.logout",
      entityType: "admin",
      entityId: admin.id,
      summary: `${admin.name} signed out`,
    });
  }
  await destroyCurrentSession();
}

/* -------------------------------------------------------------------------- */
/*  Seasons                                                                   */
/* -------------------------------------------------------------------------- */

async function requireActor() {
  const admin = await getSessionAdmin();
  if (!admin) {
    return { ok: false as const, error: "Your session has expired. Please sign in again." };
  }
  return { ok: true as const, admin };
}

export async function createSeasonAction(
  input: unknown,
): Promise<ActionResult<{ id: string }>> {
  const auth = await requireActor();
  if (!auth.ok) return { ok: false, error: auth.error };
  const result = await createSeasonDraft(auth.admin, input);
  if (!result.ok) return result;
  return { ok: true, data: { id: result.data.id } };
}

export async function saveSetupStepAction(
  seasonId: string,
  step: number,
  input: unknown,
): Promise<ActionResult<{ state: WizardState; review: ReviewResult }>> {
  const auth = await requireActor();
  if (!auth.ok) return { ok: false, error: auth.error };
  return saveSetupStep(auth.admin, seasonId, step, input);
}

export async function markSeasonReadyAction(
  seasonId: string,
): Promise<ActionResult<{ status: SeasonStatus; review: ReviewResult }>> {
  const auth = await requireActor();
  if (!auth.ok) return { ok: false, error: auth.error };
  return markSeasonReady(auth.admin, seasonId);
}

export async function publishSeasonAction(
  seasonId: string,
  confirm: boolean,
): Promise<ActionResult<{ status: SeasonStatus; review: ReviewResult }>> {
  const auth = await requireActor();
  if (!auth.ok) return { ok: false, error: auth.error };
  return publishSeason(auth.admin, seasonId, { confirm });
}

export async function transitionSeasonAction(
  seasonId: string,
  action: SeasonTransitionAction,
  confirm = false,
  note?: string,
): Promise<ActionResult<{ status: SeasonStatus }>> {
  const auth = await requireActor();
  if (!auth.ok) return { ok: false, error: auth.error };
  const trimmed = note?.trim();
  return transitionSeason(auth.admin, seasonId, action, {
    confirm,
    ...(trimmed ? { note: trimmed.slice(0, 500) } : {}),
  });
}

export async function setSeasonPausedAction(
  seasonId: string,
  paused: boolean,
): Promise<ActionResult<{ isPaused: boolean }>> {
  const auth = await requireActor();
  if (!auth.ok) return { ok: false, error: auth.error };
  return setSeasonPaused(auth.admin, seasonId, paused);
}

export async function canManageSeasonsAction(): Promise<boolean> {
  const admin = await getSessionAdmin();
  return admin ? hasPermission(admin, "seasons.manage") : false;
}
