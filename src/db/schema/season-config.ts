/**
 * Season configuration contracts.
 *
 * These types are shared by the Drizzle schema (jsonb columns), the server-side
 * Season Setup Service and the client-side wizard. Keep this file free of
 * runtime dependencies so drizzle-kit can load it safely.
 */

export const SEASON_STATUSES = [
  "draft",
  "setup",
  "ready",
  "upcoming",
  "registration_open",
  "registration_closed",
  "preparation",
  "live",
  "completed",
  "archived",
] as const;

export type SeasonStatus = (typeof SEASON_STATUSES)[number];

export const SEASON_STATUS_LABELS: Record<SeasonStatus, string> = {
  draft: "Draft",
  setup: "Setup",
  ready: "Ready",
  upcoming: "Upcoming",
  registration_open: "Registration Open",
  registration_closed: "Registration Closed",
  preparation: "Preparation",
  live: "Live",
  completed: "Completed",
  archived: "Archived",
};

export type GameKey = string;

export interface GameQualificationConfig {
  /** auto = top 2 when 20–24 entries, top 4 when 25–30 entries */
  mode: "auto" | "top2" | "top4";
}

export interface GameKnockoutConfig {
  roundOf16: boolean;
  quarterFinals: boolean;
  semiFinals: boolean;
  thirdPlace: boolean;
  final: boolean;
}

export interface RegistrationConfig {
  eligibility: string;
  maxEntriesPerGame: number;
  paymentProvider: "paystack";
  currency: "NGN";
  /** Unpaid slot reservations expire after this many minutes. */
  slotReservationMinutes: number;
  terms: string;
  requiredFields: string[];
  /** When publishing, open registration immediately instead of waiting for the opening date. */
  autoOpenRegistrationOnPublish: boolean;
}

export interface CalendarConfig {
  groupStageDays: number;
  knockoutStageDays: number;
  /** Daily time (HH:mm, season timezone) at which tomorrow's fixtures become visible. */
  dailyFixtureReleaseTime: string;
  /** Daily time (HH:mm, season timezone) by which results must be submitted/confirmed. */
  dailyMatchDeadline: string;
  timezone: string;
  bufferDays: number;
}

export interface GroupsConfig {
  groupCount: number;
  allocationMethod: "snake" | "random";
  balanceRules: string;
  roundRobinFormat: "single";
  /** Maximum scheduled matches per participant per day across ALL games. */
  maxMatchesPerParticipantPerDay: number;
  /** Number of days over which group fixtures are distributed. */
  fixtureDistributionDays: number;
  /** How many days ahead fixtures are released (1 = tomorrow's games release today). */
  releaseLeadDays: number;
}

export interface KnockoutConfig {
  qualificationRule: "auto" | "top2" | "top4";
  roundOf16: boolean;
  quarterFinals: boolean;
  semiFinals: boolean;
  thirdPlace: boolean;
  final: boolean;
  drawMode: "random";
}

export interface ResultsConfig {
  evidenceRequired: boolean;
  opponentConfirmationRequired: boolean;
  /** Auto-approval time (HH:mm, season timezone) when the opponent does not respond. */
  autoApprovalTime: string;
  complaintsEnabled: boolean;
  walkoverTrigger: "no_show_15min" | "no_show_30min" | "admin_only";
  walkoverScore: string;
  disconnectionRetries: number;
  adminOverrideAllowed: boolean;
  administrativeDrawScore: string;
}

export interface ChampionshipPointBand {
  position: string;
  points: number;
}

export interface ChampionshipConfig {
  minGamesForOverall: number;
  pointsScale: ChampionshipPointBand[];
  tieBreakers: string[];
  withdrawalTreatment: string;
}

export interface BrandingConfig {
  announcementBanner: string;
  featuredGameKey: string | null;
  isPublic: boolean;
}

export interface SeasonManagerAssignment {
  roleKey: string;
  adminEmail: string;
}

export interface OperationsConfig {
  organiser: string;
  whatsappGroupUrl: string;
  supportEmail: string;
  supportPhone: string;
  notificationPreferences: string[];
  managers: SeasonManagerAssignment[];
}

export interface SeasonConfig {
  registration: RegistrationConfig;
  calendar: CalendarConfig;
  groups: GroupsConfig;
  knockout: KnockoutConfig;
  results: ResultsConfig;
  championship: ChampionshipConfig;
  branding: BrandingConfig;
  operations: OperationsConfig;
}

export const DEFAULT_CHAMPIONSHIP_POINTS: ChampionshipPointBand[] = [
  { position: "1st", points: 100 },
  { position: "2nd", points: 90 },
  { position: "3rd", points: 80 },
  { position: "4th", points: 75 },
  { position: "5th–8th", points: 65 },
  { position: "9th–12th", points: 50 },
  { position: "13th–16th", points: 35 },
  { position: "17th–20th", points: 20 },
  { position: "21st–30th", points: 10 },
];

