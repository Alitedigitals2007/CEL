import test from "node:test";
import assert from "node:assert/strict";
import {
  createDefaultSeasonConfig,
  createDefaultSeasonGames,
} from "@/db/schema/season-config";
import {
  qualifiersPerGame,
  requiredStagesForQualifiers,
  resolveQualificationMode,
  roundRobinMatchCount,
  validateFixtureFeasibility,
} from "./feasibility";
import { reviewSeason, type ReviewInput } from "./review";

const DAY_MS = 86_400_000;

function futureDate(daysFromNow: number): Date {
  return new Date(Date.now() + daysFromNow * DAY_MS);
}

function toDateString(date: Date): string {
  return date.toISOString().slice(0, 10);
}

/** A complete, valid season built entirely from CEL defaults. */
function validInput(): ReviewInput {
  const config = createDefaultSeasonConfig();
  const startsAt = futureDate(30);
  const endsAt = futureDate(61); // 32-day inclusive window ≥ 20 + 10 stage days
  return {
    season: {
      name: "CEL Season 2",
      slug: "season-2-2027",
      edition: "2027",
      description:
        "The second season of the Campus Esports League — four games, four groups and one Overall Champion.",
      logoUrl: null,
      bannerUrl: null,
      heroImageUrl: null,
      accentColor: "#3D7BFF",
      registrationOpensAt: futureDate(2),
      registrationClosesAt: futureDate(20),
      startsAt,
      endsAt,
    },
    config,
    games: createDefaultSeasonGames(),
    competitionStartDate: toDateString(startsAt),
    competitionEndDate: toDateString(endsAt),
  };
}

test("default season configuration matches the CEL blueprint defaults", () => {
  const config = createDefaultSeasonConfig();
  const games = createDefaultSeasonGames();

  // 4 games × 30 slots × ₦500, 4 groups, 20-day group stage
  assert.equal(games.length, 4);
  assert.deepEqual(
    games.map((g) => g.gameKey),
    ["efootball", "dls", "codm", "freefire"],
  );
  for (const game of games) {
    assert.equal(game.enabled, true);
    assert.equal(game.capacity, 30);
    assert.equal(game.feeKobo, 50_000);
    assert.equal(game.groupCount, 4);
    assert.equal(game.groupDurationDays, 20);
  }

  // Calendar
  assert.equal(config.calendar.groupStageDays, 20);
  assert.equal(config.calendar.knockoutStageDays, 10);
  assert.equal(config.calendar.dailyFixtureReleaseTime, "20:00");
  assert.equal(config.calendar.dailyMatchDeadline, "22:00");
  assert.equal(config.calendar.timezone, "Africa/Lagos");

  // Groups & fixture limits
  assert.equal(config.groups.groupCount, 4);
  assert.equal(config.groups.roundRobinFormat, "single");
  assert.equal(config.groups.maxMatchesPerParticipantPerDay, 5);
  assert.equal(config.groups.fixtureDistributionDays, 20);

  // Results & disputes
  assert.equal(config.results.evidenceRequired, true);
  assert.equal(config.results.autoApprovalTime, "22:00");
  assert.equal(config.results.administrativeDrawScore, "0-0");
  assert.equal(config.knockout.drawMode, "random");

  // Overall championship
  assert.equal(config.championship.minGamesForOverall, 2);
  assert.deepEqual(
    config.championship.pointsScale.map((band) => band.points),
    [100, 90, 80, 75, 65, 50, 35, 20, 10],
  );
  assert.equal(config.championship.pointsScale[0].position, "1st");
  assert.equal(config.championship.pointsScale[8].position, "21st–30th");
});

