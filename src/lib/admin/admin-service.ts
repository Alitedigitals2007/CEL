import { and, count, countDistinct, eq, inArray, sql } from "drizzle-orm";
import { getDb } from "@/db";
import {
  adminRolePermissions,
  adminRoles,
  adminUserRoles,
  admins,
  competitionSettings,
  participantGameEntries,
  paymentTransactions,
  permissions,
  registrations,
  seasonAnnouncements,
  seasonGames,
  seasons,
} from "@/db/schema";
import { hasPermission } from "@/lib/auth/permissions";
import type { SessionAdmin } from "@/lib/auth/session";
import { logAudit } from "@/lib/auth/audit";
import { hashPassword } from "@/lib/auth/password";
import type { ActionResult } from "@/lib/seasons/errors";

export async function listAdminsWithRoles() {
  const db = await getDb();
  const rows = await db.select().from(admins).orderBy(admins.createdAt);
  const roleRows = await db
    .select({ adminUserRoles, adminRoles })
    .from(adminUserRoles)
    .innerJoin(adminRoles, eq(adminUserRoles.roleId, adminRoles.id));
  const rolesByAdmin = new Map<string, { id: string; key: string; name: string }[]>();
  for (const row of roleRows) {
    const list = rolesByAdmin.get(row.adminUserRoles.adminId) ?? [];
    list.push({
      id: row.adminRoles.id,
      key: row.adminRoles.key,
      name: row.adminRoles.name,
    });
    rolesByAdmin.set(row.adminUserRoles.adminId, list);
  }
  return rows.map((admin) => ({
    id: admin.id,
    name: admin.name,
    email: admin.email,
    isSuperAdmin: admin.isSuperAdmin,
    isActive: admin.isActive,
    lastLoginAt: admin.lastLoginAt,
    createdAt: admin.createdAt,
    roles: rolesByAdmin.get(admin.id) ?? [],
  }));
}

export async function setAdminActive(
  actor: SessionAdmin,
  adminId: string,
  active: boolean,
): Promise<ActionResult<{ isActive: boolean }>> {
  if (!hasPermission(actor, "admins.manage")) {
    return { ok: false, error: "You do not have permission to manage administrators." };
  }
  try {
    const db = await getDb();
    const [admin] = await db.select().from(admins).where(eq(admins.id, adminId)).limit(1);
    if (!admin) return { ok: false, error: "Administrator not found." };
    if (admin.isSuperAdmin && !actor.isSuperAdmin) {
      return { ok: false, error: "Only a Super Admin can change another Super Admin." };
    }
    if (admin.id === actor.id && !active) {
      return { ok: false, error: "You cannot deactivate your own account." };
    }
    await db
      .update(admins)
      .set({ isActive: active, updatedAt: new Date() })
      .where(eq(admins.id, adminId));
    await logAudit({
      adminId: actor.id,
      action: active ? "admin.activated" : "admin.deactivated",
      entityType: "admin",
      entityId: adminId,
      summary: `${actor.name} ${active ? "activated" : "deactivated"} ${admin.name}`,
      metadata: { targetAdminId: adminId },
    });
    return { ok: true, data: { isActive: active } };
  } catch (error) {
    console.error("[admin-users] set active failed", error);
    return { ok: false, error: "Could not update the administrator." };
  }
}

export async function assignRoleToAdmin(
  actor: SessionAdmin,
  adminId: string,
  roleId: string,
): Promise<ActionResult<{ assigned: boolean }>> {
  if (!hasPermission(actor, "roles.manage")) {
    return { ok: false, error: "You do not have permission to manage roles." };
  }
  try {
    const db = await getDb();
    const [admin] = await db.select().from(admins).where(eq(admins.id, adminId)).limit(1);
    const [role] = await db.select().from(adminRoles).where(eq(adminRoles.id, roleId)).limit(1);
    if (!admin || !role) return { ok: false, error: "Administrator or role not found." };
    await db
      .insert(adminUserRoles)
      .values({ adminId, roleId, assignedAt: new Date() })
      .onConflictDoNothing();
    await logAudit({
      adminId: actor.id,
      action: "admin.role_assigned",
      entityType: "admin",
      entityId: adminId,
      summary: `${actor.name} assigned role ${role.name} to ${admin.name}`,
      metadata: { roleId, roleKey: role.key },
    });
    return { ok: true, data: { assigned: true } };
  } catch (error) {
    console.error("[admin-users] assign role failed", error);
    return { ok: false, error: "Could not assign the role." };
  }
}

