/* -------------------------------------------------------------------------- */
/*  Pure championship scoring helpers (no database access)                    */
/* -------------------------------------------------------------------------- */

export interface ChampionshipPointBand {
  position: string;
  points: number;
}

export interface PositionRange {
  min: number;
  max: number;
}

/** Parse labels like "1st", "4th", "5th–8th" or "21st-30th" into a range. */
export function parsePositionBand(label: string): PositionRange | null {
  const cleaned = label.trim().replace(/[–—−]/g, "-");
  const match = cleaned.match(/^(\d+)(?:st|nd|rd|th)?(?:\s*-\s*(\d+)(?:st|nd|rd|th)?)?$/i);
  if (!match) return null;
  const min = Number(match[1]);
  const max = match[2] ? Number(match[2]) : min;
  if (!Number.isFinite(min) || !Number.isFinite(max) || min < 1 || max < min) return null;
  return { min, max };
}

export function pointsForPosition(scale: ChampionshipPointBand[], position: number): number {
  for (const band of scale) {
    const range = parsePositionBand(band.position);
    if (range && position >= range.min && position <= range.max) return band.points;
  }
  return 0;
}

/** Overall Score = total championship points / games entered (rounded). */
export function averageScore(totalPoints: number, gamesEntered: number): number {
  if (gamesEntered <= 0) return 0;
  return Math.round(totalPoints / gamesEntered);
}

export interface OverallRowInput {
  participantId: string;
  gamesEntered: number;
  totalPoints: number;
  titlesWon: number;
}

export interface RankedOverallRow extends OverallRowInput {
  overallScore: number;
  eligible: boolean;
  rank: number;
}

export function rankOverall(rows: OverallRowInput[], minGamesForOverall: number): RankedOverallRow[] {
  const enriched = rows.map((row) => ({
    ...row,
    overallScore: averageScore(row.totalPoints, row.gamesEntered),
    eligible: row.gamesEntered >= minGamesForOverall,
  }));
  enriched.sort((a, b) => {
    if (a.eligible !== b.eligible) return a.eligible ? -1 : 1;
    if (b.overallScore !== a.overallScore) return b.overallScore - a.overallScore;
    if (b.gamesEntered !== a.gamesEntered) return b.gamesEntered - a.gamesEntered;
    if (b.titlesWon !== a.titlesWon) return b.titlesWon - a.titlesWon;
    if (b.totalPoints !== a.totalPoints) return b.totalPoints - a.totalPoints;
    return a.participantId.localeCompare(b.participantId);
  });
  return enriched.map((row, index) => ({ ...row, rank: index + 1 }));
}