export function createDefaultSeasonConfig(): SeasonConfig {
  return {
    registration: {
      eligibility: "Open to all currently enrolled campus students. One account per participant.",
      maxEntriesPerGame: 30,
      paymentProvider: "paystack",
      currency: "NGN",
      slotReservationMinutes: 15,
      terms:
        "By registering you agree to the CEL competition rules, fair-play policy and privacy notice.",
      requiredFields: ["fullName", "email", "phone", "whatsapp"],
      autoOpenRegistrationOnPublish: false,
    },
    calendar: {
      groupStageDays: 20,
      knockoutStageDays: 10,
      dailyFixtureReleaseTime: "20:00",
      dailyMatchDeadline: "22:00",
      timezone: "Africa/Lagos",
      bufferDays: 2,
    },
    groups: {
      groupCount: 4,
      allocationMethod: "snake",
      balanceRules: "Balanced groups by registration order and gaming region; no group exceeds the smallest group by more than one participant.",
      roundRobinFormat: "single",
      maxMatchesPerParticipantPerDay: 5,
      fixtureDistributionDays: 20,
      releaseLeadDays: 1,
    },
    knockout: {
      qualificationRule: "auto",
      roundOf16: true,
      quarterFinals: true,
      semiFinals: true,
      thirdPlace: true,
      final: true,
      drawMode: "random",
    },
    results: {
      evidenceRequired: false,
      opponentConfirmationRequired: true,
      autoApprovalTime: "22:00",
      complaintsEnabled: true,
      walkoverTrigger: "admin_only",
      walkoverScore: "3-0",
      disconnectionRetries: 2,
      adminOverrideAllowed: true,
      administrativeDrawScore: "0-0",
    },
    championship: {
      minGamesForOverall: 2,
      pointsScale: DEFAULT_CHAMPIONSHIP_POINTS,
      tieBreakers: [
        "Highest overall score",
        "Most games entered",
        "Most individual titles won",
        "Head-to-head championship points",
      ],
      withdrawalTreatment:
        "Withdrawn participants forfeit championship points from the affected game. Entered games still count toward the overall divisor.",
    },
    branding: {
      announcementBanner: "",
      featuredGameKey: null,
      isPublic: true,
    },
    operations: {
      organiser: "Campus Esports League Organising Committee",
      whatsappGroupUrl: "",
      supportEmail: "support@campusel.gg",
      supportPhone: "",
      notificationPreferences: ["email", "whatsapp"],
      managers: [],
    },
  };
}

export interface DefaultGameDefinition {
  gameKey: GameKey;
  name: string;
  shortName: string;
  matchFormat: string;
  scoringFormat: string;
}

export const DEFAULT_GAMES: DefaultGameDefinition[] = [
  {
    gameKey: "efootball",
    name: "eFootball",
    shortName: "eFootball",
    matchFormat: "1v1 · Single match",
    scoringFormat: "Win 3 pts · Draw 1 pt · Loss 0 pts · Goal difference breaks ties",
  },
  {
    gameKey: "dls",
    name: "Dream League Soccer",
    shortName: "DLS",
    matchFormat: "1v1 · Single match",
    scoringFormat: "Win 3 pts · Draw 1 pt · Loss 0 pts · Goal difference breaks ties",
  },
  {
    gameKey: "codm",
    name: "Call of Duty Mobile",
    shortName: "CODM",
    matchFormat: "1v1 · Best of 5 rounds",
    scoringFormat: "Match win 3 pts · Round difference breaks ties",
  },
  {
    gameKey: "freefire",
    name: "Free Fire",
    shortName: "Free Fire",
    matchFormat: "1v1 · First to 3 rounds",
    scoringFormat: "Match win 3 pts · Round difference breaks ties",
  },
];

export const INITIAL_GAME_CAPACITY = 30;
export const INITIAL_GAME_FEE_KOBO = 500_00;
export const INITIAL_GAME_MIN_PARTICIPANTS = 20;

export interface DefaultSeasonGame {
  gameKey: GameKey;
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
  sortOrder: number;
}

export function createDefaultSeasonGames(): DefaultSeasonGame[] {
  return DEFAULT_GAMES.map((game, index) => ({
    gameKey: game.gameKey,
    name: game.name,
    enabled: true,
    capacity: INITIAL_GAME_CAPACITY,
    minParticipants: INITIAL_GAME_MIN_PARTICIPANTS,
    feeKobo: INITIAL_GAME_FEE_KOBO,
    matchFormat: game.matchFormat,
    scoringFormat: game.scoringFormat,
    groupCount: 4,
    groupDurationDays: 20,
    qualification: { mode: "auto" as const },
    knockout: {
      roundOf16: true,
      quarterFinals: true,
      semiFinals: true,
      thirdPlace: true,
      final: true,
    },
    sortOrder: index,
  }));
}

/** Wizard steps (1-based) — shared by setup service, wizard UI and validation. */
export const SETUP_STEPS = [
  { step: 1, key: "identity", title: "Season Identity", description: "Name, edition, slug and organiser." },
  { step: 2, key: "games", title: "Games & Categories", description: "Enable games, capacities and fees." },
  { step: 3, key: "registration", title: "Registration Settings", description: "Dates, eligibility, payments and terms." },
  { step: 4, key: "calendar", title: "Competition Calendar", description: "Season window, daily deadlines and timezone." },
  { step: 5, key: "groups", title: "Groups & Fixtures", description: "Group count, allocation and daily workload limits." },
  { step: 6, key: "knockout", title: "Knockout Format", description: "Qualification thresholds, rounds and random draw." },
  { step: 7, key: "results", title: "Results & Disputes", description: "Evidence, confirmation, deadlines and walkovers." },
  { step: 8, key: "championship", title: "Overall Championship", description: "Eligibility, points scale and tie-breakers." },
  { step: 9, key: "branding", title: "Branding & Presentation", description: "Season look, banner and public visibility." },
  { step: 10, key: "operations", title: "Operations & Team", description: "Managers, contacts and notification preferences." },
  { step: 11, key: "review", title: "Review & Publish", description: "Validate everything, then publish the season." },
] as const;

export type SetupStepKey = (typeof SETUP_STEPS)[number]["key"];
export const TOTAL_SETUP_STEPS = SETUP_STEPS.length;
