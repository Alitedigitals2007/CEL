import "server-only";
import { desc, eq } from "drizzle-orm";
import { getDb } from "@/db";
import {
  adminAuditLogs,
  admins,
  seasonGames,
  seasonSettings,
  seasons,
  seasonSetupProgress,
} from "@/db/schema";
import type { SeasonStatus } from "@/db/schema/season-config";
import { normalizeConfig } from "./setup-mapping";

export interface AdminSeasonListItem {
  id: string;
  name: string;
  slug: string;
  seasonNumber: number;
  edition: string | null;
  status: SeasonStatus;
  isPaused: boolean;
  startsAt: Date | null;
  endsAt: Date | null;
  updatedAt: Date;
  publishedAt: Date | null;
  currentStep: number;
  completedSteps: number[];
  lastSavedAt: Date | null;
  enabledGames: number;
  totalGames: number;
  isPublic: boolean;
}

export async function listAdminSeasons(): Promise<AdminSeasonListItem[]> {
  try {
    const db = await getDb();
    const rows = await db
      .select({
        season: seasons,
        progress: seasonSetupProgress,
        settings: seasonSettings.settings,
      })
      .from(seasons)
      .leftJoin(seasonSetupProgress, eq(seasonSetupProgress.seasonId, seasons.id))
      .leftJoin(seasonSettings, eq(seasonSettings.seasonId, seasons.id))
      .orderBy(desc(seasons.seasonNumber), desc(seasons.createdAt));

    const gameRows = await db
      .select({ seasonId: seasonGames.seasonId, enabled: seasonGames.enabled })
      .from(seasonGames);

    const gameStats = new Map<string, { total: number; enabled: number }>();
    for (const row of gameRows) {
      const entry = gameStats.get(row.seasonId) ?? { total: 0, enabled: 0 };
      entry.total += 1;
      if (row.enabled) entry.enabled += 1;
      gameStats.set(row.seasonId, entry);
    }

    return rows.map(({ season, progress, settings }) => {
      const config = normalizeConfig(settings);
      const stats = gameStats.get(season.id) ?? { total: 0, enabled: 0 };
      return {
        id: season.id,
        name: season.name,
        slug: season.slug,
        seasonNumber: season.seasonNumber,
        edition: season.edition,
        status: season.status,
        isPaused: season.isPaused,
        startsAt: season.startsAt,
        endsAt: season.endsAt,
        updatedAt: season.updatedAt,
        publishedAt: season.publishedAt,
        currentStep: progress?.currentStep ?? 1,
        completedSteps: progress?.completedSteps ?? [],
        lastSavedAt: progress?.lastSavedAt ?? null,
        enabledGames: stats.enabled,
        totalGames: stats.total,
        isPublic: config.branding.isPublic,
      };
    });
  } catch (error) {
    console.error("[admin-queries] failed to list seasons", error);
    return [];
  }
}

export interface AuditLogItem {
  id: string;
  action: string;
  summary: string;
  entityType: string | null;
  entityId: string | null;
  seasonId: string | null;
  metadata: Record<string, unknown> | null;
  createdAt: Date;
  adminName: string | null;
  adminEmail: string | null;
}

export async function listAuditLogs(limit = 100): Promise<AuditLogItem[]> {
  try {
    const db = await getDb();
    const rows = await db
      .select({
        log: adminAuditLogs,
        adminName: admins.name,
        adminEmail: admins.email,
      })
      .from(adminAuditLogs)
      .leftJoin(admins, eq(adminAuditLogs.adminId, admins.id))
      .orderBy(desc(adminAuditLogs.createdAt))
      .limit(limit);

    return rows.map(({ log, adminName, adminEmail }) => ({
      id: log.id,
      action: log.action,
      summary: log.summary,
      entityType: log.entityType,
      entityId: log.entityId,
      seasonId: log.seasonId,
      metadata: log.metadata ?? null,
      createdAt: log.createdAt,
      adminName,
      adminEmail,
    }));
  } catch (error) {
    console.error("[admin-queries] failed to list audit logs", error);
    return [];
  }
}
