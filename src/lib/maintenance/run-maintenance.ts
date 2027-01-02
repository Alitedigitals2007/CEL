import { getDb } from "@/db";
import { autoApproveDueSubmissions, recordAdministrativeDraws } from "@/lib/competition/results";
import { releaseDueFixtures } from "@/lib/competition/fixtures";
import { releaseExpiredReservations } from "@/lib/registration/registration-service";
import { cleanupExpiredRateLimits } from "@/lib/security/rate-limit";

export interface MaintenanceSummary {
  autoApproved: number;
  administrativeDraws: number;
  reservationsReleased: number;
  expiredRegistrations: number;
  fixturesReleased: number;
  rateLimitsCleared: number;
  errors: string[];
}

export async function runMaintenance(now: Date = new Date()): Promise<MaintenanceSummary> {
  const summary: MaintenanceSummary = {
    autoApproved: 0,
    administrativeDraws: 0,
    reservationsReleased: 0,
    expiredRegistrations: 0,
    fixturesReleased: 0,
    rateLimitsCleared: 0,
    errors: [],
  };

  try {
    const approved = await autoApproveDueSubmissions();
    if (approved.ok) summary.autoApproved = approved.data.approved;
    else summary.errors.push(`autoApprove: ${approved.error}`);
  } catch (error) {
    summary.errors.push(`autoApprove: ${error instanceof Error ? error.message : String(error)}`);
  }

  try {
    const draws = await recordAdministrativeDraws();
    if (draws.ok) summary.administrativeDraws = draws.data.recorded;
    else summary.errors.push(`administrativeDraws: ${draws.error}`);
  } catch (error) {
    summary.errors.push(`administrativeDraws: ${error instanceof Error ? error.message : String(error)}`);
  }

  try {
    const db = await getDb();
    const released = await releaseExpiredReservations(db, { now });
    summary.reservationsReleased = released.released;
    summary.expiredRegistrations = released.expiredRegistrations;
  } catch (error) {
    summary.errors.push(`reservations: ${error instanceof Error ? error.message : String(error)}`);
  }

  try {
    const fixturesResult = await releaseDueFixtures(now);
    if (fixturesResult.ok) summary.fixturesReleased = fixturesResult.data.released;
    else summary.errors.push(`fixtures: ${fixturesResult.error}`);
  } catch (error) {
    summary.errors.push(`fixtures: ${error instanceof Error ? error.message : String(error)}`);
  }

  try {
    summary.rateLimitsCleared = await cleanupExpiredRateLimits();
  } catch (error) {
    summary.errors.push(`rateLimits: ${error instanceof Error ? error.message : String(error)}`);
  }

  return summary;
}
