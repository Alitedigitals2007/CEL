import { config } from "dotenv";

config({ path: ".env.local", quiet: true });
config({ quiet: true });

async function main() {
  const { getDb, isDatabaseConfigured } = await import("./index");
  const db = await getDb();
  // For pg, run the migrations explicitly here. For the local PGlite database,
  // getDb() already applied them on startup.
  if (isDatabaseConfigured()) {
    const { runMigrations } = await import("./migrator");
    await runMigrations(db, "pg");
    console.log("✓ Migrations applied to the database configured via DATABASE_URL.");
  } else {
    console.log("✓ Migrations applied to the local PGlite database (.data/pglite).");
  }
}

main()
  .then(() => process.exit(0))
  .catch((error) => {
    console.error("Migration failed:", error);
    process.exit(1);
  });
