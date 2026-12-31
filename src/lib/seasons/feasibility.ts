import type {
  GameKnockoutConfig,
  GameQualificationConfig,
  KnockoutConfig,
} from "@/db/schema/season-config";

export interface ValidationIssue {
  path: string;
  message: string;
}

export interface FeasibilityGame {
  gameKey: string;
  name: string;
  enabled: boolean;
  capacity: number;
  minParticipants: number;
  groupCount: number;
  groupDurationDays: number;
  qualification: GameQualificationConfig;
  knockout: GameKnockoutConfig;
}

export interface FixtureFeasibilityInput {
  games: FeasibilityGame[];
  groupStageDays: number;
  fixtureDistributionDays: number;
  maxMatchesPerParticipantPerDay: number;
}

export interface GameScheduleStats {
  gameKey: string;
  name: string;
  groupSizes: number[];
  matches: number;
  matchesPerParticipant: number;
  qualifiers: number;
  bracketSize: number;
  requiredStages: Array<"roundOf16" | "quarterFinals" | "semiFinals" | "final">;
}

/** Split capacity as evenly as possible across groups. */
export function groupSizes(capacity: number, groupCount: number): number[] {
  if (groupCount <= 0) return [];
  const base = Math.floor(capacity / groupCount);
  const remainder = capacity % groupCount;
  return Array.from({ length: groupCount }, (_, i) => base + (i < remainder ? 1 : 0));
}

export function roundRobinMatchCount(participants: number): number {
  if (participants < 2) return 0;
  return (participants * (participants - 1)) / 2;
}

export function nextPowerOfTwo(n: number): number {
  if (n <= 1) return 2;
  let p = 2;
  while (p < n) p *= 2;
  return p;
}

export type QualificationMode = "top2" | "top4";

export function resolveQualificationMode(
  capacity: number,
  mode: GameQualificationConfig["mode"],
): QualificationMode {
  if (mode === "top2" || mode === "top4") return mode;
  // 20–24 entries → top 2 from each group, 25–30 entries → top 4 from each group.
  return capacity >= 25 ? "top4" : "top2";
}

export function qualifiersPerGame(
  capacity: number,
  groupCount: number,
  mode: GameQualificationConfig["mode"],
): number {
  const perGroup = resolveQualificationMode(capacity, mode) === "top4" ? 4 : 2;
  return Math.max(0, Math.min(capacity, perGroup * groupCount));
}

export function requiredStagesForQualifiers(
  qualifiers: number,
): Array<"roundOf16" | "quarterFinals" | "semiFinals" | "final"> {
  const stages: Array<"roundOf16" | "quarterFinals" | "semiFinals" | "final"> = [];
  const bracket = nextPowerOfTwo(qualifiers);
  if (bracket >= 16) stages.push("roundOf16");
  if (bracket >= 8) stages.push("quarterFinals");
  if (bracket >= 4) stages.push("semiFinals");
  stages.push("final");
  return stages;
}

const STAGE_LABELS: Record<string, string> = {
  roundOf16: "Round of 16",
  quarterFinals: "Quarter-finals",
  semiFinals: "Semi-finals",
  final: "Final",
};

