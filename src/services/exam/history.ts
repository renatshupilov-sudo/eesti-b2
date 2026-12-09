import { z } from 'zod';
import { evaluateExercise, summarize } from '../../engine/evaluate';
import type { ExamMode, ExamSession } from './session';

const key = (mode: ExamMode) => mode === 'kuulamine' ? 'eesti-b2:exam-listening-history:v1' : 'eesti-b2:exam-reading-history:v1';
// Use the same validation for local history and backup import.
const timestamp = z.number().finite().nonnegative().max(8.64e15);
const count = z.number().int().nonnegative();
export const examRecordSchema = z.object({
  startedAt: timestamp,
  submittedAt: timestamp,
  correct: count,
  total: count,
  taskIds: z.array(z.string().regex(/^[a-z0-9]+(-[a-z0-9]+)*$/)).length(4).optional(),
}).refine(r => r.submittedAt >= r.startedAt && r.correct <= r.total);
export type ExamRecord = z.infer<typeof examRecordSchema>;
export function examResults(s: ExamSession) {
  return s.tasks.flatMap(e => evaluateExercise(e, Object.fromEntries(Object.entries(s.answers).filter(([k]) => k.startsWith(e.id + '/')).map(([k,v]) => [k.slice(e.id.length+1),v]))));
}
export function examHistory(mode: ExamMode = 'lugemine', storage: Storage = localStorage): ExamRecord[] {
  try {
    const rows: unknown = JSON.parse(storage.getItem(key(mode)) ?? '[]');
    if (!Array.isArray(rows)) return [];
    return rows.flatMap(row => {
      const parsed = examRecordSchema.safeParse(row);
      return parsed.success ? [parsed.data] : [];
    });
  } catch { return []; }
}
export function recordExam(s: ExamSession, storage: Storage = localStorage) {
  if (s.submittedAt === null) return;
  const mode = s.mode ?? 'lugemine';
  const history = examHistory(mode, storage);
  const existing = history.find(r => r.startedAt === s.startedAt);
  if (existing?.taskIds) return;
  if (existing) {
    storage.setItem(key(mode), JSON.stringify(history.map(r => r === existing ? { ...r, taskIds: s.tasks.map(e => e.id) } : r)));
    return;
  }
  const {correct,total} = summarize(examResults(s));
  storage.setItem(key(mode), JSON.stringify([...history, {startedAt:s.startedAt,submittedAt:s.submittedAt,correct,total,taskIds:s.tasks.map(e=>e.id)}]));
}
