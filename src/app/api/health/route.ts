import { NextResponse } from "next/server";
import { sql } from "drizzle-orm";
import { getDb } from "@/db";
import { adminSessions, admins } from "@/db/schema";

export const dynamic = "force-dynamic";

function isSet(key: string): boolean {
  return Boolean(process.env[key]?.trim());
}

function describeDatabaseError(error: unknown): string {
  const parts: string[] = [];
  let current: unknown = error;
  let depth = 0;

  while (current && depth < 5) {
    const err = current as {
      code?: string;
      errno?: string | number;
      syscall?: string;
      hostname?: string;
      message?: string;
      cause?: unknown;
    };
    const meta = [err.code ?? err.errno, err.syscall, err.hostname ? `host=${err.hostname}` : null]
      .filter(Boolean)
      .join(" ");
    const message = (err.message ?? "")
      .replace(/postgres(?:ql)?:\/\/[^\s]+/gi, "[redacted-url]")
      .slice(0, 300);
    const line = [meta, message].filter(Boolean).join(": ");
    if (line && !parts.includes(line)) parts.push(line);
    current = err.cause;
    depth++;
  }

  return parts.join(" <- ") || "Unknown database error";
}

export async function GET(request: Request) {
  const debug = new URL(request.url).searchParams.get("debug") === "1";
  const databaseConfigured = isSet("DATABASE_URL");
  let databaseError: string | null = null;

  const checks = {
    database: {
      configured: databaseConfigured,
      reachable: false,
      migrated: false,
      hasAdmin: false,
    },
    seedAdmin: {
      emailConfigured: isSet("SEED_ADMIN_EMAIL"),
      passwordConfigured: (process.env.SEED_ADMIN_PASSWORD?.length ?? 0) >= 8,
    },
    env: {
      NEXT_PUBLIC_APP_URL: isSet("NEXT_PUBLIC_APP_URL"),
      PLAYER_SESSION_SECRET: isSet("PLAYER_SESSION_SECRET"),
      CRON_SECRET: isSet("CRON_SECRET"),
      PAYSTACK_SECRET_KEY: isSet("PAYSTACK_SECRET_KEY"),
      NEXT_PUBLIC_PAYSTACK_PUBLIC_KEY: isSet("NEXT_PUBLIC_PAYSTACK_PUBLIC_KEY"),
      PAYSTACK_WEBHOOK_SECRET: isSet("PAYSTACK_WEBHOOK_SECRET"),
      EVIDENCE_STORAGE_BUCKET: isSet("EVIDENCE_STORAGE_BUCKET"),
      EVIDENCE_STORAGE_REGION: isSet("EVIDENCE_STORAGE_REGION"),
      EVIDENCE_STORAGE_ENDPOINT: isSet("EVIDENCE_STORAGE_ENDPOINT"),
      EVIDENCE_STORAGE_ACCESS_KEY_ID: isSet("EVIDENCE_STORAGE_ACCESS_KEY_ID"),
      EVIDENCE_STORAGE_SECRET_ACCESS_KEY: isSet("EVIDENCE_STORAGE_SECRET_ACCESS_KEY"),
    },
    runtime: {
      vercel: Boolean(process.env.VERCEL),
      nodeEnv: process.env.NODE_ENV ?? "unknown",
    },
  };

  if (databaseConfigured) {
    try {
      const db = await getDb();
      await db.execute(sql`select 1`);
      checks.database.reachable = true;

      const adminRows = await db.select({ id: admins.id }).from(admins).limit(1);
      await db.select({ id: adminSessions.id }).from(adminSessions).limit(1);
      checks.database.migrated = true;
      checks.database.hasAdmin = adminRows.length > 0;
    } catch (error) {
      console.error("[health] database check failed", error);
      databaseError = describeDatabaseError(error);
    }
  }

  const coreReady =
    checks.database.configured &&
    checks.database.reachable &&
    checks.database.migrated &&
    checks.database.hasAdmin;

  return NextResponse.json(
    {
      ok: coreReady,
      checks,
      ...(debug ? { databaseError } : {}),
    },
    { status: 200, headers: { "Cache-Control": "no-store" } },
  );
}
