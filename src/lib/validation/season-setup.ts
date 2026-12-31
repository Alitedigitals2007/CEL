import { z } from "zod";
import {
  DEFAULT_CHAMPIONSHIP_POINTS,
  type ChampionshipPointBand,
  type SeasonConfig,
} from "@/db/schema/season-config";
import { isDateString, isValidTimeZone } from "@/lib/datetime";
import { ASSIGNABLE_ROLE_KEYS } from "@/lib/auth/permissions";
import { diffCalendarDays } from "@/lib/datetime";

const SLUG_RE = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
const HEX_COLOR_RE = /^#[0-9a-fA-F]{6}$/;
const TIME_RE = /^([01]\d|2[0-3]):[0-5]\d$/;
const LOCAL_DATETIME_RE = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/;
const SCORE_RE = /^\d{1,3}-\d{1,3}$/;

const timeString = z.string().trim().regex(TIME_RE, "Use 24-hour time (HH:mm)");
const dateString = z.string().trim().refine(isDateString, "Enter a valid date (YYYY-MM-DD)");
const localDateTime = z
  .string()
  .trim()
  .regex(LOCAL_DATETIME_RE, "Enter a valid date and time")
  .refine((value) => !Number.isNaN(new Date(value).getTime()), "Enter a valid date and time");
const urlOrEmpty = z
  .string()
  .trim()
  .max(600)
  .refine(
    (value) => value === "" || value.startsWith("/") || /^https?:\/\/[^\s]+$/i.test(value),
    "Enter a valid URL starting with http(s):// or /",
  );

export const identityStepSchema = z.object({
  name: z.string().trim().min(3, "Season name must be at least 3 characters").max(80),
  seasonNumber: z.coerce.number().int().min(1, "Season number is required").max(999),
  edition: z.string().trim().min(2, "Edition is required (e.g. 2027)").max(24),
  description: z.string().trim().max(2000),
  slug: z
    .string()
    .trim()
    .min(3, "Slug must be at least 3 characters")
    .max(80)
    .regex(SLUG_RE, "Use lowercase letters, numbers and hyphens only"),
  logoUrl: urlOrEmpty,
  bannerUrl: urlOrEmpty,
  heroImageUrl: urlOrEmpty,
  organiser: z.string().trim().min(2, "Organising team is required").max(160),
});
export type IdentityStepInput = z.infer<typeof identityStepSchema>;

export const gameConfigSchema = z
  .object({
    gameKey: z.string().trim().min(1).max(40),
    name: z.string().trim().min(2, "Game name is required").max(60),
    enabled: z.boolean(),
    capacity: z.coerce.number().int().min(4, "Minimum capacity is 4").max(256, "Maximum capacity is 256"),
    minParticipants: z.coerce.number().int().min(2, "Minimum is 2").max(256),
    feeKobo: z.coerce.number().int().min(0, "Fee cannot be negative").max(100_000_000),
    matchFormat: z.string().trim().min(2, "Describe the match format").max(160),
    scoringFormat: z.string().trim().min(2, "Describe the scoring format").max(240),
    groupCount: z.coerce.number().int().min(1, "At least one group").max(16, "Maximum 16 groups"),
    groupDurationDays: z.coerce.number().int().min(1, "At least 1 day").max(120),
    qualification: z.object({
      mode: z.enum(["auto", "top2", "top4"]),
    }),
    knockout: z.object({
      roundOf16: z.boolean(),
      quarterFinals: z.boolean(),
      semiFinals: z.boolean(),
      final: z.boolean(),
      thirdPlace: z.boolean(),
    }),
    sortOrder: z.coerce.number().int().min(0).max(999),
  })
  .superRefine((game, ctx) => {
    if (game.minParticipants > game.capacity) {
      ctx.addIssue({
        code: "custom",
        path: ["minParticipants"],
        message: "Minimum participants cannot exceed capacity",
      });
    }
  });
export type GameConfigInput = z.infer<typeof gameConfigSchema>;

export const gamesStepSchema = z
  .object({
    games: z.array(gameConfigSchema).min(1, "At least one game is required"),
  })
  .superRefine((value, ctx) => {
    if (!value.games.some((game) => game.enabled)) {
      ctx.addIssue({
        code: "custom",
        path: ["games"],
        message: "Enable at least one game for this season",
      });
    }
    const keys = value.games.map((game) => game.gameKey);
    if (new Set(keys).size !== keys.length) {
      ctx.addIssue({ code: "custom", path: ["games"], message: "Duplicate game keys found" });
    }
  });
export type GamesStepInput = z.infer<typeof gamesStepSchema>;

