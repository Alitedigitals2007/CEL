/** Pure helpers for the competition engine: group allocation and round-robin
 *  fixture generation. No database access here so they can be unit tested.
 */

export interface AllocationParticipant {
  id: string;
  /** Stable ordering key, e.g. gamingUsername. */
  orderKey: string;
}

export interface AllocationResult {
  /** groupId -> participant ids */
  assignment: Map<string, string[]>;
  groupCount: number;
}

/** Snake allocation: distribute participants across groups so that the
 *  per-group totals differ by at most one, with random ordering. */
export function allocateParticipantsSnake(
  participants: AllocationParticipant[],
  groupCount: number,
): AllocationResult {
  if (groupCount < 1) {
    throw new Error("groupCount must be >= 1");
  }
  const shuffled = [...participants];
  // Fisher-Yates shuffle
  for (let i = shuffled.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [shuffled[i], shuffled[j]] = [shuffled[j], shuffled[i]];
  }
  // Balanced base distribution via modulo (first groups get extra when remainder)
  const assignment = new Map<string, string[]>();
  const groupIds = Array.from({ length: groupCount }, (_, i) => `group-${i}`);
  for (const gid of groupIds) assignment.set(gid, []);
  shuffled.forEach((p, i) => {
    const gid = groupIds[i % groupCount];
    assignment.get(gid)!.push(p.id);
  });
  // Distribute the remainder by adding one to the first `remainder` groups
  // (already handled by modulo ordering: first groups get extra).
  return { assignment, groupCount };
}

export interface RoundRobinMatch {
  homeIndex: number;
  awayIndex: number;
}

/** Generate round-robin matches for n players. Returns n*(n-1)/2 matches. */
export function roundRobinMatches(n: number): RoundRobinMatch[] {
  if (n < 2) return [];
  const size = n % 2 === 0 ? n : n + 1;
  const arr: number[] = Array.from({ length: size }, (_, i) => i);
  const matches: RoundRobinMatch[] = [];
  for (let round = 0; round < size - 1; round++) {
    for (let i = 0; i < size / 2; i++) {
      const home = arr[i];
      const away = arr[size - 1 - i];
      if (home >= n || away >= n) continue;
      matches.push({ homeIndex: home, awayIndex: away });
    }
    // rotate: keep arr[0] fixed and move last to index 1
    const last = arr.pop();
    arr.splice(1, 0, last!);
  }
  return matches;
}
