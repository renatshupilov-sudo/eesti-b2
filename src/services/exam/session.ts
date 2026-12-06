import { exercises } from '../content';
import type { Exercise } from '../../types/content';

export const DURATION_MS = 70 * 60 * 1000;
export const SESSION_KEY = 'eesti-b2:exam-reading:v1';
export const FORMATS = ['multiple-choice', 'paragraph-match', 'dropdown', 'sentence-bank'] as const;
export type ExamSession = {
  startedAt: number;
  deadline: number;
  tasks: Exercise[];
  answers: Record<string, string>;
  submittedAt: number | null;
};

export function assemble(pool: Exercise[], previous: readonly string[] = []): Exercise[] {
  return FORMATS.map(type => {
    const candidates = pool.filter(e => e.skill === 'lugemine' && e.level === 'B2' && e.type === type && e.review.status !== 'draft' && e.review.status !== 'rejected');
    const task = candidates.find(e => !previous.includes(e.id)) ?? candidates[0];
    if (!task) throw new Error('Missing published reading format: ' + type);
    return task;
  });
}
export function start(pool: Exercise[], now = Date.now(), previous: readonly string[] = []): ExamSession {
  return { startedAt: now, deadline: now + DURATION_MS, tasks: assemble(pool, previous), answers: {}, submittedAt: null };
}
export function remainingMs(s: ExamSession, now = Date.now()): number {
  return s.submittedAt !== null ? 0 : Math.max(0, s.deadline - now);
}
export function isExpired(s: ExamSession, now = Date.now()): boolean {
  return now >= s.deadline;
}
export function submit(s: ExamSession, now = Date.now()): ExamSession {
  return s.submittedAt !== null ? s : { ...s, submittedAt: Math.min(now, s.deadline) };
}
export function answer(s: ExamSession, key: string, value: string, now = Date.now()): ExamSession {
  if (s.submittedAt !== null) return s;
  if (isExpired(s, now)) return submit(s, now);
  return { ...s, answers: { ...s.answers, [key]: value } };
}
export function save(s: ExamSession, storage: Storage = localStorage): void {
  storage.setItem(SESSION_KEY, JSON.stringify({ ...s, tasks: s.tasks.map(e => e.id) }));
}
export function load(storage: Storage = localStorage, now = Date.now()): ExamSession | null {
  const raw = storage.getItem(SESSION_KEY);
  if (!raw) return null;
  try {
    const stored = JSON.parse(raw) as Omit<ExamSession, 'tasks'> & { tasks: (string | Exercise)[] };
    if (!Array.isArray(stored.tasks)) return null;
    const tasks = stored.tasks.map(t => exercises.find(e => e.id === (typeof t === 'string' ? t : t.id) && e.skill === 'lugemine' && !['draft', 'rejected'].includes(e.review.status)));
    if (tasks.some(t => !t)) return null;
    const s: ExamSession = { ...stored, tasks: tasks as Exercise[] };
    if (s.tasks.some((e, i) => e.type !== FORMATS[i])) return null;
    if (!Number.isFinite(s.startedAt) || s.deadline !== s.startedAt + DURATION_MS || !Array.isArray(s.tasks) || s.tasks.length !== 4 || !s.answers || typeof s.answers !== 'object' || !(s.submittedAt === null || Number.isFinite(s.submittedAt))) return null;
    return isExpired(s, now) ? submit(s, now) : s;
  } catch { return null; }
}