export async function removeRoleFromAdmin(
  actor: SessionAdmin,
  adminId: string,
  roleId: string,
): Promise<ActionResult<{ removed: boolean }>> {
  if (!hasPermission(actor, "roles.manage")) {
    return { ok: false, error: "You do not have permission to manage roles." };
  }
  try {
    const db = await getDb();
    const [admin] = await db.select().from(admins).where(eq(admins.id, adminId)).limit(1);
    const [role] = await db.select().from(adminRoles).where(eq(adminRoles.id, roleId)).limit(1);
    if (!admin || !role) return { ok: false, error: "Administrator or role not found." };
    await db
      .delete(adminUserRoles)
      .where(and(eq(adminUserRoles.adminId, adminId), eq(adminUserRoles.roleId, roleId)));
    await logAudit({
      adminId: actor.id,
      action: "admin.role_removed",
      entityType: "admin",
      entityId: adminId,
      summary: `${actor.name} removed role ${role.name} from ${admin.name}`,
      metadata: { roleId, roleKey: role.key },
    });
    return { ok: true, data: { removed: true } };
  } catch (error) {
    console.error("[admin-users] remove role failed", error);
    return { ok: false, error: "Could not remove the role." };
  }
}

export async function listRolesWithPermissions() {
  const db = await getDb();
  const roleRows = await db.select().from(adminRoles).orderBy(adminRoles.createdAt);
  const rolePermissionRows = await db
    .select({ adminRolePermissions, permissions })
    .from(adminRolePermissions)
    .innerJoin(permissions, eq(adminRolePermissions.permissionId, permissions.id));
  const keysByRole = new Map<string, string[]>();
  for (const row of rolePermissionRows) {
    const keys = keysByRole.get(row.adminRolePermissions.roleId) ?? [];
    keys.push(row.permissions.key);
    keysByRole.set(row.adminRolePermissions.roleId, keys);
  }
  return roleRows.map((role) => ({
    id: role.id,
    key: role.key,
    name: role.name,
    description: role.description,
    isSystem: role.isSystem,
    permissionKeys: keysByRole.get(role.id) ?? [],
  }));
}

export async function createCustomRole(
  actor: SessionAdmin,
  input: { key: string; name: string; description?: string; permissionKeys: string[] },
): Promise<ActionResult<{ id: string }>> {
  if (!hasPermission(actor, "roles.manage")) {
    return { ok: false, error: "You do not have permission to manage roles." };
  }
  const { key, name, description, permissionKeys } = input;
  if (!/^[a-z0-9_]+$/.test(key)) {
    return { ok: false, error: "Role key must use lowercase letters, numbers and underscores." };
  }
  try {
    const db = await getDb();
    const [existing] = await db.select().from(adminRoles).where(eq(adminRoles.key, key)).limit(1);
    if (existing) return { ok: false, error: "A role with that key already exists." };
    const validPermissions = await db
      .select({ id: permissions.id, key: permissions.key })
      .from(permissions)
      .where(inArray(permissions.key, permissionKeys));
    const validIds = validPermissions.map((p) => p.id);
    const [role] = await db
      .insert(adminRoles)
      .values({
        key,
        name,
        description: description ?? null,
        isSystem: false,
        createdAt: new Date(),
        updatedAt: new Date(),
      })
      .returning();
    if (validIds.length > 0) {
      await db.insert(adminRolePermissions).values(
        validIds.map((permissionId) => ({ roleId: role.id, permissionId })),
      );
    }
    await logAudit({
      adminId: actor.id,
      action: "role.created",
      entityType: "role",
      entityId: role.id,
      summary: `${actor.name} created role ${name}`,
      metadata: { roleKey: key, permissionKeys: validPermissions.map((p) => p.key) },
    });
    return { ok: true, data: { id: role.id } };
  } catch (error) {
    console.error("[admin-roles] create role failed", error);
    return { ok: false, error: "Could not create the role." };
  }
}

