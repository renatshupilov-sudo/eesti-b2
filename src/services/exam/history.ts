import { evaluateExercise, summarize } from '../../engine/evaluate';
import type { ExamSession } from './session';

const KEY = 'eesti-b2:exam-reading-history:v1';
export type ExamRecord = { startedAt: number; submittedAt: number; correct: number; total: number };
export function examResults(s: ExamSession) {
  return s.tasks.flatMap(e => evaluateExercise(e, Object.fromEntries(Object.entries(s.answers).filter(([k]) => k.startsWith(e.id + '/')).map(([k,v]) => [k.slice(e.id.length+1),v]))));
}
export function examHistory(): ExamRecord[] {
  try {
    const rows: unknown = JSON.parse(localStorage.getItem(KEY) ?? '[]');
    return Array.isArray(rows) ? rows.filter((r): r is ExamRecord => r && Number.isFinite(r.startedAt) && Number.isFinite(r.submittedAt) && Number.isFinite(r.correct) && Number.isFinite(r.total)) : [];
  } catch { return []; }
}
export function recordExam(s: ExamSession) {
  if (s.submittedAt === null) return;
  const history = examHistory();
  if (history.some(r => r.startedAt === s.startedAt)) return;
  const {correct,total} = summarize(examResults(s));
  localStorage.setItem(KEY, JSON.stringify([...history, {startedAt:s.startedAt,submittedAt:s.submittedAt,correct,total}]));
}
