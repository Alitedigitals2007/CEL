import fs from "node:fs";
import path from "node:path";
import { drizzle as drizzlePg, type NodePgDatabase } from "drizzle-orm/node-postgres";
import * as schema from "./schema";
import { runMigrations } from "./migrator";

export type Database = NodePgDatabase<typeof schema>;

export function isDatabaseConfigured(): boolean {
  return Boolean(process.env.DATABASE_URL?.trim());
}

/**
 * In development (or when CEL_LOCAL_DB=1) the app falls back to an embedded
 * PGlite database stored in ./.data/pglite so the platform runs without any
 * external credentials. Production always requires Neon via DATABASE_URL.
 */
export function isLocalDatabaseAllowed(): boolean {
  return process.env.CEL_LOCAL_DB === "1" || process.env.NODE_ENV !== "production";
}

type GlobalWithDb = typeof globalThis & { __celDb?: Promise<Database> };
const globalForDb = globalThis as GlobalWithDb;

export async function getDb(): Promise<Database> {
  if (!globalForDb.__celDb) {
    globalForDb.__celDb = createDb().catch((error) => {
      globalForDb.__celDb = undefined;
      throw error;
    });
  }
  return globalForDb.__celDb;
}

async function createDb(): Promise<Database> {
  // Neon/Postgres URLs are sometimes pasted with line breaks or indentation
  // from dashboards; strip all whitespace before parsing.
  const connectionString = process.env.DATABASE_URL?.replace(/\s+/g, "");

  if (connectionString) {
    const { Pool } = await import("pg");
    const isLocal = /(?:^|[/@])(?:localhost|127\.0\.0\.1)(?:[:/]|$)/i.test(connectionString);
    const disablesSsl = /[?&]sslmode=disable(?:&|$)/i.test(connectionString);
    const pool = new Pool({
      connectionString,
      max: Number(process.env.DATABASE_POOL_MAX ?? 10),
      idleTimeoutMillis: 30_000,
      connectionTimeoutMillis: 10_000,
      ssl: isLocal || disablesSsl ? undefined : { rejectUnauthorized: false },
    });
    const db = drizzlePg(pool, { schema }) as Database;
    try {
      // Keep hosted databases in sync even when the deploy pipeline has not
      // run migrations yet. Safe to run repeatedly — Drizzle tracks applied
      // migrations in its journal table.
      await runMigrations(db, "pg");
    } catch (error) {
      console.error("[db] automatic migration check failed", error);
    }
    return db;
  }

  if (process.env.VERCEL) {
    throw new Error(
      "DATABASE_URL is required when running on Vercel. Add your Neon PostgreSQL connection string to the project's environment variables.",
    );
  }

  if (!isLocalDatabaseAllowed()) {
    throw new Error(
      "DATABASE_URL is not configured. Add your Neon PostgreSQL connection string to .env.local and restart the server.",
    );
  }

  const { PGlite } = await import("@electric-sql/pglite");
  const { drizzle: drizzlePglite } = await import("drizzle-orm/pglite");

  const dataDir = path.join(process.cwd(), ".data", "pglite");
  fs.mkdirSync(dataDir, { recursive: true });

  const client = new PGlite(dataDir);
  const localDb = drizzlePglite(client, { schema }) as unknown as Database;
  await runMigrations(localDb, "pglite");
  return localDb;
}
