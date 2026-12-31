import {
  createDefaultSeasonConfig,
  type SeasonConfig,
  type SeasonStatus,
} from "@/db/schema/season-config";
import {
  DEFAULT_TIMEZONE,
  endOfZonedDay,
  startOfZonedDay,
  utcToDateString,
  utcToZonedInput,
  zonedDateTimeToUtc,
} from "@/lib/datetime";
import {
  brandingStepSchema,
  calendarStepSchema,
  championshipStepSchema,
  gamesStepSchema,
  groupsStepSchema,
  identityStepSchema,
  knockoutStepSchema,
  operationsStepSchema,
  registrationStepSchema,
  resultsStepSchema,
  type GameConfigInput,
  type SeasonSetupFormState,
} from "@/lib/validation/season-setup";

export interface SeasonRowLike {
  id: string;
  name: string;
  slug: string;
  seasonNumber: number;
  edition: string | null;
  description: string | null;
  logoUrl: string | null;
  bannerUrl: string | null;
  heroImageUrl: string | null;
  accentColor: string;
  status: SeasonStatus;
  registrationOpensAt: Date | null;
  registrationClosesAt: Date | null;
  startsAt: Date | null;
  endsAt: Date | null;
  isPaused: boolean;
  publishedAt: Date | null;
  completedAt: Date | null;
  archivedAt: Date | null;
}

export interface SeasonGameRowLike {
  id?: string;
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
  qualification: GameConfigInput["qualification"];
  knockout: GameConfigInput["knockout"];
  sortOrder: number;
}

export interface SetupProgressLike {
  currentStep: number;
  completedSteps: number[];
  lastSavedAt: Date | string | null;
}

export interface WizardState {
  seasonId: string;
  status: SeasonStatus;
  accentColor: string;
  seasonName: string;
  seasonSlug: string;
  form: SeasonSetupFormState;
  progress: {
    currentStep: number;
    completedSteps: number[];
    lastSavedAt: string | null;
  };
}

export function normalizeConfig(config: SeasonConfig | null | undefined): SeasonConfig {
  const defaults = createDefaultSeasonConfig();
  if (!config) return defaults;
  return {
    registration: { ...defaults.registration, ...config.registration },
    calendar: { ...defaults.calendar, ...config.calendar },
    groups: { ...defaults.groups, ...config.groups },
    knockout: { ...defaults.knockout, ...config.knockout },
    results: { ...defaults.results, ...config.results },
    championship: {
      ...defaults.championship,
      ...config.championship,
      pointsScale:
        config.championship?.pointsScale?.length
          ? config.championship.pointsScale
          : defaults.championship.pointsScale,
      tieBreakers:
        config.championship?.tieBreakers?.length
          ? config.championship.tieBreakers
          : defaults.championship.tieBreakers,
    },
    branding: { ...defaults.branding, ...config.branding },
    operations: { ...defaults.operations, ...config.operations },
  };
}

