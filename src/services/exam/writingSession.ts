import { z } from 'zod';
import { getWritingTask, writingTasks, writingTaskSchema, countWords, type WritingTask } from '../content/writingTasks';
import { leastRecentlySeen, withPrevious, type ExamExposure } from './rotation';
import { isExpired, remainingMs, submit } from './deadline';

export const WRITING_DURATION_MS = 80 * 60 * 1000;
export const WRITING_SESSION_KEY = 'eesti-b2:exam-writing:v1';
export const WRITING_HISTORY_KEY = 'eesti-b2:exam-writing-history:v1';
export type WritingSession = {
  startedAt: number;
  deadline: number;
  submittedAt: number | null;
  taskIds: string[];
  /** Exact schema-normalized task descriptions for new attempts; absent on legacy saves. */
  taskRevisions?: string[];
  drafts: Record<string, string>;
};
// Shared with backup import so the same history record is valid on both paths.
const historyTimestamp = z.number().finite().nonnegative().max(8.64e15);
export const writingRecordSchema = z.object({
  startedAt: historyTimestamp,
  submittedAt: historyTimestamp,
  tasks: z.array(z.object({
    id: z.string().regex(/^[a-z0-9]+(-[a-z0-9]+)*$/),
    words: z.number().int().nonnegative(),
  })),
}).refine(r => r.submittedAt >= r.startedAt);
export type WritingRecord = z.infer<typeof writingRecordSchema>;

const writingKinds = [
  ['poolametlik-kiri', 'mitteametlik-kiri'],
  ['kokkuvote-arvamus', 'arutlev-tekst'],
] as const;
function eligibleWriting(kind: string, index: number): boolean {
  return (writingKinds[index] as readonly string[] | undefined)?.includes(kind) ?? false;
}
// Writing tasks are small: store exact normalized content rather than a lossy hash.
function revision(task: WritingTask): string {
  // Review notes are not learner-visible task content.
  return JSON.stringify({ ...writingTaskSchema.parse(task), note: undefined, status: undefined });
}
export function startWriting(now = Date.now(), previous: readonly string[] = [], history: readonly ExamExposure[] = [], seed = now % 2147483647): WritingSession {
  const exposures = withPrevious(history, previous, now);
  const taskIds = writingKinds.map((_, index) => {
    const pool = writingTasks.filter(t => eligibleWriting(t.kind, index) && t.level === 'B2');
    const task = leastRecentlySeen(pool, exposures, seed + index);
    if (!task) throw new Error('Missing writing task: ' + (index + 1));
    return task.id;
  });
  return { startedAt: now, deadline: now + WRITING_DURATION_MS, submittedAt: null, taskIds, taskRevisions: taskIds.map(id => revision(getWritingTask(id)!)), drafts: {} };
}
export function updateDraft(s: WritingSession, id: string, value: string, now = Date.now()): WritingSession {
  if (s.submittedAt !== null) return s;
  if (isExpired(s, now)) return submit(s, now);
  if (!s.taskIds.includes(id)) return s;
  return { ...s, drafts: { ...s.drafts, [id]: value } };
}
export function saveWriting(s: WritingSession, storage: Storage = localStorage) {
  // Upgrade a legacy session only when it is next saved; never replace known revisions.
  const taskRevisions = s.taskRevisions ?? s.taskIds.map(id => revision(getWritingTask(id)!));
  storage.setItem(WRITING_SESSION_KEY, JSON.stringify({ ...s, taskRevisions }));
}
export function loadWriting(storage: Storage = localStorage, now = Date.now(), pool: readonly WritingTask[] = writingTasks): WritingSession | null {
  const raw = storage.getItem(WRITING_SESSION_KEY);
  if (!raw) return null;
  try {
    const s = JSON.parse(raw) as WritingSession;
    if (!Number.isFinite(s.startedAt) || s.startedAt < 0 || !Number.isFinite(s.deadline) || s.deadline > 8.64e15 || s.deadline !== s.startedAt + WRITING_DURATION_MS ||
        !Array.isArray(s.taskIds) || s.taskIds.length !== 2 ||
        s.taskIds.some((id, i) => { const t = pool.find(task => task.id === id); return !t || t.level !== 'B2' || !eligibleWriting(t.kind, i); }) ||
        !s.drafts || typeof s.drafts !== 'object' || Array.isArray(s.drafts) ||
        Object.entries(s.drafts).some(([id, value]) => !s.taskIds.includes(id) || typeof value !== 'string') ||
        !(s.submittedAt === null || (Number.isFinite(s.submittedAt) && s.submittedAt >= s.startedAt && s.submittedAt <= s.deadline))) return null;
    if (s.taskRevisions !== undefined && (!Array.isArray(s.taskRevisions) || s.taskRevisions.length !== s.taskIds.length ||
        s.taskIds.some((id, i) => s.taskRevisions![i] !== revision(pool.find(task => task.id === id)!)))) return null;
    return isExpired(s, now) ? submit(s, now) : s;
  } catch { return null; }
}
/** Keep incompatible drafts as exact raw recovery data, without replacing earlier copies. */
export function preserveUnrestorableWriting(storage: Storage, recoveryPrefix: string): void {
  const raw = storage.getItem(WRITING_SESSION_KEY);
  if (raw === null) return;
  const prefix = recoveryPrefix + ':exam-kirjutamine';
  let dest = prefix;
  let n = 1;
  while (storage.getItem(dest) !== null && storage.getItem(dest) !== raw) dest = prefix + ':' + n++;
  if (storage.getItem(dest) !== raw) storage.setItem(dest, raw);
}
export function writingHistory(storage: Storage = localStorage): WritingRecord[] {
  try {
    const rows: unknown = JSON.parse(storage.getItem(WRITING_HISTORY_KEY) ?? '[]');
    if (!Array.isArray(rows)) return [];
    return rows.flatMap(row => {
      const parsed = writingRecordSchema.safeParse(row);
      return parsed.success ? [parsed.data] : [];
    });
  } catch { return []; }
}
export function recordWriting(s: WritingSession, storage: Storage = localStorage) {
  if (s.submittedAt === null) return;
  const rows = writingHistory(storage);
  if (rows.some(r => r.startedAt === s.startedAt)) return;
  storage.setItem(WRITING_HISTORY_KEY, JSON.stringify([...rows, {
    startedAt: s.startedAt, submittedAt: s.submittedAt,
    tasks: s.taskIds.map(id => ({ id, words: countWords(s.drafts[id] ?? '') })),
  }]));
}
export { isExpired, remainingMs, submit };
