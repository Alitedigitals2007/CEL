import { randomInt, randomUUID } from "node:crypto";

/* -------------------------------------------------------------------------- */
/*  Pure bracket / qualification helpers (no database access)                 */
/* -------------------------------------------------------------------------- */

export type QualificationRule = "auto" | "top2" | "top4";

export interface StandingEntry {
  participantId: string;
  entryId: string;
  groupId: string;
  groupName: string;
  points: number;
  scoreDiff: number;
  won: number;
  fullName?: string;
}

export interface GroupStandings {
  groupId: string;
  groupName: string;
  standings: StandingEntry[];
}

/** Initial qualification rule: top 2 for 20–24 entries, top 4 for 25–30. */
export function qualificationCount(rule: QualificationRule, totalParticipants: number): number {
  if (rule === "top2") return 2;
  if (rule === "top4") return 4;
  return totalParticipants >= 25 ? 4 : 2;
}

export function compareStandings(a: StandingEntry, b: StandingEntry): number {
  if (b.points !== a.points) return b.points - a.points;
  if (b.scoreDiff !== a.scoreDiff) return b.scoreDiff - a.scoreDiff;
  if (b.won !== a.won) return b.won - a.won;
  const nameCompare = (a.fullName ?? "").localeCompare(b.fullName ?? "");
  if (nameCompare !== 0) return nameCompare;
  return a.entryId.localeCompare(b.entryId);
}

/**
 * Select qualifiers from each group using the standings order.
 * `rule` "auto" is evaluated against the total number of participants in the game.
 */
export function selectQualifiersFromStandings(
  groups: GroupStandings[],
  rule: QualificationRule,
): Map<string, StandingEntry[]> {
  const totalParticipants = groups.reduce((sum, group) => sum + group.standings.length, 0);
  const perGroup = qualificationCount(rule, totalParticipants);
  const result = new Map<string, StandingEntry[]>();
  for (const group of groups) {
    const sorted = [...group.standings].sort(compareStandings);
    result.set(group.groupId, sorted.slice(0, Math.min(perGroup, sorted.length)));
  }
  return result;
}

export function nextPowerOfTwo(n: number): number {
  if (n <= 2) return 2;
  let size = 2;
  while (size < n) size *= 2;
  return size;
}

export type BracketRoundName =
  | "roundOf64"
  | "roundOf32"
  | "roundOf16"
  | "quarterFinals"
  | "semiFinals"
  | "final";

export interface StageSpec {
  name: BracketRoundName | "thirdPlace";
  stageOrder: number;
  /** Number of matches in the stage. */
  matchCount: number;
  /** Index of the main bracket round (null for third-place). */
  roundIndex: number | null;
  /** True for third place (semifinal losers). */
  isThirdPlace: boolean;
}

function mainRoundNames(bracketSize: number): BracketRoundName[] {
  const rounds = Math.max(1, Math.log2(bracketSize));
  const names: BracketRoundName[] = [];
  for (let r = rounds - 1; r >= 0; r--) {
    const players = 2 ** (r + 1);
    if (players === 2) names.push("final");
    else if (players === 4) names.push("semiFinals");
    else if (players === 8) names.push("quarterFinals");
    else names.push(`roundOf${players}` as BracketRoundName);
  }
  return names;
}

export function buildStageSpecs(
  qualifiedCount: number,
  options: { thirdPlace: boolean },
): { bracketSize: number; stages: StageSpec[] } {
  if (qualifiedCount < 2) {
    throw new Error("At least 2 qualified participants are required to generate a bracket.");
  }
  const bracketSize = nextPowerOfTwo(qualifiedCount);
  const names = mainRoundNames(bracketSize);
  const stages: StageSpec[] = names.map((name, index) => ({
    name,
    stageOrder: index,
    matchCount: bracketSize / 2 ** (index + 1),
    roundIndex: index,
    isThirdPlace: false,
  }));
  if (options.thirdPlace && bracketSize >= 4) {
    stages.push({
      name: "thirdPlace",
      stageOrder: stages.length,
      matchCount: 1,
      roundIndex: null,
      isThirdPlace: true,
    });
  }
  return { bracketSize, stages };
}

export interface DrawEntrant {
  entryId: string;
  participantId: string;
  groupId: string;
  groupName: string;
}

export type SourceKind = "winner" | "loser";

