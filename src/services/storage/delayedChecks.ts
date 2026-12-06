import { exerciseHasTopic } from './topicScores';
import { z } from 'zod';
import type { Exercise } from '../../types/content';
import type { SlotResult } from '../../engine/evaluate';
import type { MistakeRecord } from './schema';

export const INTERVALS = [1, 3, 7, 14, 30] as const;
const DAY = 86_400_000;
const rowSchema = z.object({
  topic: z.string().min(1),
  lastExerciseId: z.string().min(1),
  stage: z.number().int().min(0).max(INTERVALS.length - 1),
  dueAt: z.number().finite(),
  updatedAt: z.number().finite(),
  completed: z.boolean(),
});
export type DelayedCheck = z.infer<typeof rowSchema>;
export type DelayedChecks = Record<string, DelayedCheck>;

export function sanitizeDelayedChecks(raw: unknown): DelayedChecks {
  const out: DelayedChecks = Object.create(null);
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return out;
  for (const [key, value] of Object.entries(raw)) {
    const row = rowSchema.safeParse(value);
    if (row.success && row.data.topic === key && row.data.dueAt >= row.data.updatedAt) out[key] = row.data;
  }
  return out;
}
function initial(topic: string, id: string, now: number): DelayedCheck {
  return { topic, lastExerciseId: id, stage: 0, updatedAt: now, dueAt: now + DAY, completed: false };
}
/** Legacy open errors seed one check per grammar topic, from the latest actual error. */
export function seedDelayedChecks(mistakes: readonly MistakeRecord[]): DelayedChecks {
  const out: DelayedChecks = Object.create(null);
  for (const m of mistakes) {
    if (m.lastResult === 'correct') continue;
    const time = Date.parse(m.lastWrongAt);
    if (!Number.isFinite(time)) continue;
    for (const topic of m.grammar) {
      if (!out[topic] || out[topic]!.updatedAt < time) out[topic] = initial(topic, m.exerciseId, time);
    }
  }
  return out;
}
export function selectCheck(row: DelayedCheck, pool: readonly Exercise[], tried: readonly string[] = []) {
  const candidates = pool.filter(e => exerciseHasTopic(e, row.topic) && e.review.status !== 'draft' && e.review.status !== 'rejected')
    .sort((a,b) => a.id.localeCompare(b.id));
  const alternatives = candidates.filter(e => e.id !== row.lastExerciseId);
  const exercise = alternatives.find(e => !tried.includes(e.id)) ?? alternatives[0] ?? candidates[0];
  return exercise ? { exercise, fallback: exercise.id === row.lastExerciseId } : null;
}
export function updateDelayedChecks(
  current: DelayedChecks, exercise: Exercise, results: readonly SlotResult[], now: number,
  checkTopic?: string, pool: readonly Exercise[] = [], tried: readonly string[] = [],
): DelayedChecks {
  const next: DelayedChecks = Object.assign(Object.create(null), current);
  const wrongTopics = new Set(results.filter(r => r.status === 'incorrect').flatMap(r => r.grammar ?? exercise.grammar));
  const target = results.filter(r => checkTopic && (r.grammar ?? exercise.grammar).includes(checkTopic));
  const success = target.length > 0 && target.every(r => r.status === 'correct');
  const row = checkTopic ? current[checkTopic] : undefined;
  const selection = row ? selectCheck(row, pool, tried) : null;
  const valid = row && !row.completed && row.dueAt <= now && selection?.exercise.id === exercise.id;
  // Only an explicitly launched, due check can advance the ladder. Blank or unverified
  // responses cannot demonstrate success and leave the due check pending.
  if (valid && row && success) {
    const completed = row.stage === INTERVALS.length - 1;
    const stage = completed ? row.stage : row.stage + 1;
    next[row.topic] = { ...row, stage, completed, lastExerciseId: exercise.id, updatedAt: now,
      dueAt: completed ? now : now + INTERVALS[stage]! * DAY };
  }
  for (const topic of wrongTopics) next[topic] = initial(topic, exercise.id, now);
  return next;
}