export async function updateCustomRolePermissions(
  actor: SessionAdmin,
  roleId: string,
  permissionKeys: string[],
): Promise<ActionResult<{ updated: boolean }>> {
  if (!hasPermission(actor, "roles.manage")) {
    return { ok: false, error: "You do not have permission to manage roles." };
  }
  try {
    const db = await getDb();
    const [role] = await db.select().from(adminRoles).where(eq(adminRoles.id, roleId)).limit(1);
    if (!role) return { ok: false, error: "Role not found." };
    if (role.isSystem) {
      return { ok: false, error: "System roles cannot be edited here." };
    }
    const validPermissions = await db
      .select({ id: permissions.id, key: permissions.key })
      .from(permissions)
      .where(inArray(permissions.key, permissionKeys));
    await db.delete(adminRolePermissions).where(eq(adminRolePermissions.roleId, roleId));
    if (validPermissions.length > 0) {
      await db.insert(adminRolePermissions).values(
        validPermissions.map((p) => ({ roleId, permissionId: p.id })),
      );
    }
    await logAudit({
      adminId: actor.id,
      action: "role.permissions_updated",
      entityType: "role",
      entityId: roleId,
      summary: `${actor.name} updated permissions for ${role.name}`,
      metadata: { permissionKeys: validPermissions.map((p) => p.key) },
    });
    return { ok: true, data: { updated: true } };
  } catch (error) {
    console.error("[admin-roles] update permissions failed", error);
    return { ok: false, error: "Could not update role permissions." };
  }
}

export async function updateSeasonGame(
  actor: SessionAdmin,
  gameId: string,
  input: { enabled?: boolean; capacity?: number; feeKobo?: number },
): Promise<ActionResult<{ updated: boolean }>> {
  if (!hasPermission(actor, "games.manage")) {
    return { ok: false, error: "You do not have permission to manage games." };
  }
  try {
    const db = await getDb();
    const [game] = await db.select().from(seasonGames).where(eq(seasonGames.id, gameId)).limit(1);
    if (!game) return { ok: false, error: "Game not found." };
    const updates: Partial<typeof seasonGames.$inferSelect> = { updatedAt: new Date() };
    if (input.enabled !== undefined) updates.enabled = input.enabled;
    if (input.capacity !== undefined) {
      if (input.capacity < 2) return { ok: false, error: "Capacity must be at least 2." };
      updates.capacity = input.capacity;
    }
    if (input.feeKobo !== undefined) {
      if (input.feeKobo < 0) return { ok: false, error: "Fee cannot be negative." };
      updates.feeKobo = input.feeKobo;
    }
    await db.update(seasonGames).set(updates).where(eq(seasonGames.id, gameId));
    await logAudit({
      adminId: actor.id,
      seasonId: game.seasonId,
      action: "game.updated",
      entityType: "season_game",
      entityId: gameId,
      summary: `${actor.name} updated game ${game.name}`,
      metadata: { gameKey: game.gameKey, changes: input },
    });
    return { ok: true, data: { updated: true } };
  } catch (error) {
    console.error("[admin-games] update game failed", error);
    return { ok: false, error: "Could not update the game." };
  }
}

export async function listSeasonGamesAdmin(seasonId?: string) {
  const db = await getDb();
  const conditions = seasonId ? eq(seasonGames.seasonId, seasonId) : undefined;
  return db
    .select({ game: seasonGames, season: seasons })
    .from(seasonGames)
    .innerJoin(seasons, eq(seasonGames.seasonId, seasons.id))
    .where(conditions)
    .orderBy(seasonGames.sortOrder);
}

