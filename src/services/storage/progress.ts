import { topicScores } from './topicScores';
import { updateDelayedChecks } from './delayedChecks';
import { exercises } from '../content';
import { splitAttempts } from './firstAttempts';
import type { Exercise } from '../../types/content';
import type { SlotResult } from '../../engine/evaluate';
import { summarize } from '../../engine/evaluate';
import { mistakeId, type AttemptRecord, type MistakeRecord, type StoredState } from './schema';
import { MAX_ATTEMPTS } from './storage';

export { mistakeId };

/**
 * Records one checked attempt: appends to history and updates Minu vead.
 * - an incorrect slot creates or updates a mistake record;
 * - a later check of a known mistake updates its lastResult (so improvement is visible);
 * - correct answers that were never wrong create nothing.
 */
export function recordAttempt(
  state: StoredState,
  exercise: Exercise,
  results: readonly SlotResult[],
  now: Date = new Date(),
  checkTopic?: string,
): StoredState {
  const date = now.toISOString();
  const s = summarize(results);
  const firstAttempts = state.firstAttempts ?? splitAttempts(state.attempts).first;
  const firstAttempt = !firstAttempts.some(a => a.exerciseId === exercise.id) && !state.attempts.some(a => a.exerciseId === exercise.id);
  const attempt: AttemptRecord = {
    firstAttempt,
    exerciseId: exercise.id,
    exerciseVersion: exercise.version,
    exerciseType: exercise.type,
    skill: exercise.skill,
    grammar: exercise.grammar,
    topicScores: topicScores(exercise, results),
    topic: exercise.topic,
    date,
    total: s.total,
    correct: s.correct,
    incorrect: s.incorrect,
    unanswered: s.unanswered,
    ...(s.unverified ? { unverified: s.unverified } : {}),
  };

  const mistakes: Record<string, MistakeRecord> = Object.assign(Object.create(null), state.mistakes);
  for (const r of results) {
    const id = mistakeId(exercise.id, r.key);
    const existing = mistakes[id];
    if (r.status === 'incorrect') {
      mistakes[id] = {
        id,
        exerciseId: exercise.id,
        exerciseType: exercise.type,
        exerciseVersion: exercise.version,
        skill: exercise.skill,
        slotKey: r.key,
        context: r.context,
        given: r.given ?? '',
        expected: r.expected,
        grammar: r.grammar ?? exercise.grammar,
        topic: exercise.topic,
        firstWrongAt: existing?.firstWrongAt ?? date,
        lastWrongAt: date,
        attempts: (existing?.attempts ?? 0) + 1,
        wrongCount: (existing?.wrongCount ?? 0) + 1,
        lastResult: 'incorrect',
        lastCheckedAt: date,
      };
    } else if (existing && r.status === 'correct') {
      // Answered correctly: the slot was reassessed against the current version,
      // so the record now reflects that version.
      mistakes[id] = {
        ...existing,
        exerciseVersion: exercise.version,
        expected: r.expected,
        grammar: r.grammar ?? exercise.grammar,
        context: r.context,
        attempts: existing.attempts + 1,
        lastResult: 'correct',
        lastCheckedAt: date,
      };
    } else if (existing && r.status === 'unanswered') {
      // Left blank: nothing was reassessed. Keep the version, expected answer and
      // context of the recorded mistake, so an outdated record stays visibly outdated.
      mistakes[id] = {
        ...existing,
        attempts: existing.attempts + 1,
        lastResult: 'unanswered',
        lastCheckedAt: date,
      };
    }
    // Unverified answers do not create or resolve mistakes and do not alter existing records.
  }

  const delayedChecks = updateDelayedChecks(state.delayedChecks ?? {}, exercise, results, now.getTime(), checkTopic, exercises, firstAttempts.map(a => a.exerciseId));
  return { ...state, delayedChecks, firstAttempts: firstAttempt ? [...firstAttempts, attempt] : firstAttempts, attempts: [...state.attempts, attempt].slice(-MAX_ATTEMPTS), mistakes };
}

/** True when the exercise was edited after this mistake was recorded (or the version is unknown). */
export function isOutdated(m: MistakeRecord, currentVersion: number | undefined): boolean {
  return currentVersion !== undefined && m.exerciseVersion !== currentVersion;
}

export function isResolved(m: MistakeRecord): boolean {
  return m.lastResult === 'correct';
}

export function resetProgress(state: StoredState): StoredState {
  return { ...state, attempts: [], firstAttempts: [], mistakes: {}, delayedChecks: {} };
}