export function buildWizardState(params: {
  season: SeasonRowLike;
  games: SeasonGameRowLike[];
  config: SeasonConfig | null | undefined;
  progress: SetupProgressLike | null | undefined;
}): WizardState {
  const config = normalizeConfig(params.config);
  const { season, games, progress } = params;
  const tz = config.calendar.timezone || DEFAULT_TIMEZONE;
  const sortedGames = [...games].sort((a, b) => a.sortOrder - b.sortOrder);

  const form: SeasonSetupFormState = {
    identity: {
      name: season.name,
      seasonNumber: season.seasonNumber,
      edition: season.edition ?? "",
      description: season.description ?? "",
      slug: season.slug,
      logoUrl: season.logoUrl ?? "",
      bannerUrl: season.bannerUrl ?? "",
      heroImageUrl: season.heroImageUrl ?? "",
      organiser: config.operations.organiser ?? "",
    },
    games: sortedGames.map((game) => ({
      gameKey: game.gameKey,
      name: game.name,
      enabled: game.enabled,
      capacity: game.capacity,
      minParticipants: game.minParticipants,
      feeKobo: game.feeKobo,
      matchFormat: game.matchFormat,
      scoringFormat: game.scoringFormat,
      groupCount: game.groupCount,
      groupDurationDays: game.groupDurationDays,
      qualification: game.qualification ?? { mode: "auto" },
      knockout:
        game.knockout ?? {
          roundOf16: true,
          quarterFinals: true,
          semiFinals: true,
          thirdPlace: true,
          final: true,
        },
      sortOrder: game.sortOrder,
    })),
    registration: {
      registrationOpensAt: season.registrationOpensAt
        ? utcToZonedInput(season.registrationOpensAt, tz)
        : "",
      registrationClosesAt: season.registrationClosesAt
        ? utcToZonedInput(season.registrationClosesAt, tz)
        : "",
      eligibility: config.registration.eligibility,
      maxEntriesPerGame: config.registration.maxEntriesPerGame,
      paymentProvider: "paystack",
      currency: "NGN",
      slotReservationMinutes: config.registration.slotReservationMinutes,
      terms: config.registration.terms,
      requiredFields: config.registration.requiredFields ?? [
        "fullName",
        "email",
        "phone",
        "whatsapp",
      ],
      autoOpenRegistrationOnPublish: config.registration.autoOpenRegistrationOnPublish,
    },
    calendar: {
      competitionStartDate: season.startsAt ? utcToDateString(season.startsAt, tz) : "",
      competitionEndDate: season.endsAt ? utcToDateString(season.endsAt, tz) : "",
      groupStageDays: config.calendar.groupStageDays,
      knockoutStageDays: config.calendar.knockoutStageDays,
      dailyFixtureReleaseTime: config.calendar.dailyFixtureReleaseTime,
      dailyMatchDeadline: config.calendar.dailyMatchDeadline,
      timezone: tz,
      bufferDays: config.calendar.bufferDays,
    },
    groups: {
      groupCount: config.groups.groupCount,
      allocationMethod: config.groups.allocationMethod,
      balanceRules: config.groups.balanceRules,
      roundRobinFormat: "single",
      maxMatchesPerParticipantPerDay: config.groups.maxMatchesPerParticipantPerDay,
      fixtureDistributionDays: config.groups.fixtureDistributionDays,
      releaseLeadDays: config.groups.releaseLeadDays,
    },
    knockout: {
      qualificationRule: config.knockout.qualificationRule,
      roundOf16: config.knockout.roundOf16,
      quarterFinals: config.knockout.quarterFinals,
      semiFinals: config.knockout.semiFinals,
      thirdPlace: config.knockout.thirdPlace,
      final: config.knockout.final,
      drawMode: "random",
    },
    results: {
      evidenceRequired: config.results.evidenceRequired,
      opponentConfirmationRequired: config.results.opponentConfirmationRequired,
      autoApprovalTime: config.results.autoApprovalTime,
      complaintsEnabled: config.results.complaintsEnabled,
      walkoverTrigger: config.results.walkoverTrigger,
      walkoverScore: config.results.walkoverScore,
      disconnectionRetries: config.results.disconnectionRetries,
      adminOverrideAllowed: config.results.adminOverrideAllowed,
      administrativeDrawScore: config.results.administrativeDrawScore,
    },
    championship: {
      minGamesForOverall: config.championship.minGamesForOverall,
      pointsScale: config.championship.pointsScale,
      tieBreakers: config.championship.tieBreakers,
      withdrawalTreatment: config.championship.withdrawalTreatment,
    },
    branding: {
      accentColor: season.accentColor,
      announcementBanner: config.branding.announcementBanner ?? "",
      featuredGameKey: config.branding.featuredGameKey ?? "",
      isPublic: config.branding.isPublic,
      logoUrl: season.logoUrl ?? "",
      bannerUrl: season.bannerUrl ?? "",
      heroImageUrl: season.heroImageUrl ?? "",
    },
    operations: {
      organiser: config.operations.organiser,
      whatsappGroupUrl: config.operations.whatsappGroupUrl ?? "",
      supportEmail: config.operations.supportEmail ?? "",
      supportPhone: config.operations.supportPhone ?? "",
      notificationPreferences: (() => {
        const allowed = new Set(["email", "whatsapp", "in_app"]);
        const current = (config.operations.notificationPreferences ?? []).filter((c) =>
          allowed.has(c),
        ) as ("email" | "whatsapp" | "in_app")[];
        return current.length > 0 ? current : (["email", "whatsapp"] as ("email" | "whatsapp" | "in_app")[]);
      })(),
      managers: config.operations.managers ?? [],
    },
  };

  return {
    seasonId: season.id,
    status: season.status,
    accentColor: season.accentColor,
    seasonName: season.name,
    seasonSlug: season.slug,
    form,
    progress: {
      currentStep: progress?.currentStep ?? 1,
      completedSteps: progress?.completedSteps ?? [],
      lastSavedAt: progress?.lastSavedAt
        ? new Date(progress.lastSavedAt).toISOString()
        : null,
    },
  };
}

export interface SeasonPatch {
  name?: string;
  slug?: string;
  seasonNumber?: number;
  edition?: string;
  description?: string;
  logoUrl?: string;
  bannerUrl?: string;
  heroImageUrl?: string;
  accentColor?: string;
  registrationOpensAt?: Date;
  registrationClosesAt?: Date;
  startsAt?: Date;
  endsAt?: Date;
}

export interface StepMappingResult {
  config: SeasonConfig;
  seasonPatch: SeasonPatch;
  games?: GameConfigInput[];
}

/**
 * Pure mapping from a validated wizard step payload to (a) the next season
 * config, (b) scalar season column patches and (c) games when step 2 is saved.
 */