export async function listCompetitionSettings() {
  const db = await getDb();
  return db.select().from(competitionSettings).orderBy(competitionSettings.key);
}

export async function upsertCompetitionSetting(
  actor: SessionAdmin,
  key: string,
  valueJson: string,
): Promise<ActionResult<{ key: string }>> {
  if (!hasPermission(actor, "settings.manage")) {
    return { ok: false, error: "You do not have permission to manage platform settings." };
  }
  const trimmedKey = key.trim();
  if (!/^[a-z0-9_.-]+$/.test(trimmedKey) || trimmedKey.length > 120) {
    return { ok: false, error: "Enter a valid setting key." };
  }
  let parsed: unknown;
  try {
    parsed = JSON.parse(valueJson);
  } catch {
    return { ok: false, error: "Setting value must be valid JSON." };
  }
  try {
    const db = await getDb();
    await db
      .insert(competitionSettings)
      .values({
        key: trimmedKey,
        value: parsed as Record<string, unknown>,
        updatedAt: new Date(),
      })
      .onConflictDoUpdate({
        target: competitionSettings.key,
        set: { value: parsed as Record<string, unknown>, updatedAt: new Date() },
      });
    await logAudit({
      adminId: actor.id,
      action: "setting.updated",
      entityType: "setting",
      entityId: trimmedKey,
      summary: `${actor.name} updated platform setting ${trimmedKey}`,
      metadata: { key: trimmedKey },
    });
    return { ok: true, data: { key: trimmedKey } };
  } catch (error) {
    console.error("[admin-settings] upsert failed", error);
    return { ok: false, error: "Could not save the setting." };
  }
}

export async function deleteCompetitionSetting(
  actor: SessionAdmin,
  key: string,
): Promise<ActionResult<{ deleted: boolean }>> {
  if (!hasPermission(actor, "settings.manage")) {
    return { ok: false, error: "You do not have permission to manage platform settings." };
  }
  try {
    const db = await getDb();
    await db.delete(competitionSettings).where(eq(competitionSettings.key, key));
    await logAudit({
      adminId: actor.id,
      action: "setting.deleted",
      entityType: "setting",
      entityId: key,
      summary: `${actor.name} deleted platform setting ${key}`,
      metadata: { key },
    });
    return { ok: true, data: { deleted: true } };
  } catch (error) {
    console.error("[admin-settings] delete failed", error);
    return { ok: false, error: "Could not delete the setting." };
  }
}

export async function listSeasonAnnouncements(seasonId?: string) {
  const db = await getDb();
  const conditions = seasonId ? eq(seasonAnnouncements.seasonId, seasonId) : undefined;
  const rows = await db
    .select({ announcement: seasonAnnouncements, adminName: admins.name })
    .from(seasonAnnouncements)
    .leftJoin(admins, eq(seasonAnnouncements.createdBy, admins.id))
    .where(conditions)
    .orderBy(seasonAnnouncements.createdAt);
  return rows.map((row) => ({
    ...row.announcement,
    adminName: row.adminName,
  }));
}

