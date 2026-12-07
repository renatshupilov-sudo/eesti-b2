import { shuffle } from '../../utils/shuffle';

/** Historical exposure is keyed by content ID, not content version. */
export type ExamExposure = { startedAt: number; taskIds: readonly string[] };
export function leastRecentlySeen<T extends { id: string }>(
  candidates: readonly T[], history: readonly ExamExposure[], seed: number,
): T | undefined {
  const last = new Map<string, number>();
  for (const attempt of history) {
    if (!Number.isFinite(attempt.startedAt)) continue;
    for (const id of attempt.taskIds) last.set(id, Math.max(last.get(id) ?? -Infinity, attempt.startedAt));
  }
  // Sorting first makes the seeded tie break independent of registry order.
  const sorted = [...candidates].sort((a,b) => a.id < b.id ? -1 : a.id > b.id ? 1 : 0);
  const shuffled = shuffle(sorted, seed);
  return shuffled.sort((a,b) => {
    const x = last.get(a.id) ?? -Infinity;
    const y = last.get(b.id) ?? -Infinity;
    return x === y ? 0 : x < y ? -1 : 1;
  })[0];
}
export function withPrevious(history: readonly ExamExposure[], previous: readonly string[], now: number): ExamExposure[] {
  return previous.length ? [...history, { startedAt: now, taskIds: previous }] : [...history];
}