test("a season built from defaults passes review and is ready to publish", () => {
  const input = validInput();
  const result = reviewSeason(input);

  assert.deepEqual(result.errors, []);
  assert.equal(result.readyToPublish, true);
  assert.equal(result.stats.length, 4);

  for (const stat of result.stats) {
    // 30 players in 4 groups → 8, 8, 7, 7; 98 round-robin matches
    assert.deepEqual(stat.groupSizes, [8, 8, 7, 7]);
    assert.equal(stat.matches, 98);
    assert.equal(stat.matchesPerParticipant, 7);
    assert.equal(stat.qualifiers, 16);
    assert.equal(stat.bracketSize, 16);
    assert.deepEqual(stat.requiredStages, [
      "roundOf16",
      "quarterFinals",
      "semiFinals",
      "final",
    ]);
  }

  // Always-present advisory warning: legal pages should be confirmed.
  assert.ok(result.warnings.some((w) => w.path === "legal"));
});

test("review blocks publishing when the daily limit cannot fit every game", () => {
  const input = validInput();
  input.config.groups.maxMatchesPerParticipantPerDay = 1;

  const result = reviewSeason(input);
  assert.equal(result.readyToPublish, false);
  assert.ok(
    result.errors.some((e) => e.path === "groups.maxMatchesPerParticipantPerDay"),
    "expected a daily-limit error",
  );
});

test("review blocks publishing when the competition window is shorter than the stages", () => {
  const input = validInput();
  const start = futureDate(30);
  const end = futureDate(40); // 11 days < 20 + 10
  input.season.startsAt = start;
  input.season.endsAt = end;
  input.competitionStartDate = toDateString(start);
  input.competitionEndDate = toDateString(end);

  const result = reviewSeason(input);
  assert.equal(result.readyToPublish, false);
  assert.ok(result.errors.some((e) => e.path === "calendar.competitionEndDate"));
});

test("review blocks Overall Championship when fewer games are enabled than the minimum", () => {
  const input = validInput();
  input.games = input.games.map((game, index) => ({
    ...game,
    enabled: index < 2,
  }));
  input.config.championship.minGamesForOverall = 4;

  const result = reviewSeason(input);
  assert.equal(result.readyToPublish, false);
  assert.ok(result.errors.some((e) => e.path === "championship.minGamesForOverall"));
});

test("review blocks publishing when no games are enabled", () => {
  const input = validInput();
  input.games = input.games.map((game) => ({ ...game, enabled: false }));

  const result = reviewSeason(input);
  assert.equal(result.readyToPublish, false);
  assert.ok(result.errors.some((e) => e.path === "games"));
  assert.equal(result.stats.every((stat) => stat.matches === 0), true);
});

test("automatic qualification resolves to top 2 for 20–24 players and top 4 for 25–30", () => {
  assert.equal(resolveQualificationMode(24, "auto"), "top2");
  assert.equal(resolveQualificationMode(20, "auto"), "top2");
  assert.equal(resolveQualificationMode(25, "auto"), "top4");
  assert.equal(resolveQualificationMode(30, "auto"), "top4");
  assert.equal(resolveQualificationMode(30, "top2"), "top2");
  assert.equal(resolveQualificationMode(20, "top4"), "top4");

  assert.equal(qualifiersPerGame(20, 4, "auto"), 8);
  assert.equal(qualifiersPerGame(30, 4, "auto"), 16);
  assert.deepEqual(requiredStagesForQualifiers(8), [
    "quarterFinals",
    "semiFinals",
    "final",
  ]);
  assert.equal(roundRobinMatchCount(8), 28);
  assert.equal(roundRobinMatchCount(1), 0);
});

test("fixture feasibility rejects a distribution window longer than the group stage", () => {
  const issues = validateFixtureFeasibility({
    games: createDefaultSeasonGames(),
    groupStageDays: 20,
    fixtureDistributionDays: 25,
    maxMatchesPerParticipantPerDay: 5,
  });
  assert.ok(issues.some((issue) => issue.path === "groups.fixtureDistributionDays"));
});

test("round-robin group sizes split capacity as evenly as possible", () => {
  const input = validInput();
  const result = reviewSeason(input);
  assert.equal(result.stats[0].groupSizes.reduce((sum, size) => sum + size, 0), 30);
  assert.equal(Math.max(...result.stats[0].groupSizes) - Math.min(...result.stats[0].groupSizes), 1);
});
