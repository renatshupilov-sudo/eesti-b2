import { evaluateExercise, summarize } from '../../engine/evaluate';
import type { ExamMode, ExamSession } from './session';

const key = (mode: ExamMode) => mode === 'kuulamine' ? 'eesti-b2:exam-listening-history:v1' : 'eesti-b2:exam-reading-history:v1';
export type ExamRecord = { startedAt: number; submittedAt: number; correct: number; total: number };
export function examResults(s: ExamSession) {
  return s.tasks.flatMap(e => evaluateExercise(e, Object.fromEntries(Object.entries(s.answers).filter(([k]) => k.startsWith(e.id + '/')).map(([k,v]) => [k.slice(e.id.length+1),v]))));
}
export function examHistory(mode: ExamMode = 'lugemine'): ExamRecord[] {
  try {
    const rows: unknown = JSON.parse(localStorage.getItem(key(mode)) ?? '[]');
    return Array.isArray(rows) ? rows.filter((r): r is ExamRecord => r && Number.isFinite(r.startedAt) && Number.isFinite(r.submittedAt) && Number.isFinite(r.correct) && Number.isFinite(r.total)) : [];
  } catch { return []; }
}
export function recordExam(s: ExamSession) {
  if (s.submittedAt === null) return;
  const mode = s.mode ?? 'lugemine';
  const history = examHistory(mode);
  if (history.some(r => r.startedAt === s.startedAt)) return;
  const {correct,total} = summarize(examResults(s));
  localStorage.setItem(key(mode), JSON.stringify([...history, {startedAt:s.startedAt,submittedAt:s.submittedAt,correct,total}]));
}
