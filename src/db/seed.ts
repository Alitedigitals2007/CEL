import { config } from "dotenv";

config({ path: ".env.local", quiet: true });
config({ quiet: true });

import { eq } from "drizzle-orm";
import { getDb } from "./index";
import {
  adminAuditLogs,
  adminRolePermissions,
  adminRoles,
  adminUserRoles,
  admins,
  permissions,
  seasonGames,
  seasons,
  seasonSettings,
  seasonSetupProgress,
} from "./schema";
import { createDefaultSeasonConfig, createDefaultSeasonGames } from "./schema/season-config";
import { PERMISSION_KEYS, PERMISSIONS, SYSTEM_ROLES } from "@/lib/auth/permissions";
import { hashPassword } from "@/lib/auth/password";
import {
  addDaysToDateString,
  endOfZonedDay,
  startOfZonedDay,
  utcToDateString,
  zonedDateTimeToUtc,
} from "@/lib/datetime";

async function main() {
  const db = await getDb();

  /* ----------------------------- Permissions ----------------------------- */
  for (const [index, permission] of PERMISSIONS.entries()) {
    await db
      .insert(permissions)
      .values({
        key: permission.key,
        name: permission.name,
        description: permission.description,
        groupName: permission.group,
        sortOrder: index,
      })
      .onConflictDoUpdate({
        target: permissions.key,
        set: {
          name: permission.name,
          description: permission.description,
          groupName: permission.group,
          sortOrder: index,
        },
      });
  }
  const allPermissions = await db.select().from(permissions);
  console.log(`✓ Permissions synced (${allPermissions.length})`);

  /* -------------------------------- Roles -------------------------------- */
  const roleIdByKey = new Map<string, string>();
  for (const role of SYSTEM_ROLES) {
    const [roleRow] = await db
      .insert(adminRoles)
      .values({
        key: role.key,
        name: role.name,
        description: role.description,
        isSystem: true,
      })
      .onConflictDoUpdate({
        target: adminRoles.key,
        set: { name: role.name, description: role.description },
      })
      .returning();
    roleIdByKey.set(role.key, roleRow.id);

    const granted =
      role.permissions === "*"
        ? allPermissions
        : allPermissions.filter((p) => role.permissions.includes(p.key));

    await db.delete(adminRolePermissions).where(eq(adminRolePermissions.roleId, roleRow.id));
    if (granted.length > 0) {
      await db.insert(adminRolePermissions).values(
        granted.map((p) => ({ roleId: roleRow.id, permissionId: p.id })),
      );
    }
  }
  console.log(`✓ Roles synced (${SYSTEM_ROLES.length})`);

  /* ---------------------------- Super Admin ------------------------------ */
  const adminEmail = (process.env.SEED_ADMIN_EMAIL ?? "admin@campusel.gg")
    .trim()
    .toLowerCase();
  const adminPassword = process.env.SEED_ADMIN_PASSWORD;
  if (!adminPassword || adminPassword.length < 8) {
    throw new Error(
      "Set SEED_ADMIN_PASSWORD (at least 8 characters) in .env.local before running the seed.",
    );
  }

  let [admin] = await db.select().from(admins).where(eq(admins.email, adminEmail)).limit(1);
  if (!admin) {
    [admin] = await db
      .insert(admins)
      .values({
        name: process.env.SEED_ADMIN_NAME ?? "CEL Super Admin",
        email: adminEmail,
        passwordHash: await hashPassword(adminPassword),
        isSuperAdmin: true,
      })
      .returning();
    console.log(`✓ Super Admin created: ${adminEmail}`);
  } else {
    console.log(`• Super Admin already exists: ${adminEmail} (password unchanged)`);
  }

  const superAdminRoleId = roleIdByKey.get("super_admin");
  if (superAdminRoleId) {
    await db
      .insert(adminUserRoles)
      .values({ adminId: admin.id, roleId: superAdminRoleId })
      .onConflictDoNothing();
  }

  /* --------------------------- Sample Season 1 --------------------------- */
  if (process.env.SEED_SAMPLE_SEASON === "0") {
    console.log("• SEED_SAMPLE_SEASON=0 — skipping sample season.");
  } else {
    const [existing] = await db.select({ id: seasons.id }).from(seasons).limit(1);
    if (existing) {
      console.log("• Seasons already exist — skipping sample season.");
    } else {
      const tz = "Africa/Lagos";
      const now = new Date();
      const today = utcToDateString(now, tz);
      const competitionStartDate = addDaysToDateString(today, 20);
      const competitionEndDate = addDaysToDateString(competitionStartDate, 29);
      const registrationOpensAt = zonedDateTimeToUtc(
        `${addDaysToDateString(today, 3)}T09:00`,
        tz,
      );
      const registrationClosesAt = zonedDateTimeToUtc(
        `${addDaysToDateString(today, 18)}T23:59`,
        tz,
      );
      const startsAt = startOfZonedDay(competitionStartDate, tz);
      const endsAt = endOfZonedDay(competitionEndDate, tz);

      const seasonConfig = createDefaultSeasonConfig();
      seasonConfig.branding.announcementBanner =
        "Season 1 registration opens soon — 30 slots per game. Four games. One crown.";
      seasonConfig.branding.featuredGameKey = "efootball";
      seasonConfig.calendar.dailyFixtureReleaseTime = "20:00";
      seasonConfig.calendar.dailyMatchDeadline = "22:00";
      const games = createDefaultSeasonGames();

      await db.transaction(async (tx) => {
        const [season] = await tx
          .insert(seasons)
          .values({
            name: "CEL Season 1",
            slug: "season-1-2027",
            seasonNumber: 1,
            edition: "2027",
            description:
              "The flagship Campus Esports League season. Four games, four groups per game and one overall crown. Compete in eFootball, Dream League Soccer, Call of Duty Mobile and Free Fire.",
            status: "upcoming",
            accentColor: "#3d7bff",
            registrationOpensAt,
            registrationClosesAt,
            startsAt,
            endsAt,
            publishedAt: now,
            createdBy: admin.id,
            createdAt: now,
            updatedAt: now,
          })
          .returning();

        await tx.insert(seasonSettings).values({
          seasonId: season.id,
          settings: seasonConfig,
          updatedAt: now,
        });

        await tx.insert(seasonGames).values(
          games.map((game) => ({
            seasonId: season.id,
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
          seasonId: season.id,
          currentStep: 11,
          completedSteps: [1, 2, 3, 4, 5, 6, 7, 8, 9, 10],
          lastSavedAt: now,
          updatedAt: now,
        });

        await tx.insert(adminAuditLogs).values([
          {
            adminId: admin.id,
            seasonId: season.id,
            action: "season.created",
            entityType: "season",
            entityId: season.id,
            summary: 'Created season "CEL Season 1" (Season 1, 2027)',
            metadata: { seeded: true },
          },
          {
            adminId: admin.id,
            seasonId: season.id,
            action: "season.published",
            entityType: "season",
            entityId: season.id,
            summary: 'Published "CEL Season 1" with status upcoming',
            metadata: { seeded: true, newStatus: "upcoming" },
          },
        ]);
      });

      console.log("✓ Sample season created: CEL Season 1 · 2027 (slug: season-1-2027)");
      console.log(`  Competition window: ${competitionStartDate} → ${competitionEndDate}`);
    }
  }

  console.log("\nSeed complete.");
  console.log(`  Admin login: ${adminEmail}`);
  console.log(`  Permissions defined: ${PERMISSION_KEYS.length}`);
}

main()
  .then(() => process.exit(0))
  .catch((error) => {
    console.error("Seed failed:", error);
    process.exit(1);
  });
