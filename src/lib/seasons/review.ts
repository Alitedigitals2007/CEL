import {
  type GameKnockoutConfig,
  type GameQualificationConfig,
  type SeasonConfig,
} from "@/db/schema/season-config";
import { diffCalendarDays, isDateString, isTimeString, isValidTimeZone } from "@/lib/datetime";
import {
  computeScheduleStats,
  validateFixtureFeasibility,
  validateKnockoutConfiguration,
  type GameScheduleStats,
  type ValidationIssue,
} from "./feasibility";

export interface ReviewGame {
  gameKey: string;
  name: string;
  enabled: boolean;
  capacity: number;
  minParticipants: number;
  feeKobo: number;
  matchFormat: string;
  scoringFormat: string;
  groupCount: number;
  groupDurationDays: number;
  qualification: GameQualificationConfig;
  knockout: GameKnockoutConfig;
}

export interface ReviewSeason {
  name: string;
  slug: string;
  edition: string | null;
  description: string | null;
  logoUrl: string | null;
  bannerUrl: string | null;
  heroImageUrl: string | null;
  accentColor: string;
  registrationOpensAt: Date | null;
  registrationClosesAt: Date | null;
  startsAt: Date | null;
  endsAt: Date | null;
  // calendar wall-clock dates (from config/season, kept in sync by setup service)
  slugValid?: boolean;
}

export interface ReviewInput {
  season: ReviewSeason;
  config: SeasonConfig;
  games: ReviewGame[];
  /** Wall-clock competition dates (YYYY-MM-DD) in the season timezone. */
  competitionStartDate?: string | null;
  competitionEndDate?: string | null;
}

export interface ReviewResult {
  errors: ValidationIssue[];
  warnings: ValidationIssue[];
  stats: GameScheduleStats[];
  readyToPublish: boolean;
}

const HEX_COLOR_RE = /^#[0-9a-fA-F]{6}$/;
const SCORE_RE = /^\d{1,3}-\d{1,3}$/;
const SLUG_RE = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

/**
 * Full server-side validation run before a season can be marked Ready or
 * published. This is the single source of truth for the Review step.
 */
