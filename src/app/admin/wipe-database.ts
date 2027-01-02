"use server";

import { getSessionAdmin } from "@/lib/auth/session";
import { getDb } from "@/db";
import type { ActionResult } from "@/lib/seasons/errors";

async function requireActor() {
  const admin = await getSessionAdmin();
  if (!admin) {
    return { ok: false as const, error: "Your session has expired. Please sign in again." };
  }
  return { ok: true as const, admin };
}

export async function wipeDatabaseAction(): Promise<ActionResult<{ deleted: number }>> {
  const auth = await requireActor();
  if (!auth.ok) return { ok: false, error: auth.error };
  if (!auth.admin.isSuperAdmin) {
    return { ok: false, error: "Only a super administrator can wipe the database." };
  }

  const db = await getDb();
  const tables = [
    "background_job_runs",
    "bracket_matches",
    "bracket_stages",
    "championship_scores",
    "complaint_evidence",
    "complaints",
    "file_upload_records",
    "fixture_releases",
    "fixture_schedule_versions",
    "fixtures",
    "group_members",
    "groups",
    "individual_champions",
    "knockout_draws",
    "official_results",
    "overall_leaderboards",
    "participant_game_entries",
    "payment_reconciliations",
    "payment_transactions",
    "payment_webhook_events",
    "rate_limit_attempts",
    "registrations",
    "result_evidence",
    "result_submissions",
    "season_admin_assignments",
    "season_announcements",
    "season_games",
    "season_rules",
    "season_settings",
    "season_setup_progress",
    "seasons",
    "participants",
    "slot_reservations",
    "system_events",
    "walkover_decisions",
    "withdrawals",
  ];

  let deleted = 0;
  for (const table of tables) {
    const rows = await db.execute(`DELETE FROM ${table};`);
    deleted += rows.rowCount ?? 0;
  }
  return { ok: true, data: { deleted } };
}
