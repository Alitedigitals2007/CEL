import test from "node:test";
import assert from "node:assert/strict";
import {
  buildStageSpecs,
  compareStandings,
  nextPowerOfTwo,
  planBracket,
  qualificationCount,
  selectQualifiersFromStandings,
  type DrawEntrant,
  type GroupStandings,
  type StandingEntry,
} from "./bracket-engine";

function standing(overrides: Partial<StandingEntry> & { entryId: string }): StandingEntry {
  return {
    participantId: `p-${overrides.entryId}`,
    groupId: "g1",
    groupName: "Group A",
    points: 0,
    scoreDiff: 0,
    won: 0,
    fullName: overrides.entryId,
    ...overrides,
  };
}

function entrant(index: number): DrawEntrant {
  return {
    entryId: `e${index}`,
    participantId: `p${index}`,
    groupId: "g1",
    groupName: "Group A",
  };
}

test("qualificationCount follows auto threshold", () => {
  assert.equal(qualificationCount("auto", 24), 2);
  assert.equal(qualificationCount("auto", 25), 4);
  assert.equal(qualificationCount("top2", 30), 2);
  assert.equal(qualificationCount("top4", 20), 4);
});

test("selectQualifiersFromStandings sorts by points, diff, wins and name", () => {
  const groups: GroupStandings[] = [
    {
      groupId: "g1",
      groupName: "Group A",
      standings: [
        standing({ entryId: "a", points: 6, scoreDiff: 1, won: 2, fullName: "Ada" }),
        standing({ entryId: "b", points: 6, scoreDiff: 3, won: 2, fullName: "Bola" }),
        standing({ entryId: "c", points: 3, scoreDiff: 4, won: 1, fullName: "Chidi" }),
        standing({ entryId: "d", points: 0, scoreDiff: -8, won: 0, fullName: "Dayo" }),
      ],
    },
  ];
  const selected = selectQualifiersFromStandings(groups, "top2");
  assert.deepEqual(
    selected.get("g1")?.map((e) => e.entryId),
    ["b", "a"],
  );
  assert.ok(compareStandings(groups[0].standings[1], groups[0].standings[0]) < 0);
});

test("nextPowerOfTwo and buildStageSpecs shape rounds", () => {
  assert.equal(nextPowerOfTwo(1), 2);
  assert.equal(nextPowerOfTwo(2), 2);
  assert.equal(nextPowerOfTwo(5), 8);
  const { bracketSize, stages } = buildStageSpecs(5, { thirdPlace: true });
  assert.equal(bracketSize, 8);
  assert.deepEqual(
    stages.map((s) => s.name),
    ["quarterFinals", "semiFinals", "final", "thirdPlace"],
  );
  assert.equal(stages[0].matchCount, 4);
  assert.equal(stages[1].matchCount, 2);
  assert.equal(stages[2].matchCount, 1);
  assert.equal(stages[3].isThirdPlace, true);
  assert.throws(() => buildStageSpecs(1, { thirdPlace: false }));
});

test("planBracket pairs byes so no first round match is empty", () => {
  let counter = 0;
  const ids = () => `m${++counter}`;
  // Deterministic "random" that never moves items.
  const noShuffle = () => 0;
  const plan = planBracket(
    [entrant(1), entrant(2), entrant(3), entrant(4), entrant(5)],
    { thirdPlace: true },
    ids,
    noShuffle,
  );
  assert.equal(plan.bracketSize, 8);
  const firstRound = plan.matches.filter((m) => m.stageName === "quarterFinals");
  assert.equal(firstRound.length, 4);
  for (const match of firstRound) {
    assert.ok(match.homeEntryId || match.awayEntryId, "first round match must have a player");
  }
  const withByes = firstRound.filter((m) => !m.homeEntryId || !m.awayEntryId);
  assert.equal(withByes.length, 3);

  const semifinal = plan.matches.filter((m) => m.stageName === "semiFinals");
  assert.equal(semifinal.length, 2);
  for (const match of semifinal) {
    assert.ok(match.homeSourceMatchId);
    assert.ok(match.awaySourceMatchId);
    assert.equal(match.homeSourceKind, "winner");
  }
  const final = plan.matches.find((m) => m.stageName === "final");
  assert.ok(final?.homeSourceMatchId);
  const third = plan.matches.find((m) => m.stageName === "thirdPlace");
  assert.equal(third?.homeSourceKind, "loser");
  assert.equal(third?.awaySourceKind, "loser");
  assert.ok(third?.homeSourceMatchId);
  assert.ok(third?.awaySourceMatchId);
});

test("planBracket preserves every entrant exactly once", () => {
  const entrants = Array.from({ length: 6 }, (_, i) => entrant(i + 1));
  const plan = planBracket(entrants, { thirdPlace: false });
  const inSlots = plan.slots.filter((s): s is DrawEntrant => s !== null);
  assert.equal(inSlots.length, 6);
  assert.deepEqual(
    inSlots.map((e) => e.entryId).sort(),
    entrants.map((e) => e.entryId).sort(),
  );
  const firstRound = plan.matches.filter((m) => m.stageName === "quarterFinals");
  assert.equal(firstRound.length, 4);
});
