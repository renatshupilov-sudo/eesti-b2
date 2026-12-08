import { isExpired, submit } from './deadline';
export { isExpired, remainingMs, submit } from './deadline';
import { exercises } from '../content';
import type { Exercise } from '../../types/content';
import { leastRecentlySeen, withPrevious, type ExamExposure } from './rotation';

export const DURATION_MS = 70 * 60 * 1000;
export type ExamMode = 'lugemine' | 'kuulamine';
export const LISTENING_DURATION_MS = 40 * 60 * 1000;
export const duration = (mode: ExamMode) => mode === 'lugemine' ? DURATION_MS : LISTENING_DURATION_MS;
export const SESSION_KEY = 'eesti-b2:exam-reading:v1';
export const sessionKey = (mode: ExamMode = 'lugemine') => mode === 'kuulamine' ? 'eesti-b2:exam-listening:v1' : SESSION_KEY;

// A deterministic non-cryptographic change detector, not an integrity/security check.
// Sort object keys so formatting or property ordering alone does not invalidate a session.
function canonical(value: unknown): string {
  if (Array.isArray(value)) return '[' + value.map(canonical).join(',') + ']';
  if (value !== null && typeof value === 'object') {
    const o = value as Record<string, unknown>;
    return '{' + Object.keys(o).filter(k => o[k] !== undefined).sort().map(k => JSON.stringify(k) + ':' + canonical(o[k])).join(',') + '}';
  }
  return JSON.stringify(value) ?? 'null';
}
function taskRevision(e: Exercise): string {
  // Reviewer metadata can change without altering the task a learner sees.
  const text = canonical({ ...e, review: undefined,
    synthAudio: e.synthAudio ? { ...e.synthAudio, listenedBy: undefined,
      listenedAt: undefined, listenedAudioSha256: undefined } : undefined,
  });
  let hash = 2166136261;
  for (let i = 0; i < text.length; i++) hash = Math.imul(hash ^ text.charCodeAt(i), 16777619);
  return `${e.version}:${text.length}:${(hash >>> 0).toString(16)}`;
}
export const FORMATS = ['multiple-choice', 'paragraph-match', 'dropdown', 'sentence-bank'] as const;
export const LISTENING_FORMATS = ['multiple-choice', 'multiple-choice', 'fill-gaps', 'true-false'] as const;
export type ExamSession = {
  mode?: ExamMode;
  startedAt: number;
  deadline: number;
  tasks: Exercise[];
  /** Optional for legacy sessions; present on newly saved attempts. */
  taskRevisions?: string[];
  answers: Record<string, string>;
  submittedAt: number | null;
};

