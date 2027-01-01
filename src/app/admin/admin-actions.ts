"use server";

import { getSessionAdmin } from "@/lib/auth/session";
import {
  assignRoleToAdmin,
  createAdmin,
  createAnnouncement,
  createCustomRole,
  deleteAnnouncement,
  deleteCompetitionSetting,
  publishAnnouncement,
  removeRoleFromAdmin,
  setAdminActive,
  updateCustomRolePermissions,
  updateSeasonGame,
  upsertCompetitionSetting,
} from "@/lib/admin/admin-service";
import type { ActionResult } from "@/lib/seasons/errors";

async function requireActor() {
  const admin = await getSessionAdmin();
  if (!admin) {
    return { ok: false as const, error: "Your session has expired. Please sign in again." };
  }
  return { ok: true as const, admin };
}

export async function createAdminAction(input: unknown): Promise<ActionResult<{ id: string }>> {
  const auth = await requireActor();
  if (!auth.ok) return { ok: false, error: auth.error };
  const parsed = input as {
    name?: unknown;
    email?: unknown;
    password?: unknown;
    roleIds?: unknown;
  };
  if (typeof parsed?.name !== "string" || typeof parsed?.email !== "string" || typeof parsed?.password !== "string") {
    return { ok: false, error: "Please provide a name, email and password." };
  }
  return createAdmin(auth.admin, {
    name: parsed.name,
    email: parsed.email,
    password: parsed.password,
    roleIds: Array.isArray(parsed.roleIds)
      ? parsed.roleIds.filter((k): k is string => typeof k === "string")
      : undefined,
  });
}

export async function setAdminActiveAction(
  adminId: string,
  active: boolean,
): Promise<ActionResult<{ isActive: boolean }>> {
  const auth = await requireActor();
  if (!auth.ok) return { ok: false, error: auth.error };
  return setAdminActive(auth.admin, adminId, active);
}

export async function assignRoleAction(
  adminId: string,
  roleId: string,
): Promise<ActionResult<{ assigned: boolean }>> {
  const auth = await requireActor();
  if (!auth.ok) return { ok: false, error: auth.error };
  return assignRoleToAdmin(auth.admin, adminId, roleId);
}

export async function removeRoleAction(
  adminId: string,
  roleId: string,
): Promise<ActionResult<{ removed: boolean }>> {
  const auth = await requireActor();
  if (!auth.ok) return { ok: false, error: auth.error };
  return removeRoleFromAdmin(auth.admin, adminId, roleId);
}

export async function createCustomRoleAction(input: unknown): Promise<ActionResult<{ id: string }>> {
  const auth = await requireActor();
  if (!auth.ok) return { ok: false, error: auth.error };
  const parsed = input as {
    key?: string;
    name?: string;
    description?: string;
    permissionKeys?: string[];
  };
  if (
    typeof parsed?.key !== "string" ||
    typeof parsed?.name !== "string" ||
    !Array.isArray(parsed?.permissionKeys)
  ) {
    return { ok: false, error: "Please provide a role key, name and permissions." };
  }
  return createCustomRole(auth.admin, {
    key: parsed.key,
    name: parsed.name,
    description: typeof parsed.description === "string" ? parsed.description : undefined,
    permissionKeys: parsed.permissionKeys.filter((k): k is string => typeof k === "string"),
  });
}

export async function updateRolePermissionsAction(
  roleId: string,
  permissionKeys: unknown,
): Promise<ActionResult<{ updated: boolean }>> {
  const auth = await requireActor();
  if (!auth.ok) return { ok: false, error: auth.error };
  if (!Array.isArray(permissionKeys)) {
    return { ok: false, error: "Permissions must be an array." };
  }
  return updateCustomRolePermissions(
    auth.admin,
    roleId,
    permissionKeys.filter((k): k is string => typeof k === "string"),
  );
}

export async function updateSeasonGameAction(
  gameId: string,
  input: { enabled?: boolean; capacity?: number; feeKobo?: number },
): Promise<ActionResult<{ updated: boolean }>> {
  const auth = await requireActor();
  if (!auth.ok) return { ok: false, error: auth.error };
  return updateSeasonGame(auth.admin, gameId, input);
}

export async function upsertSettingAction(input: unknown): Promise<ActionResult<{ key: string }>> {
  const auth = await requireActor();
  if (!auth.ok) return { ok: false, error: auth.error };
  const parsed = input as { key?: string; valueJson?: string } | null;
  if (!parsed || typeof parsed.key !== "string" || typeof parsed.valueJson !== "string") {
    return { ok: false, error: "Please provide a setting key and JSON value." };
  }
  return upsertCompetitionSetting(auth.admin, parsed.key, parsed.valueJson);
}

export async function deleteSettingAction(key: string): Promise<ActionResult<{ deleted: boolean }>> {
  const auth = await requireActor();
  if (!auth.ok) return { ok: false, error: auth.error };
  return deleteCompetitionSetting(auth.admin, key);
}

export async function createAnnouncementAction(input: unknown): Promise<ActionResult<{ id: string }>> {
  const auth = await requireActor();
  if (!auth.ok) return { ok: false, error: auth.error };
  const parsed = input as {
    seasonId?: string;
    title?: string;
    slug?: string;
    body?: string;
    audience?: string;
    isPublished?: boolean;
    isPinned?: boolean;
  } | null;
  if (!parsed || typeof parsed.seasonId !== "string" || typeof parsed.title !== "string" || typeof parsed.body !== "string") {
    return { ok: false, error: "Please provide season, title and body." };
  }
  return createAnnouncement(auth.admin, {
    seasonId: parsed.seasonId,
    title: parsed.title,
    slug: typeof parsed.slug === "string" ? parsed.slug : undefined,
    body: parsed.body,
    audience: typeof parsed.audience === "string" ? parsed.audience : undefined,
    isPublished: Boolean(parsed.isPublished),
    isPinned: Boolean(parsed.isPinned),
  });
}

export async function publishAnnouncementAction(
  announcementId: string,
  published: boolean,
): Promise<ActionResult<{ isPublished: boolean }>> {
  const auth = await requireActor();
  if (!auth.ok) return { ok: false, error: auth.error };
  return publishAnnouncement(auth.admin, announcementId, published);
}

export async function deleteAnnouncementAction(
  announcementId: string,
): Promise<ActionResult<{ deleted: boolean }>> {
  const auth = await requireActor();
  if (!auth.ok) return { ok: false, error: auth.error };
  return deleteAnnouncement(auth.admin, announcementId);
}