export interface PlannedMatch {
  id: string;
  stageName: StageSpec["name"];
  stageOrder: number;
  bracketPosition: number;
  homeEntryId: string | null;
  awayEntryId: string | null;
  homeSourceMatchId: string | null;
  awaySourceMatchId: string | null;
  homeSourceKind: SourceKind | null;
  awaySourceKind: SourceKind | null;
}

export interface BracketPlan {
  bracketSize: number;
  stages: StageSpec[];
  /** Shuffled end-to-end draw order (slot -> entrant or null). */
  slots: Array<DrawEntrant | null>;
  matches: PlannedMatch[];
}

export function shuffleInPlace<T>(items: T[], randomIndex: (maxExclusive: number) => number): T[] {
  for (let i = items.length - 1; i > 0; i--) {
    const j = randomIndex(i + 1);
    [items[i], items[j]] = [items[j], items[i]];
  }
  return items;
}

/**
 * Build the complete single-elimination bracket for a random draw.
 * First-round slots (including byes) are shuffled completely at random.
 */
export function planBracket(
  entrants: DrawEntrant[],
  options: { thirdPlace: boolean },
  makeId: () => string = () => randomUUID(),
  randomIndex: (maxExclusive: number) => number = (max) => randomInt(max),
): BracketPlan {
  const { bracketSize, stages } = buildStageSpecs(entrants.length, options);

  // Byes are paired with players so no first-round match is ever empty,
  // then all pairings are shuffled so the draw stays completely random.
  const shuffledEntrants = shuffleInPlace([...entrants], randomIndex);
  const firstRoundCount = bracketSize / 2;
  const byeCount = bracketSize - entrants.length;
  const pairs: Array<{ home: DrawEntrant | null; away: DrawEntrant | null }> = [];
  let cursor = 0;
  for (let index = 0; index < firstRoundCount; index++) {
    if (index < byeCount) {
      pairs.push({ home: shuffledEntrants[cursor++] ?? null, away: null });
    } else {
      pairs.push({
        home: shuffledEntrants[cursor++] ?? null,
        away: shuffledEntrants[cursor++] ?? null,
      });
    }
  }
  shuffleInPlace(pairs, randomIndex);
  const slots: Array<DrawEntrant | null> = pairs.flatMap((pair) => [pair.home, pair.away]);

  const matches: PlannedMatch[] = [];
  const stageMatches = new Map<number, PlannedMatch[]>();

  for (const stage of stages) {
    const created: PlannedMatch[] = [];
    if (stage.isThirdPlace) {
      const semiStageIndex = stages.findIndex((s) => s.name === "semiFinals");
      const semis = semiStageIndex >= 0 ? stageMatches.get(semiStageIndex) ?? [] : [];
      if (semis.length < 2) continue;
      const match: PlannedMatch = {
        id: makeId(),
        stageName: stage.name,
        stageOrder: stage.stageOrder,
        bracketPosition: 1,
        homeEntryId: null,
        awayEntryId: null,
        homeSourceMatchId: semis[0].id,
        awaySourceMatchId: semis[1].id,
        homeSourceKind: "loser",
        awaySourceKind: "loser",
      };
      matches.push(match);
      created.push(match);
      stageMatches.set(stage.stageOrder, created);
      continue;
    }

    const roundIndex = stage.roundIndex ?? 0;
    const previous = roundIndex > 0 ? stageMatches.get(stage.stageOrder - 1) ?? [] : [];
    for (let position = 1; position <= stage.matchCount; position++) {
      let homeEntryId: string | null = null;
      let awayEntryId: string | null = null;
      let homeSourceMatchId: string | null = null;
      let awaySourceMatchId: string | null = null;
      if (roundIndex === 0) {
        homeEntryId = pairs[position - 1]?.home?.entryId ?? null;
        awayEntryId = pairs[position - 1]?.away?.entryId ?? null;
      } else {
        homeSourceMatchId = previous[(position - 1) * 2]?.id ?? null;
        awaySourceMatchId = previous[(position - 1) * 2 + 1]?.id ?? null;
      }
      const match: PlannedMatch = {
        id: makeId(),
        stageName: stage.name,
        stageOrder: stage.stageOrder,
        bracketPosition: position,
        homeEntryId,
        awayEntryId,
        homeSourceMatchId,
        awaySourceMatchId,
        homeSourceKind: homeSourceMatchId ? "winner" : null,
        awaySourceKind: awaySourceMatchId ? "winner" : null,
      };
      matches.push(match);
      created.push(match);
    }
    stageMatches.set(stage.stageOrder, created);
  }

  return { bracketSize, stages, slots, matches };
}