/** Strict supported reading blueprint. Practice-only material never enters an exam. */
export function eligibleReading(e: Exercise, index: number): boolean {
  if (e.skill !== 'lugemine' || e.level !== 'B2' || ['draft','rejected'].includes(e.review.status) || e.type !== FORMATS[index]) return false;
  switch (e.type) {
    case 'multiple-choice': return !!e.passage && e.items.length === 7 && e.items.every(i => i.options.length === 3);
    case 'paragraph-match': {
      const statements = e.items.flatMap(i => i.statements);
      return e.passage?.paragraphs.length === 6 && statements.length === 8 && statements.every(s => s.paragraph >= 1 && s.paragraph <= 6);
    }
    case 'dropdown': {
      const gaps = e.items.flatMap(i => i.gaps);
      return gaps.length === 12 && gaps.every(g => (g.options?.length ?? 0) === 4 && g.answers.length === 1);
    }
    case 'sentence-bank': return e.items.length === 1 && e.items.every(i => i.gaps.length === 8 && i.sentences.length === 9 && new Set(i.gaps.map(g => g.answer)).size === 8);
    default: return false;
  }
}
export function assemble(pool: Exercise[], previous: readonly string[] = [], mode: ExamMode = 'lugemine', history: readonly ExamExposure[] = [], seed = 0): Exercise[] {
  const formats = mode === 'lugemine' ? FORMATS : LISTENING_FORMATS;
  return formats.map((type, index) => {
    const candidates = pool.filter(e => e.skill === mode && e.level === 'B2' && e.type === type && e.review.status !== 'draft' && e.review.status !== 'rejected');
    const eligible = mode === 'kuulamine' ? candidates.filter(e => e.synthAudio && (index === 0 ? e.id.startsWith('b2-luhitekstid-') : index === 1 ? e.id.startsWith('b2-intervjuu-') : true)) : candidates.filter(e => eligibleReading(e, index));
    const task = leastRecentlySeen(eligible, withPrevious(history, previous, latestExposure(history)), seed + index);
    if (!task) throw new Error('Missing published ' + mode + ' format: ' + type);
    return task;
  });
}
function latestExposure(history: readonly ExamExposure[]): number {
  return history.reduce((max, row) => Math.max(max, row.startedAt), 0);
}
export function start(pool: Exercise[], now = Date.now(), previous: readonly string[] = [], mode: ExamMode = 'lugemine', history: readonly ExamExposure[] = [], seed = now % 2147483647): ExamSession {
  return { mode, startedAt: now, deadline: now + duration(mode), tasks: assemble(pool, previous, mode, history, seed), answers: {}, submittedAt: null };
}
export function answer(s: ExamSession, key: string, value: string, now = Date.now()): ExamSession {
  if (s.submittedAt !== null) return s;
  if (isExpired(s, now)) return submit(s, now);
  return { ...s, answers: { ...s.answers, [key]: value } };
}
export function save(s: ExamSession, storage: Storage = localStorage): void {
  storage.setItem(sessionKey(s.mode), JSON.stringify({ ...s, tasks: s.tasks.map(e => e.id), taskRevisions: s.tasks.map(taskRevision) }));
}
export function load(storage: Storage = localStorage, now = Date.now(), mode: ExamMode = 'lugemine', pool: Exercise[] = exercises): ExamSession | null {
  const raw = storage.getItem(sessionKey(mode));
  if (!raw) return null;
  try {
    const stored = JSON.parse(raw) as Omit<ExamSession, 'tasks'> & { tasks: (string | Exercise)[] };
    if (!stored || typeof stored !== 'object' || Array.isArray(stored) ||
        (stored.mode !== undefined && stored.mode !== mode) ||
        !Array.isArray(stored.tasks) || stored.tasks.length !== 4 ||
        !Number.isFinite(stored.startedAt) || stored.startedAt < 0 ||
        !Number.isFinite(stored.deadline) || stored.deadline !== stored.startedAt + duration(mode) ||
        !stored.answers || typeof stored.answers !== 'object' || Array.isArray(stored.answers) ||
        Object.values(stored.answers).some(value => typeof value !== 'string') ||
        !(stored.submittedAt === null || (Number.isFinite(stored.submittedAt) &&
          stored.submittedAt >= stored.startedAt && stored.submittedAt <= stored.deadline))) return null;
    const tasks = stored.tasks.map(t => pool.find(e => e.id === (typeof t === 'string' ? t : t.id) && e.skill === mode && e.level === 'B2' && !['draft', 'rejected'].includes(e.review.status)));
    if (tasks.some(t => !t)) return null;
    if (stored.taskRevisions !== undefined && (!Array.isArray(stored.taskRevisions) || stored.taskRevisions.length !== tasks.length ||
        tasks.some((task, i) => stored.taskRevisions![i] !== taskRevision(task!)))) return null;
    const s: ExamSession = { ...stored, mode, tasks: tasks as Exercise[] };
    if (mode === 'lugemine' && s.tasks.some((e,i) => !eligibleReading(e,i))) return null;
    if (s.tasks.some((e, i) => e.type !== (mode === 'lugemine' ? FORMATS : LISTENING_FORMATS)[i] || (mode === 'kuulamine' && (!e.synthAudio || (i === 0 && !e.id.startsWith('b2-luhitekstid-')) || (i === 1 && !e.id.startsWith('b2-intervjuu-')))))) return null;
    return isExpired(s, now) ? submit(s, now) : s;
  } catch { return null; }
}

/** Before replacing an unreadable or outdated attempt, keep its exact raw bytes in
 * the existing recovery namespace. If storage is full, throw before overwriting. */
export function preserveUnrestorableSession(storage: Storage, mode: ExamMode, recoveryPrefix: string): void {
  const key = sessionKey(mode);
  const raw = storage.getItem(key);
  if (raw === null) return;
  const prefix = recoveryPrefix + ':exam-' + mode;
  let dest = prefix;
  let n = 1;
  while (storage.getItem(dest) !== null && storage.getItem(dest) !== raw) dest = prefix + ':' + n++;
  if (storage.getItem(dest) !== raw) storage.setItem(dest, raw);
}