export function applySetupStep(
  step: number,
  currentConfig: SeasonConfig,
  input: unknown,
): StepMappingResult {
  const config: SeasonConfig = structuredClone(normalizeConfig(currentConfig));
  const seasonPatch: SeasonPatch = {};

  switch (step) {
    case 1: {
      const data = identityStepSchema.parse(input);
      seasonPatch.name = data.name;
      seasonPatch.slug = data.slug;
      seasonPatch.seasonNumber = data.seasonNumber;
      seasonPatch.edition = data.edition;
      seasonPatch.description = data.description;
      seasonPatch.logoUrl = data.logoUrl;
      seasonPatch.bannerUrl = data.bannerUrl;
      seasonPatch.heroImageUrl = data.heroImageUrl;
      config.operations.organiser = data.organiser;
      return { config, seasonPatch };
    }
    case 2: {
      const data = gamesStepSchema.parse(input);
      return { config, seasonPatch, games: data.games };
    }
    case 3: {
      const data = registrationStepSchema.parse(input);
      const tz = config.calendar.timezone || DEFAULT_TIMEZONE;
      seasonPatch.registrationOpensAt = zonedDateTimeToUtc(data.registrationOpensAt, tz);
      seasonPatch.registrationClosesAt = zonedDateTimeToUtc(data.registrationClosesAt, tz);
      config.registration = {
        eligibility: data.eligibility,
        maxEntriesPerGame: data.maxEntriesPerGame,
        paymentProvider: "paystack",
        currency: "NGN",
        slotReservationMinutes: data.slotReservationMinutes,
        terms: data.terms,
        requiredFields: data.requiredFields,
        autoOpenRegistrationOnPublish: data.autoOpenRegistrationOnPublish,
      };
      return { config, seasonPatch };
    }
    case 4: {
      const data = calendarStepSchema.parse(input);
      seasonPatch.startsAt = startOfZonedDay(data.competitionStartDate, data.timezone);
      seasonPatch.endsAt = endOfZonedDay(data.competitionEndDate, data.timezone);
      config.calendar = {
        groupStageDays: data.groupStageDays,
        knockoutStageDays: data.knockoutStageDays,
        dailyFixtureReleaseTime: data.dailyFixtureReleaseTime,
        dailyMatchDeadline: data.dailyMatchDeadline,
        timezone: data.timezone,
        bufferDays: data.bufferDays,
      };
      return { config, seasonPatch };
    }
    case 5: {
      const data = groupsStepSchema.parse(input);
      config.groups = {
        groupCount: data.groupCount,
        allocationMethod: data.allocationMethod,
        balanceRules: data.balanceRules,
        roundRobinFormat: "single",
        maxMatchesPerParticipantPerDay: data.maxMatchesPerParticipantPerDay,
        fixtureDistributionDays: data.fixtureDistributionDays,
        releaseLeadDays: data.releaseLeadDays,
      };
      return { config, seasonPatch };
    }
    case 6: {
      const data = knockoutStepSchema.parse(input);
      config.knockout = {
        qualificationRule: data.qualificationRule,
        roundOf16: data.roundOf16,
        quarterFinals: data.quarterFinals,
        semiFinals: data.semiFinals,
        thirdPlace: data.thirdPlace,
        final: data.final,
        drawMode: "random",
      };
      return { config, seasonPatch };
    }
    case 7: {
      const data = resultsStepSchema.parse(input);
      config.results = { ...data };
      return { config, seasonPatch };
    }
    case 8: {
      const data = championshipStepSchema.parse(input);
      config.championship = {
        minGamesForOverall: data.minGamesForOverall,
        pointsScale: data.pointsScale,
        tieBreakers: data.tieBreakers,
        withdrawalTreatment: data.withdrawalTreatment,
      };
      return { config, seasonPatch };
    }
    case 9: {
      const data = brandingStepSchema.parse(input);
      config.branding = {
        announcementBanner: data.announcementBanner,
        featuredGameKey: data.featuredGameKey || null,
        isPublic: data.isPublic,
      };
      seasonPatch.accentColor = data.accentColor;
      seasonPatch.logoUrl = data.logoUrl;
      seasonPatch.bannerUrl = data.bannerUrl;
      seasonPatch.heroImageUrl = data.heroImageUrl;
      return { config, seasonPatch };
    }
    case 10: {
      const data = operationsStepSchema.parse(input);
      config.operations = {
        organiser: data.organiser,
        whatsappGroupUrl: data.whatsappGroupUrl,
        supportEmail: data.supportEmail,
        supportPhone: data.supportPhone,
        notificationPreferences: data.notificationPreferences,
        managers: data.managers.filter((m) => m.adminEmail.trim().length > 0),
      };
      return { config, seasonPatch };
    }
    default:
      return { config, seasonPatch };
  }
}
