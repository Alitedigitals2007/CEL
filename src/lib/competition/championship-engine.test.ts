import test from "node:test";
import assert from "node:assert/strict";
import { DEFAULT_CHAMPIONSHIP_POINTS } from "@/db/schema/season-config";
import {
  averageScore,
  parsePositionBand,
  pointsForPosition,
  rankOverall,
} from "./championship-engine";

test("parsePositionBand parses single and range labels", () => {
  assert.deepEqual(parsePositionBand("1st"), { min: 1, max: 1 });
  assert.deepEqual(parsePositionBand("4th"), { min: 4, max: 4 });
  assert.deepEqual(parsePositionBand("5th–8th"), { min: 5, max: 8 });
  assert.deepEqual(parsePositionBand("21st-30th"), { min: 21, max: 30 });
  assert.equal(parsePositionBand("invalid"), null);
  assert.equal(parsePositionBand("8th-5th"), null);
});

test("pointsForPosition maps positions through the default scale", () => {
  const scale = DEFAULT_CHAMPIONSHIP_POINTS;
  assert.equal(pointsForPosition(scale, 1), 100);
  assert.equal(pointsForPosition(scale, 2), 90);
  assert.equal(pointsForPosition(scale, 3), 80);
  assert.equal(pointsForPosition(scale, 5), 65);
  assert.equal(pointsForPosition(scale, 5), pointsForPosition(scale, 8));
  assert.equal(pointsForPosition(scale, 999), 0);
});

test("averageScore rounds totals over games entered", () => {
  assert.equal(averageScore(0, 0), 0);
  assert.equal(averageScore(180, 2), 90);
  assert.equal(averageScore(100, 3), 33);
});

test("rankOverall puts eligible rows first and breaks ties deterministically", () => {
  const ranked = rankOverall(
    [
      { participantId: "p3", gamesEntered: 1, totalPoints: 100, titlesWon: 1 },
      { participantId: "p2", gamesEntered: 2, totalPoints: 160, titlesWon: 0 },
      { participantId: "p1", gamesEntered: 2, totalPoints: 160, titlesWon: 1 },
      { participantId: "p4", gamesEntered: 3, totalPoints: 180, titlesWon: 0 },
    ],
    2,
  );
  assert.deepEqual(
    ranked.map((r) => r.participantId),
    ["p1", "p2", "p4", "p3"],
  );
  assert.equal(ranked[0].eligible, true);
  assert.equal(ranked[0].overallScore, 80);
  assert.equal(ranked[3].eligible, false);
  assert.deepEqual(
    ranked.map((r) => r.rank),
    [1, 2, 3, 4],
  );
});