export const registrationStepSchema = z
  .object({
    registrationOpensAt: localDateTime,
    registrationClosesAt: localDateTime,
    eligibility: z.string().trim().min(10, "Describe who can register").max(2000),
    maxEntriesPerGame: z.coerce.number().int().min(4, "Minimum is 4").max(256),
    paymentProvider: z.literal("paystack"),
    currency: z.literal("NGN"),
    slotReservationMinutes: z.coerce.number().int().min(5, "Minimum 5 minutes").max(240, "Maximum 240 minutes"),
    terms: z.string().trim().min(20, "Registration terms must be at least 20 characters").max(4000),
    requiredFields: z.array(z.string()).default(["fullName", "email", "phone", "whatsapp"]),
    autoOpenRegistrationOnPublish: z.boolean(),
  })
  .superRefine((value, ctx) => {
    if (new Date(value.registrationClosesAt) <= new Date(value.registrationOpensAt)) {
      ctx.addIssue({
        code: "custom",
        path: ["registrationClosesAt"],
        message: "Registration must close after it opens",
      });
    }
  });
export type RegistrationStepInput = z.infer<typeof registrationStepSchema>;

export const calendarStepSchema = z
  .object({
    competitionStartDate: dateString,
    competitionEndDate: dateString,
    groupStageDays: z.coerce.number().int().min(1, "At least 1 day").max(120),
    knockoutStageDays: z.coerce.number().int().min(1, "At least 1 day").max(60),
    dailyFixtureReleaseTime: timeString,
    dailyMatchDeadline: timeString,
    timezone: z.string().trim().refine(isValidTimeZone, "Use a valid IANA timezone (e.g. Africa/Lagos)"),
    bufferDays: z.coerce.number().int().min(0).max(30),
  })
  .superRefine((value, ctx) => {
    const totalDays =
      diffCalendarDays(value.competitionStartDate, value.competitionEndDate) + 1;
    if (totalDays < 1) {
      ctx.addIssue({
        code: "custom",
        path: ["competitionEndDate"],
        message: "The competition must end on or after it starts",
      });
      return;
    }
    const required = value.groupStageDays + value.knockoutStageDays;
    if (required > totalDays) {
      ctx.addIssue({
        code: "custom",
        path: ["competitionEndDate"],
        message: `Competition window is ${totalDays} day(s), but group stage (${value.groupStageDays}) + knockout stage (${value.knockoutStageDays}) = ${required} days. Extend the window or shorten a stage.`,
      });
    }
  });
export type CalendarStepInput = z.infer<typeof calendarStepSchema>;

export const groupsStepSchema = z.object({
  groupCount: z.coerce.number().int().min(1, "At least one group").max(16, "Maximum 16 groups"),
  allocationMethod: z.enum(["snake", "random"]),
  balanceRules: z.string().trim().min(10, "Describe how groups stay balanced").max(600),
  roundRobinFormat: z.literal("single"),
  maxMatchesPerParticipantPerDay: z.coerce.number().int().min(1, "At least 1").max(10, "Maximum 10 matches per day"),
  fixtureDistributionDays: z.coerce.number().int().min(1, "At least 1 day").max(60),
  releaseLeadDays: z.coerce.number().int().min(0).max(7),
});
export type GroupsStepInput = z.infer<typeof groupsStepSchema>;

export const knockoutStepSchema = z
  .object({
    qualificationRule: z.enum(["auto", "top2", "top4"]),
    roundOf16: z.boolean(),
    quarterFinals: z.boolean(),
    semiFinals: z.boolean(),
    thirdPlace: z.boolean(),
    final: z.boolean(),
    drawMode: z.literal("random"),
  })
  .superRefine((value, ctx) => {
    if (!value.final) {
      ctx.addIssue({ code: "custom", path: ["final"], message: "The final is required" });
    }
    if (!value.semiFinals) {
      ctx.addIssue({ code: "custom", path: ["semiFinals"], message: "Semi-finals are required" });
    }
    if (!value.quarterFinals) {
      ctx.addIssue({ code: "custom", path: ["quarterFinals"], message: "Quarter-finals are required" });
    }
    if (value.roundOf16 && !value.quarterFinals) {
      ctx.addIssue({
        code: "custom",
        path: ["quarterFinals"],
        message: "Quarter-finals must be enabled when the Round of 16 is enabled",
      });
    }
  });
export type KnockoutStepInput = z.infer<typeof knockoutStepSchema>;

export const resultsStepSchema = z.object({
  evidenceRequired: z.boolean(),
  opponentConfirmationRequired: z.boolean(),
  autoApprovalTime: timeString,
  complaintsEnabled: z.boolean(),
  walkoverTrigger: z.enum(["no_show_15min", "no_show_30min", "admin_only"]),
  walkoverScore: z.string().trim().regex(SCORE_RE, "Use the format 3-0"),
  disconnectionRetries: z.coerce.number().int().min(0, "Cannot be negative").max(5, "Maximum 5 retries"),
  adminOverrideAllowed: z.boolean(),
  administrativeDrawScore: z.string().trim().regex(SCORE_RE, "Use the format 0-0"),
});
export type ResultsStepInput = z.infer<typeof resultsStepSchema>;