export async function createAdmin(
  actor: SessionAdmin,
  input: { name: string; email: string; password: string; roleIds?: string[] },
): Promise<ActionResult<{ id: string }>> {
  if (!hasPermission(actor, "admins.manage")) {
    return { ok: false, error: "You do not have permission to manage administrators." };
  }
  const name = input.name.trim();
  const email = input.email.trim().toLowerCase();
  if (name.length < 2) return { ok: false, error: "Administrator name is too short." };
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    return { ok: false, error: "Enter a valid email address." };
  }
  if (input.password.length < 8) {
    return { ok: false, error: "Password must be at least 8 characters." };
  }
  try {
    const db = await getDb();
    const [existing] = await db.select({ id: admins.id }).from(admins).where(eq(admins.email, email)).limit(1);
    if (existing) return { ok: false, error: "An administrator with that email already exists." };
    const now = new Date();
    const [created] = await db
      .insert(admins)
      .values({
        name,
        email,
        passwordHash: await hashPassword(input.password),
        isSuperAdmin: false,
        isActive: true,
        createdAt: now,
        updatedAt: now,
      })
      .returning({ id: admins.id });
    const roleIds = (input.roleIds ?? []).filter((id): id is string => typeof id === "string");
    if (roleIds.length > 0) {
      const validRoles = await db
        .select({ id: adminRoles.id, key: adminRoles.key, name: adminRoles.name })
        .from(adminRoles)
        .where(inArray(adminRoles.id, roleIds))
        // Only a Super Admin can grant the Super Admin role; created admins never get
        // full platform access unless explicitly granted by a Super Admin.
        .then((rows) => actor.isSuperAdmin ? rows : rows.filter((r) => r.key !== "super_admin"));
      await db
        .insert(adminUserRoles)
        .values(validRoles.map((r) => ({ adminId: created.id, roleId: r.id, assignedAt: now })))
        .onConflictDoNothing();
      await logAudit({
        adminId: actor.id,
        action: "admin.role_assigned",
        entityType: "admin",
        entityId: created.id,
        summary: `${actor.name} assigned role ${validRoles.map((r) => r.name).join(", ")} to new administrator ${name}`,
        metadata: { targetAdminId: created.id, roleKeys: validRoles.map((r) => r.key) },
      });
    }
    await logAudit({
      adminId: actor.id,
      action: "admin.created",
      entityType: "admin",
      entityId: created.id,
      summary: `${actor.name} created administrator ${name}`,
      metadata: { targetAdminId: created.id },
    });
    return { ok: true, data: { id: created.id } };
  } catch (error) {
    console.error("[admin-users] create admin failed", error);
    return { ok: false, error: "Could not create the administrator." };
  }
}

export async function createAnnouncement(
  actor: SessionAdmin,
  input: {
    seasonId: string;
    title: string;
    slug?: string;
    body: string;
    audience?: string;
    isPublished?: boolean;
    isPinned?: boolean;
  },
): Promise<ActionResult<{ id: string }>> {
  if (!hasPermission(actor, "announcements.manage")) {
    return { ok: false, error: "You do not have permission to manage announcements." };
  }
  const { seasonId, title, slug, body, audience, isPublished, isPinned } = input;
  if (title.trim().length < 3) return { ok: false, error: "Announcement title is too short." };
  if (body.trim().length < 10) return { ok: false, error: "Announcement body is too short." };
  try {
    const db = await getDb();
    const now = new Date();
    const [created] = await db
      .insert(seasonAnnouncements)
      .values({
        seasonId,
        title: title.trim(),
        slug: slug?.trim() || null,
        body: body.trim(),
        audience: audience?.trim() || "public",
        isPublished: Boolean(isPublished),
        isPinned: Boolean(isPinned),
        publishedAt: isPublished ? now : null,
        createdBy: actor.id,
        createdAt: now,
        updatedAt: now,
      })
      .returning({ id: seasonAnnouncements.id });
    await logAudit({
      adminId: actor.id,
      seasonId,
      action: "announcement.created",
      entityType: "announcement",
      entityId: created.id,
      summary: `${actor.name} created announcement ${title.trim()}`,
      metadata: { title: title.trim(), published: Boolean(isPublished) },
    });
    return { ok: true, data: { id: created.id } };
  } catch (error) {
    console.error("[admin-announcements] create failed", error);
    return { ok: false, error: "Could not create the announcement." };
  }
}

