export interface ReadyCandidate {
  id: string;
  readySince: number | null;
}

/** Stable mix of the lab seed and an id. Lower wins a tie on ready time. */
export function tieBreak(seed: number, id: string): number {
  let hash = seed >>> 0;
  for (let index = 0; index < id.length; index += 1) {
    hash ^= id.charCodeAt(index);
    hash = Math.imul(hash, 0x01000193) >>> 0;
  }
  return hash;
}

/**
 * Longest available: the ready person who has been waiting the longest.
 * An earlier readySince wins. Equal times use the seed, then the id.
 */
export function selectLongestAvailable<T extends ReadyCandidate>(
  ready: readonly T[],
  seed: number,
): T | null {
  if (ready.length === 0) {
    return null;
  }
  const ranked = [...ready].sort((left, right) => {
    const leftSince = left.readySince ?? Number.POSITIVE_INFINITY;
    const rightSince = right.readySince ?? Number.POSITIVE_INFINITY;
    if (leftSince !== rightSince) {
      return leftSince - rightSince;
    }
    const leftTie = tieBreak(seed, left.id);
    const rightTie = tieBreak(seed, right.id);
    if (leftTie !== rightTie) {
      return leftTie - rightTie;
    }
    if (left.id < right.id) {
      return -1;
    }
    if (left.id > right.id) {
      return 1;
    }
    return 0;
  });
  return ranked[0] ?? null;
}

export function compareWaiting(
  left: { priority: "normal" | "priority"; arrivedAt: number; id: string },
  right: { priority: "normal" | "priority"; arrivedAt: number; id: string },
): number {
  const leftRank = left.priority === "priority" ? 0 : 1;
  const rightRank = right.priority === "priority" ? 0 : 1;
  if (leftRank !== rightRank) {
    return leftRank - rightRank;
  }
  if (left.arrivedAt !== right.arrivedAt) {
    return left.arrivedAt - right.arrivedAt;
  }
  if (left.id < right.id) {
    return -1;
  }
  if (left.id > right.id) {
    return 1;
  }
  return 0;
}