const pointsBandSchema = z.object({
  position: z.string().trim().min(1, "Label required").max(24),
  points: z.coerce.number().int().min(0, "Points cannot be negative").max(1000),
});

export const championshipStepSchema = z.object({
  minGamesForOverall: z.coerce.number().int().min(1, "Minimum is 1").max(4, "Maximum is 4"),
  pointsScale: z.array(pointsBandSchema).min(1, "At least one points band is required").max(12),
  tieBreakers: z.array(z.string().trim().min(2, "Tie-breaker cannot be empty").max(160)).min(1, "Add at least one tie-breaker").max(8),
  withdrawalTreatment: z.string().trim().min(10, "Describe how withdrawals are treated").max(1000),
});
export type ChampionshipStepInput = z.infer<typeof championshipStepSchema>;

export const brandingStepSchema = z.object({
  accentColor: z.string().trim().regex(HEX_COLOR_RE, "Use a 6-digit hex colour like #3D7BFF"),
  announcementBanner: z.string().trim().max(220, "Keep the banner under 220 characters"),
  featuredGameKey: z.string().trim().max(40),
  isPublic: z.boolean(),
  logoUrl: urlOrEmpty,
  bannerUrl: urlOrEmpty,
  heroImageUrl: urlOrEmpty,
});
export type BrandingStepInput = z.infer<typeof brandingStepSchema>;

const managerAssignmentSchema = z.object({
  roleKey: z.enum(ASSIGNABLE_ROLE_KEYS as [string, ...string[]]),
  adminEmail: z.string().trim().max(160),
});

export const operationsStepSchema = z
  .object({
    organiser: z.string().trim().min(2, "Organising team is required").max(160),
    whatsappGroupUrl: urlOrEmpty,
    supportEmail: z.string().trim().email("Enter a valid email address").max(160),
    supportPhone: z.string().trim().max(30),
    notificationPreferences: z.array(z.enum(["email", "whatsapp", "in_app"])).min(1, "Choose at least one channel"),
    managers: z.array(managerAssignmentSchema).max(20).default([]),
  })
  .superRefine((value, ctx) => {
    value.managers.forEach((manager, index) => {
      if (manager.adminEmail && !z.string().email().safeParse(manager.adminEmail).success) {
        ctx.addIssue({
          code: "custom",
          path: ["managers", index, "adminEmail"],
          message: "Enter a valid admin email address",
        });
      }
    });
  });
export type OperationsStepInput = z.infer<typeof operationsStepSchema>;

export const createSeasonSchema = z.object({
  name: z.string().trim().min(3, "Season name must be at least 3 characters").max(80),
  seasonNumber: z.coerce.number().int().min(1, "Season number is required").max(999),
  edition: z.string().trim().min(2, "Edition is required (e.g. 2027)").max(24),
});
export type CreateSeasonInput = z.infer<typeof createSeasonSchema>;

export const loginSchema = z.object({
  email: z.string().trim().email("Enter a valid email address"),
  password: z.string().min(8, "Password must be at least 8 characters").max(200),
});
export type LoginInput = z.infer<typeof loginSchema>;

export const stepSchemas = {
  1: identityStepSchema,
  2: gamesStepSchema,
  3: registrationStepSchema,
  4: calendarStepSchema,
  5: groupsStepSchema,
  6: knockoutStepSchema,
  7: resultsStepSchema,
  8: championshipStepSchema,
  9: brandingStepSchema,
  10: operationsStepSchema,
} as const;

export type StepNumber = 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8 | 9 | 10;

/** Default form values for each step, derived from the season config. */
export interface SeasonSetupFormState {
  identity: IdentityStepInput;
  games: GameConfigInput[];
  registration: RegistrationStepInput;
  calendar: CalendarStepInput;
  groups: GroupsStepInput;
  knockout: KnockoutStepInput;
  results: ResultsStepInput;
  championship: ChampionshipStepInput;
  branding: BrandingStepInput;
  operations: OperationsStepInput;
}

export const DEFAULT_REQUIRED_FIELDS = ["fullName", "email", "phone", "whatsapp"];

export const DEFAULT_TIE_BREAKERS = [
  "Highest overall score",
  "Most games entered",
  "Most individual titles won",
  "Head-to-head championship points",
];

export { DEFAULT_CHAMPIONSHIP_POINTS };
export type { ChampionshipPointBand, SeasonConfig };
