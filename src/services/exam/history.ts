import { evaluateExercise, summarize } from '../../engine/evaluate';
import type { ExamMode, ExamSession } from './session';

const key = (mode: ExamMode) => mode === 'kuulamine' ? 'eesti-b2:exam-listening-history:v1' : 'eesti-b2:exam-reading-history:v1';
export type ExamRecord = { startedAt: number; submittedAt: number; correct: number; total: number; taskIds?: string[] };
export function examResults(s: ExamSession) {
  return s.tasks.flatMap(e => evaluateExercise(e, Object.fromEntries(Object.entries(s.answers).filter(([k]) => k.startsWith(e.id + '/')).map(([k,v]) => [k.slice(e.id.length+1),v]))));
}
export function examHistory(mode: ExamMode = 'lugemine', storage: Storage = localStorage): ExamRecord[] {
  try {
    const rows: unknown = JSON.parse(storage.getItem(key(mode)) ?? '[]');
    return Array.isArray(rows) ? rows.filter((r): r is ExamRecord => r && Number.isFinite(r.startedAt) && Number.isFinite(r.submittedAt) && Number.isFinite(r.correct) && Number.isFinite(r.total) && (r.taskIds === undefined || (Array.isArray(r.taskIds) && r.taskIds.every((id: unknown) => typeof id === 'string')))) : [];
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
