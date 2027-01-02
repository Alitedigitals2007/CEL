import "server-only";
import { sql } from "drizzle-orm";
import { getDb } from "@/db";
import { rateLimitAttempts } from "@/db/schema/system";

export interface RateLimitStatus {
  limited: boolean;
  retryAfterMs: number;
}

interface RateLimitRow {
  count: number;
  reset_at: string | Date;
}

function rowsOf(result: unknown): RateLimitRow[] {
  if (!result) return [];
  if (Array.isArray(result)) return result as RateLimitRow[];
  const maybe = result as { rows?: RateLimitRow[] };
  return maybe.rows ?? [];
}

/** Read the current lock state for a key without mutating it. */
export async function checkRateLimit(key: string, max: number): Promise<RateLimitStatus> {
  try {
    const db = await getDb();
    const result = await db.execute(
      sql`SELECT count, reset_at FROM ${rateLimitAttempts} WHERE ${rateLimitAttempts.key} = ${key} LIMIT 1`,
    );
    const row = rowsOf(result)[0];
    if (!row) return { limited: false, retryAfterMs: 0 };
    const resetAt = new Date(row.reset_at).getTime();
    if (resetAt <= Date.now()) return { limited: false, retryAfterMs: 0 };
    if (Number(row.count) >= max) {
      return { limited: true, retryAfterMs: resetAt - Date.now() };
    }
    return { limited: false, retryAfterMs: 0 };
  } catch (error) {
    console.error("[rate-limit] check failed", error);
    return { limited: false, retryAfterMs: 0 };
  }
}

/**
 * Atomically record a failed attempt. Once the failure count reaches `max`,
 * the key is locked for `lockMs` (defaults to the window length).
 */
export async function recordRateLimitFailure(
  key: string,
  options: { max: number; windowMs: number; lockMs?: number },
): Promise<RateLimitStatus> {
  const lockMs = options.lockMs ?? options.windowMs;
  const now = Date.now();
  const windowEnd = new Date(now + options.windowMs);
  const lockEnd = new Date(now + lockMs);
  try {
    const db = await getDb();
    const result = await db.execute(sql`
      INSERT INTO ${rateLimitAttempts} (key, count, reset_at)
      VALUES (${key}, 1, ${windowEnd})
      ON CONFLICT (key) DO UPDATE SET
        count = CASE
          WHEN ${rateLimitAttempts}.reset_at <= NOW() THEN 1
          ELSE ${rateLimitAttempts}.count + 1
        END,
        reset_at = CASE
          WHEN ${rateLimitAttempts}.reset_at <= NOW() THEN ${windowEnd}
          WHEN ${rateLimitAttempts}.count + 1 >= ${options.max} THEN ${lockEnd}
          ELSE ${rateLimitAttempts}.reset_at
        END
      RETURNING count, reset_at
    `);
    const row = rowsOf(result)[0];
    if (!row) return { limited: false, retryAfterMs: 0 };
    const resetAt = new Date(row.reset_at).getTime();
    const count = Number(row.count);
    if (count >= options.max && resetAt > now) {
      return { limited: true, retryAfterMs: resetAt - now };
    }
    return { limited: false, retryAfterMs: 0 };
  } catch (error) {
    console.error("[rate-limit] record failed", error);
    return { limited: false, retryAfterMs: 0 };
  }
}

/** Clear a key after a successful attempt. */
export async function resetRateLimit(key: string): Promise<void> {
  try {
    const db = await getDb();
    await db.execute(sql`DELETE FROM ${rateLimitAttempts} WHERE ${rateLimitAttempts.key} = ${key}`);
  } catch (error) {
    console.error("[rate-limit] reset failed", error);
  }
}

/** Delete expired rate limit rows (called from maintenance jobs). */
export async function cleanupExpiredRateLimits(): Promise<number> {
  try {
    const db = await getDb();
    const result = await db.execute(
      sql`DELETE FROM ${rateLimitAttempts} WHERE ${rateLimitAttempts.resetAt} <= NOW() RETURNING ${rateLimitAttempts.key}`,
    );
    return rowsOf(result).length;
  } catch (error) {
    console.error("[rate-limit] cleanup failed", error);
    return 0;
  }
}