export function reviewSeason(input: ReviewInput): ReviewResult {
  const { season, config, games } = input;
  const errors: ValidationIssue[] = [];
  const warnings: ValidationIssue[] = [];

  /* ------------------------------ Identity ------------------------------ */
  if (season.name.trim().length < 3) {
    errors.push({ path: "identity.name", message: "Season name is required." });
  }
  if (!season.edition || season.edition.trim().length < 2) {
    errors.push({ path: "identity.edition", message: "Season edition is required." });
  }
  if (!SLUG_RE.test(season.slug)) {
    errors.push({
      path: "identity.slug",
      message: "Public slug must use lowercase letters, numbers and hyphens.",
    });
  }
  if (!season.description || season.description.trim().length < 20) {
    warnings.push({
      path: "identity.description",
      message: "Add a public season description (at least 20 characters) so players know what is at stake.",
    });
  }
  if (!config.operations.organiser || config.operations.organiser.trim().length < 2) {
    errors.push({ path: "identity.organiser", message: "Organising team information is required." });
  }

  /* ------------------------------- Games -------------------------------- */
  const enabledGames = games.filter((g) => g.enabled);
  if (enabledGames.length === 0) {
    errors.push({ path: "games", message: "Enable at least one game for this season." });
  }
  games.forEach((game, index) => {
    if (!game.name || game.name.trim().length < 2) {
      errors.push({ path: `games.${index}.name`, message: `Game ${index + 1}: name is required.` });
    }
    if (!game.matchFormat || game.matchFormat.trim().length < 2) {
      errors.push({ path: `games.${index}.matchFormat`, message: `${game.name || "Game"}: match format is required.` });
    }
    if (!game.scoringFormat || game.scoringFormat.trim().length < 2) {
      errors.push({ path: `games.${index}.scoringFormat`, message: `${game.name || "Game"}: scoring format is required.` });
    }
    if (game.enabled && game.feeKobo === 0) {
      warnings.push({
        path: `games.${index}.feeKobo`,
        message: `${game.name}: registration fee is ₦0 — entry is free for this game.`,
      });
    }
    if (game.enabled && game.minParticipants > game.capacity) {
      errors.push({
        path: `games.${index}.minParticipants`,
        message: `${game.name}: minimum participants (${game.minParticipants}) exceeds capacity (${game.capacity}).`,
      });
    }
  });

  /* ---------------------------- Registration ---------------------------- */
  const reg = config.registration;
  if (!reg.eligibility || reg.eligibility.trim().length < 10) {
    errors.push({ path: "registration.eligibility", message: "Participant eligibility must be described." });
  }
  if (!reg.terms || reg.terms.trim().length < 20) {
    errors.push({ path: "registration.terms", message: "Registration terms must be provided." });
  }
  if (reg.paymentProvider !== "paystack" || reg.currency !== "NGN") {
    errors.push({ path: "registration.paymentProvider", message: "Only Paystack payments in NGN are currently supported." });
  }
  if (reg.slotReservationMinutes < 5) {
    errors.push({ path: "registration.slotReservationMinutes", message: "Slot reservations must last at least 5 minutes." });
  }
  if (season.registrationOpensAt && season.registrationClosesAt) {
    if (season.registrationClosesAt <= season.registrationOpensAt) {
      errors.push({ path: "registration.registrationClosesAt", message: "Registration must close after it opens." });
    }
  } else {
    errors.push({ path: "registration.registrationOpensAt", message: "Registration opening and closing dates are required." });
  }

  /* ------------------------------ Calendar ------------------------------ */
  const cal = config.calendar;
  const startDate = input.competitionStartDate;
  const endDate = input.competitionEndDate;
  if (!startDate || !isDateString(startDate)) {
    errors.push({ path: "calendar.competitionStartDate", message: "Competition start date is required." });
  }
  if (!endDate || !isDateString(endDate)) {
    errors.push({ path: "calendar.competitionEndDate", message: "Competition end date is required." });
  }
  if (startDate && endDate && isDateString(startDate) && isDateString(endDate)) {
    const totalDays = diffCalendarDays(startDate, endDate) + 1;
    if (totalDays < 1) {
      errors.push({ path: "calendar.competitionEndDate", message: "Competition must end on or after it starts." });
    } else {
      const required = cal.groupStageDays + cal.knockoutStageDays;
      if (required > totalDays) {
        errors.push({
          path: "calendar.competitionEndDate",
          message: `Competition window is ${totalDays} day(s) but group stage (${cal.groupStageDays}) + knockout stage (${cal.knockoutStageDays}) requires ${required} days.`,
        });
      }
    }
  }
  if (!isValidTimeZone(cal.timezone)) {
    errors.push({ path: "calendar.timezone", message: "Timezone is not a valid IANA timezone." });
  }
  if (!isTimeString(cal.dailyFixtureReleaseTime)) {
    errors.push({ path: "calendar.dailyFixtureReleaseTime", message: "Daily fixture release time must use HH:mm." });
  }
  if (!isTimeString(cal.dailyMatchDeadline)) {
    errors.push({ path: "calendar.dailyMatchDeadline", message: "Daily match deadline must use HH:mm." });
  }
  if (season.registrationClosesAt && season.startsAt && season.startsAt < season.registrationClosesAt) {
    warnings.push({
      path: "calendar.competitionStartDate",
      message: "Competition starts before registration closes. Confirm this overlap is intentional.",
    });
  }
  if (season.endsAt && season.endsAt.getTime() < Date.now()) {
    errors.push({ path: "calendar.competitionEndDate", message: "Competition end date is in the past." });
  }

  /* --------------------------- Groups & Fixtures ------------------------- */
  const feasibility = validateFixtureFeasibility({
    games: games.map((g) => ({
      gameKey: g.gameKey,
      name: g.name,
      enabled: g.enabled,
      capacity: g.capacity,
      minParticipants: g.minParticipants,
      groupCount: g.groupCount,
      groupDurationDays: g.groupDurationDays,
      qualification: g.qualification,
      knockout: g.knockout,
    })),
    groupStageDays: cal.groupStageDays,
    fixtureDistributionDays: config.groups.fixtureDistributionDays,
    maxMatchesPerParticipantPerDay: config.groups.maxMatchesPerParticipantPerDay,
  });
  for (const issue of feasibility) {
    const mapped = issue.path.startsWith("games.") ? `games.${issue.path.slice(6)}` : issue.path;
    errors.push({ path: issue.path.startsWith("groups") ? `groups.${issue.path.slice(7)}` : mapped, message: issue.message });
  }
  if (config.groups.roundRobinFormat !== "single") {
    errors.push({ path: "groups.roundRobinFormat", message: "Only single round-robin group stages are supported." });
  }
  if (!config.groups.balanceRules || config.groups.balanceRules.trim().length < 10) {
    errors.push({ path: "groups.balanceRules", message: "Describe the group balance rules." });
  }

  /* ------------------------------ Knockout ------------------------------- */
  const koIssues = validateKnockoutConfiguration(
    games.map((g) => ({
      gameKey: g.gameKey,
      name: g.name,
      enabled: g.enabled,
      capacity: g.capacity,
      minParticipants: g.minParticipants,
      groupCount: g.groupCount,
      groupDurationDays: g.groupDurationDays,
      qualification: g.qualification,
      knockout: g.knockout,
    })),
    {
      qualificationRule: config.knockout.qualificationRule,
      roundOf16: config.knockout.roundOf16,
      quarterFinals: config.knockout.quarterFinals,
      semiFinals: config.knockout.semiFinals,
      thirdPlace: config.knockout.thirdPlace,
      final: config.knockout.final,
    },
  );
  errors.push(...koIssues);
  if (!config.knockout.thirdPlace) {
    warnings.push({ path: "knockout.thirdPlace", message: "Third-place match is disabled; only finalists will be ranked 1st and 2nd." });
  }

  /* ------------------------------- Results ------------------------------- */
  const res = config.results;
  if (!res.evidenceRequired) {
    warnings.push({ path: "results.evidenceRequired", message: "Evidence is optional. Disputed scores will be harder to resolve fairly." });
  }
  if (!isTimeString(res.autoApprovalTime)) {
    errors.push({ path: "results.autoApprovalTime", message: "Auto-approval time must use HH:mm." });
  }
  if (!SCORE_RE.test(res.walkoverScore)) {
    errors.push({ path: "results.walkoverScore", message: "Walkover score must look like 3-0." });
  }
  if (!SCORE_RE.test(res.administrativeDrawScore)) {
    errors.push({ path: "results.administrativeDrawScore", message: "Administrative draw score must look like 0-0." });
  }
  if (!res.opponentConfirmationRequired) {
    warnings.push({ path: "results.opponentConfirmationRequired", message: "Opponent confirmation is disabled; submitted results would be approved without review." });
  }
  if (res.walkoverTrigger === "admin_only") {
    warnings.push({
      path: "results.walkoverTrigger",
      message: "Automatic walkovers are disabled. No-shows will wait in the admin queue until a manager records a decision.",
    });
  }
  if (!res.complaintsEnabled) {
    warnings.push({ path: "results.complaintsEnabled", message: "Complaints are disabled; players will have no in-platform dispute route." });
  }

  /* ---------------------------- Championship ----------------------------- */
  const champ = config.championship;
  const enabledCount = Math.max(1, enabledGames.length);
  if (champ.minGamesForOverall > enabledCount) {
    errors.push({
      path: "championship.minGamesForOverall",
      message: `Overall champion eligibility requires ${champ.minGamesForOverall} games, but only ${enabledGames.length} game(s) are enabled.`,
    });
  }
  if (champ.pointsScale.length === 0) {
    errors.push({ path: "championship.pointsScale", message: "The championship points scale cannot be empty." });
  }
  for (let i = 1; i < champ.pointsScale.length; i += 1) {
    if (champ.pointsScale[i].points > champ.pointsScale[i - 1].points) {
      warnings.push({
        path: "championship.pointsScale",
        message: "Points are not in descending order — lower placements normally earn fewer points.",
      });
      break;
    }
  }
  if (!champ.tieBreakers || champ.tieBreakers.length === 0) {
    errors.push({ path: "championship.tieBreakers", message: "At least one tie-breaker is required." });
  }
  if (!champ.withdrawalTreatment || champ.withdrawalTreatment.trim().length < 10) {
    errors.push({ path: "championship.withdrawalTreatment", message: "Describe how withdrawals affect championship points." });
  }

  /* ------------------------------ Branding ------------------------------- */
  if (!HEX_COLOR_RE.test(season.accentColor)) {
    errors.push({ path: "branding.accentColor", message: "Accent colour must be a 6-digit hex value (e.g. #3D7BFF)." });
  }
  if (!config.branding.isPublic) {
    warnings.push({ path: "branding.isPublic", message: "Season visibility is off. The season will stay hidden from public pages after publishing." });
  }

  /* ----------------------------- Operations ------------------------------ */
  const ops = config.operations;
  if (ops.supportEmail && !EMAIL_RE.test(ops.supportEmail)) {
    errors.push({ path: "operations.supportEmail", message: "Support email is not valid." });
  }
  if (ops.whatsappGroupUrl) {
    const ok = ops.whatsappGroupUrl.startsWith("/") || /^https?:\/\//i.test(ops.whatsappGroupUrl);
    if (!ok) {
      errors.push({ path: "operations.whatsappGroupUrl", message: "WhatsApp group link must be a valid URL." });
    }
  }
  if (!config.branding.isPublic && season.logoUrl) {
    // no-op — logo optional
  }

  warnings.push({
    path: "legal",
    message: "Confirm the Privacy Policy and Terms & Conditions pages are up to date before publishing.",
  });

  const stats = computeScheduleStats({
    games: games.map((g) => ({
      gameKey: g.gameKey,
      name: g.name,
      enabled: g.enabled,
      capacity: g.capacity,
      minParticipants: g.minParticipants,
      groupCount: g.groupCount,
      groupDurationDays: g.groupDurationDays,
      qualification: g.qualification,
      knockout: g.knockout,
    })),
    groupStageDays: cal.groupStageDays,
    fixtureDistributionDays: config.groups.fixtureDistributionDays,
    maxMatchesPerParticipantPerDay: config.groups.maxMatchesPerParticipantPerDay,
  });

  return { errors, warnings, stats, readyToPublish: errors.length === 0 };
}
