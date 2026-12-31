import path from "node:path";
import type { Database } from "./index";

/**
 * Apply Drizzle SQL migrations from ./drizzle.
 * Used by `npm run db:migrate` (Neon / pg) and automatically for the local
 * PGlite development database.
 */
export async function runMigrations(
  db: Database,
  driver: "pg" | "pglite",
): Promise<void> {
  const migrationsFolder = path.join(process.cwd(), "drizzle");

  if (driver === "pg") {
    const { migrate } = await import("drizzle-orm/node-postgres/migrator");
    type PgMigratorArg = Parameters<typeof migrate>[0];
    await migrate(db as unknown as PgMigratorArg, { migrationsFolder });
    return;
  }

  const { migrate } = await import("drizzle-orm/pglite/migrator");
  type PgliteMigratorArg = Parameters<typeof migrate>[0];
  await migrate(db as unknown as PgliteMigratorArg, { migrationsFolder });
}
