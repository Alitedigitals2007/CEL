import "server-only";
import { getDb, type Database } from "@/db";
import { adminAuditLogs } from "@/db/schema";

export interface AuditInput {
  adminId?: string | null;
  seasonId?: string | null;
  action: string;
  entityType?: string | null;
  entityId?: string | null;
  summary: string;
  metadata?: Record<string, unknown> | null;
  ip?: string | null;
}

/**
 * Append an entry to the administrative audit log. Every important admin
 * action (status changes, publishes, overrides, settings changes) must call
 * this. Pass `db` to participate in an existing transaction.
 */
export async function logAudit(input: AuditInput, db?: Database): Promise<void> {
  try {
    const conn = db ?? (await getDb());
    await conn.insert(adminAuditLogs).values({
      adminId: input.adminId ?? null,
      seasonId: input.seasonId ?? null,
      action: input.action,
      entityType: input.entityType ?? null,
      entityId: input.entityId ?? null,
      summary: input.summary,
      metadata: input.metadata ?? null,
      ip: input.ip ?? null,
    });
  } catch (error) {
    console.error("[audit] failed to persist audit log", error);
  }
}