export async function publishAnnouncement(
  actor: SessionAdmin,
  announcementId: string,
  published: boolean,
): Promise<ActionResult<{ isPublished: boolean }>> {
  if (!hasPermission(actor, "announcements.manage")) {
    return { ok: false, error: "You do not have permission to manage announcements." };
  }
  try {
    const db = await getDb();
    const [row] = await db
      .select()
      .from(seasonAnnouncements)
      .where(eq(seasonAnnouncements.id, announcementId))
      .limit(1);
    if (!row) return { ok: false, error: "Announcement not found." };
    const now = new Date();
    await db
      .update(seasonAnnouncements)
      .set({
        isPublished: published,
        publishedAt: published ? now : null,
        updatedAt: now,
      })
      .where(eq(seasonAnnouncements.id, announcementId));
    await logAudit({
      adminId: actor.id,
      seasonId: row.seasonId,
      action: published ? "announcement.published" : "announcement.unpublished",
      entityType: "announcement",
      entityId: announcementId,
      summary: `${actor.name} ${published ? "published" : "unpublished"} ${row.title}`,
      metadata: { title: row.title },
    });
    return { ok: true, data: { isPublished: published } };
  } catch (error) {
    console.error("[admin-announcements] publish failed", error);
    return { ok: false, error: "Could not update the announcement." };
  }
}

export async function deleteAnnouncement(
  actor: SessionAdmin,
  announcementId: string,
): Promise<ActionResult<{ deleted: boolean }>> {
  if (!hasPermission(actor, "announcements.manage")) {
    return { ok: false, error: "You do not have permission to manage announcements." };
  }
  try {
    const db = await getDb();
    const [row] = await db
      .select()
      .from(seasonAnnouncements)
      .where(eq(seasonAnnouncements.id, announcementId))
      .limit(1);
    if (!row) return { ok: false, error: "Announcement not found." };
    await db.delete(seasonAnnouncements).where(eq(seasonAnnouncements.id, announcementId));
    await logAudit({
      adminId: actor.id,
      seasonId: row.seasonId,
      action: "announcement.deleted",
      entityType: "announcement",
      entityId: announcementId,
      summary: `${actor.name} deleted announcement ${row.title}`,
      metadata: { title: row.title },
    });
    return { ok: true, data: { deleted: true } };
  } catch (error) {
    console.error("[admin-announcements] delete failed", error);
    return { ok: false, error: "Could not delete the announcement." };
  }
}
export interface PlatformReportCounts {
  seasons: number;
  publishedSeasons: number;
  activeRegistrations: number;
  pendingPayments: number;
  successfulPayments: number;
  activePlayers: number;
  activeEntries: number;
  publishedAnnouncements: number;
  activeAdmins: number;
}

export async function getPlatformReportCounts(): Promise<PlatformReportCounts> {
  const db = await getDb();
  const [seasonRow] = await db
    .select({ total: count(), published: sql<number>`count(*) filter (where ${seasons.publishedAt} is not null)::int` })
    .from(seasons);
  const [registrationRow] = await db
    .select({ active: sql<number>`count(*) filter (where ${registrations.status} = 'active')::int` })
    .from(registrations);
  const [paymentRow] = await db
    .select({
      pending: sql<number>`count(*) filter (where ${paymentTransactions.status} = 'pending')::int`,
      success: sql<number>`count(*) filter (where ${paymentTransactions.status} = 'success')::int`,
    })
    .from(paymentTransactions);
  const [playerRow] = await db
    .select({ value: countDistinct(participantGameEntries.participantId) })
    .from(participantGameEntries)
    .where(eq(participantGameEntries.status, "active"));
  const [entryRow] = await db
    .select({ value: count() })
    .from(participantGameEntries)
    .where(eq(participantGameEntries.status, "active"));
  const [announcementRow] = await db
    .select({ value: count() })
    .from(seasonAnnouncements)
    .where(eq(seasonAnnouncements.isPublished, true));
  const [adminRow] = await db
    .select({ value: count() })
    .from(admins)
    .where(eq(admins.isActive, true));
  return {
    seasons: Number(seasonRow?.total ?? 0),
    publishedSeasons: Number(seasonRow?.published ?? 0),
    activeRegistrations: Number(registrationRow?.active ?? 0),
    pendingPayments: Number(paymentRow?.pending ?? 0),
    successfulPayments: Number(paymentRow?.success ?? 0),
    activePlayers: Number(playerRow?.value ?? 0),
    activeEntries: Number(entryRow?.value ?? 0),
    publishedAnnouncements: Number(announcementRow?.value ?? 0),
    activeAdmins: Number(adminRow?.value ?? 0),
  };
}