/** Validate whether the calendar and daily workload limits can hold all fixtures. */
export function validateFixtureFeasibility(
  input: FixtureFeasibilityInput,
): ValidationIssue[] {
  const issues: ValidationIssue[] = [];
  const enabled = input.games.filter((g) => g.enabled);

  if (enabled.length === 0) {
    issues.push({ path: "games", message: "Enable at least one game to generate fixtures." });
    return issues;
  }

  if (input.fixtureDistributionDays > input.groupStageDays) {
    issues.push({
      path: "groups.fixtureDistributionDays",
      message: `Fixture distribution (${input.fixtureDistributionDays} days) cannot exceed the group-stage window (${input.groupStageDays} days).`,
    });
  }

  if (input.maxMatchesPerParticipantPerDay < 1) {
    issues.push({
      path: "groups.maxMatchesPerParticipantPerDay",
      message: "The daily match limit must be at least 1.",
    });
  }

  const effectiveDays = Math.max(
    1,
    Math.min(input.fixtureDistributionDays, input.groupStageDays),
  );
  let aggregateMatchesPerParticipant = 0;
  let totalMatches = 0;

  enabled.forEach((game, index) => {
    const prefix = `games.${index}`;
    if (game.capacity < 2) {
      issues.push({ path: `${prefix}.capacity`, message: `${game.name}: capacity must be at least 2.` });
      return;
    }
    if (game.minParticipants > game.capacity) {
      issues.push({
        path: `${prefix}.minParticipants`,
        message: `${game.name}: minimum participants (${game.minParticipants}) cannot exceed capacity (${game.capacity}).`,
      });
    }
    if (game.groupCount < 1) {
      issues.push({ path: `${prefix}.groupCount`, message: `${game.name}: at least one group is required.` });
      return;
    }
    if (game.groupCount > game.capacity) {
      issues.push({
        path: `${prefix}.groupCount`,
        message: `${game.name}: ${game.groupCount} groups cannot be filled with ${game.capacity} participants.`,
      });
      return;
    }
    if (game.groupDurationDays > input.groupStageDays) {
      issues.push({
        path: `${prefix}.groupDurationDays`,
        message: `${game.name}: group duration (${game.groupDurationDays} days) exceeds the season group stage (${input.groupStageDays} days).`,
      });
    }

    const sizes = groupSizes(game.capacity, game.groupCount);
    const largestGroup = Math.max(...sizes);
    const matchesPerParticipant = largestGroup - 1;
    const matches = sizes.reduce((sum, size) => sum + roundRobinMatchCount(size), 0);
    totalMatches += matches;
    aggregateMatchesPerParticipant += matchesPerParticipant;

    if (matchesPerParticipant > input.maxMatchesPerParticipantPerDay * effectiveDays) {
      issues.push({
        path: `${prefix}.groupCount`,
        message: `${game.name}: each participant plays ${matchesPerParticipant} group matches, which cannot fit into ${effectiveDays} day(s) at ${input.maxMatchesPerParticipantPerDay} match(es) per day.`,
      });
    }

    const appearanceCapacity =
      game.capacity * input.maxMatchesPerParticipantPerDay * effectiveDays;
    if (matches * 2 > appearanceCapacity) {
      issues.push({
        path: `${prefix}.capacity`,
        message: `${game.name}: ${matches} group matches cannot be scheduled within ${effectiveDays} day(s) under the ${input.maxMatchesPerParticipantPerDay}-matches-per-day limit.`,
      });
    }

    const qualifiers = qualifiersPerGame(
      game.capacity,
      game.groupCount,
      game.qualification.mode,
    );
    if (qualifiers < 2) {
      issues.push({
        path: `${prefix}.qualification`,
        message: `${game.name}: at least two participants must qualify for the knockout stage.`,
      });
    }
    if (qualifiers > 16 && game.knockout.roundOf16) {
      issues.push({
        path: `${prefix}.qualification`,
        message: `${game.name}: ${qualifiers} qualifiers exceed the 16-participant knockout limit. Reduce groups or use top 2 per group.`,
      });
    }
  });

  if (
    aggregateMatchesPerParticipant >
    input.maxMatchesPerParticipantPerDay * effectiveDays
  ) {
    issues.push({
      path: "groups.maxMatchesPerParticipantPerDay",
      message: `A participant entering every enabled game would have ${aggregateMatchesPerParticipant} group matches, but only ${input.maxMatchesPerParticipantPerDay * effectiveDays} slots are available over ${effectiveDays} day(s). Increase the group-stage window or the daily limit.`,
    });
  }

  if (totalMatches === 0) {
    issues.push({ path: "games", message: "No group-stage fixtures can be generated with the current configuration." });
  }

  return issues;
}

export function validateKnockoutConfiguration(
  games: FeasibilityGame[],
  knockout: Pick<
    KnockoutConfig,
    "qualificationRule" | "roundOf16" | "quarterFinals" | "semiFinals" | "thirdPlace" | "final"
  >,
): ValidationIssue[] {
  const issues: ValidationIssue[] = [];
  const enabled = games.filter((g) => g.enabled);

  if (!knockout.final) {
    issues.push({ path: "knockout.final", message: "The final must be part of every knockout format." });
  }
  if (knockout.quarterFinals && !knockout.semiFinals) {
    issues.push({ path: "knockout.semiFinals", message: "Semi-finals must be enabled when quarter-finals are enabled." });
  }
  if (knockout.roundOf16 && !knockout.quarterFinals) {
    issues.push({ path: "knockout.quarterFinals", message: "Quarter-finals must be enabled when the Round of 16 is enabled." });
  }
  if (knockout.quarterFinals && !knockout.final) {
    issues.push({ path: "knockout.final", message: "The final must be enabled when quarter-finals are enabled." });
  }

  enabled.forEach((game) => {
    const mode =
      knockout.qualificationRule === "auto"
        ? game.qualification.mode
        : knockout.qualificationRule;
    const qualifiers = qualifiersPerGame(game.capacity, game.groupCount, mode);
    if (qualifiers < 2) return;
    const required = requiredStagesForQualifiers(qualifiers);
    for (const stage of required) {
      if (!knockout[stage]) {
        issues.push({
          path: "knockout",
          message: `${game.name}: ${qualifiers} qualifiers require the ${STAGE_LABELS[stage]} to be enabled.`,
        });
      }
    }
    if (qualifiers > 16) {
      issues.push({
        path: "knockout",
        message: `${game.name}: ${qualifiers} qualifiers would need a bracket larger than 16. Reduce groups or use top 2 per group.`,
      });
    }
  });

  return issues;
}

export function computeScheduleStats(
  input: FixtureFeasibilityInput,
): GameScheduleStats[] {
  return input.games
    .filter((g) => g.enabled)
    .map((game) => {
      const sizes = groupSizes(game.capacity, game.groupCount);
      return {
        gameKey: game.gameKey,
        name: game.name,
        groupSizes: sizes,
        matches: sizes.reduce((sum, size) => sum + roundRobinMatchCount(size), 0),
        matchesPerParticipant: Math.max(...sizes, 1) - 1,
        qualifiers: qualifiersPerGame(game.capacity, game.groupCount, game.qualification.mode),
        bracketSize: nextPowerOfTwo(
          Math.max(2, qualifiersPerGame(game.capacity, game.groupCount, game.qualification.mode)),
        ),
        requiredStages: requiredStagesForQualifiers(
          Math.max(2, qualifiersPerGame(game.capacity, game.groupCount, game.qualification.mode)),
        ),
      };
    });
}
