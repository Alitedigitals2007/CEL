import "server-only";
import { createHash, randomBytes } from "node:crypto";
import { cache } from "react";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { and, eq, gt, lt } from "drizzle-orm";
import { getDb } from "@/db";
import {
  adminRolePermissions,
  adminRoles,
  adminSessions,
  adminUserRoles,
  admins,
  permissions,
} from "@/db/schema";
import { resolveAppUrl } from "@/lib/app-url";
import { PERMISSION_KEYS, hasPermission } from "./permissions";

export const SESSION_COOKIE_NAME = "cel_admin_session";
const SESSION_TTL_MS = 1000 * 60 * 60 * 8; // 8 hours

export interface SessionAdmin {
  sessionId: string;
  id: string;
  name: string;
  email: string;
  isSuperAdmin: boolean;
  roles: { key: string; name: string }[];
  permissions: string[];
}

function hashToken(token: string): string {
  return createHash("sha256").update(token).digest("hex");
}

export async function createAdminSession(
  adminId: string,
  meta?: { ip?: string | null; userAgent?: string | null },
): Promise<{ token: string; expiresAt: Date }> {
  const db = await getDb();
  const token = randomBytes(32).toString("base64url");
  const tokenHash = hashToken(token);
  const expiresAt = new Date(Date.now() + SESSION_TTL_MS);

  await db.insert(adminSessions).values({
    adminId,
    tokenHash,
    expiresAt,
    ip: meta?.ip ?? null,
    userAgent: meta?.userAgent ?? null,
  });

  // Opportunistic cleanup of this admin's expired sessions.
  await db
    .delete(adminSessions)
    .where(and(eq(adminSessions.adminId, adminId), lt(adminSessions.expiresAt, new Date())));

  return { token, expiresAt };
}

function shouldUseSecureCookies(): boolean {
  if (process.env.VERCEL === "1") return true;
  return resolveAppUrl(process.env.NEXT_PUBLIC_APP_URL).startsWith("https://");
}

export async function setSessionCookie(token: string, expiresAt: Date): Promise<void> {
  const store = await cookies();
  store.set(SESSION_COOKIE_NAME, token, {
    httpOnly: true,
    sameSite: "lax",
    secure: shouldUseSecureCookies(),
    path: "/",
    expires: expiresAt,
  });
}

export async function clearSessionCookie(): Promise<void> {
  const store = await cookies();
  store.delete(SESSION_COOKIE_NAME);
}

export const getSessionAdmin = cache(async (): Promise<SessionAdmin | null> => {
  const store = await cookies();
  const token = store.get(SESSION_COOKIE_NAME)?.value;
  if (!token) return null;

  try {
    const db = await getDb();
    const tokenHash = hashToken(token);
    const [row] = await db
      .select({ session: adminSessions, admin: admins })
      .from(adminSessions)
      .innerJoin(admins, eq(adminSessions.adminId, admins.id))
      .where(
        and(
          eq(adminSessions.tokenHash, tokenHash),
          gt(adminSessions.expiresAt, new Date()),
          eq(admins.isActive, true),
        ),
      )
      .limit(1);

    if (!row) return null;

    const roleRows = await db
      .select({ key: adminRoles.key, name: adminRoles.name })
      .from(adminUserRoles)
      .innerJoin(adminRoles, eq(adminUserRoles.roleId, adminRoles.id))
      .where(eq(adminUserRoles.adminId, row.admin.id));

    let permissionKeys: string[];
    if (row.admin.isSuperAdmin) {
      permissionKeys = [...PERMISSION_KEYS];
    } else {
      const permRows = await db
        .select({ key: permissions.key })
        .from(adminRolePermissions)
        .innerJoin(adminUserRoles, eq(adminUserRoles.roleId, adminRolePermissions.roleId))
        .innerJoin(permissions, eq(permissions.id, adminRolePermissions.permissionId))
        .where(eq(adminUserRoles.adminId, row.admin.id));
      permissionKeys = [...new Set(permRows.map((r) => r.key))];
    }

    return {
      sessionId: row.session.id,
      id: row.admin.id,
      name: row.admin.name,
      email: row.admin.email,
      isSuperAdmin: row.admin.isSuperAdmin,
      roles: roleRows,
      permissions: permissionKeys,
    };
  } catch (error) {
    console.error("[auth] failed to resolve admin session", error);
    return null;
  }
});

export async function requireAdminPage(): Promise<SessionAdmin> {
  const admin = await getSessionAdmin();
  if (!admin) redirect("/admin/login");
  return admin;
}

export async function requirePermissionPage(permission: string): Promise<SessionAdmin> {
  const admin = await requireAdminPage();
  if (!hasPermission(admin, permission)) redirect("/admin?denied=1");
  return admin;
}

export async function destroyCurrentSession(): Promise<void> {
  const store = await cookies();
  const token = store.get(SESSION_COOKIE_NAME)?.value;
  if (token) {
    try {
      const db = await getDb();
      await db.delete(adminSessions).where(eq(adminSessions.tokenHash, hashToken(token)));
    } catch (error) {
      console.error("[auth] failed to delete session", error);
    }
  }
  store.delete(SESSION_COOKIE_NAME);
}
