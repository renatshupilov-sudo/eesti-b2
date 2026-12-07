import type { AttemptRecord } from './schema';

/** Identity is the exercise, not its revision: editing familiar material does not make it unseen. */
export function splitAttempts(attempts: readonly AttemptRecord[]) {
  const first: AttemptRecord[] = [];
  const repeats: AttemptRecord[] = [];
  const seen = new Set<string>();
  // Stable chronological order also handles imported histories with unsorted dates.
  for (const a of [...attempts].sort((a,b) => Date.parse(a.date) - Date.parse(b.date))) {
    if (a.firstAttempt === false || seen.has(a.exerciseId)) repeats.push(a);
    else first.push(a);
    seen.add(a.exerciseId);
  }
  return { first, repeats };
}

/** Backfill old records without changing scores, dates or order. */
export function classifyAttempts(attempts: readonly AttemptRecord[]): AttemptRecord[] {
  const first = new Set(splitAttempts(attempts).first);
  return attempts.map(a => ({ ...a, firstAttempt: first.has(a) }));
}
