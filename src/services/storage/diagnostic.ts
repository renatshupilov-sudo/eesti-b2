import { z } from 'zod';
import { exercises, isPublished } from '../content';
import { evaluateExercise, summarize, type Responses } from '../../engine/evaluate';
import type { Exercise } from '../../types/content';
import type { AttemptRecord } from './schema';
import { attemptAccuracy } from './stats';
import { attemptRecordSchema } from './records';

export const DIAGNOSTIC_VERSION = 1;
export const DIAGNOSTIC_KEY = 'eesti-b2:diagnostic:v1';
export const MIN_FIRST_CHECKS = 6;
// Fixed order and complete existing exercises. Numerals cover the partitive after numbers.
// Vocabulary is a proxy only: the published bank has no dedicated word-formation exercise.
export const BLUEPRINT = [
  { id: 'tegusonade-rektsioon', topic: 'rektsioon' },
  { id: 'kohakaanded', topic: 'kaanded' },
  { id: 'osastav-arvsona-jarel', topic: 'osastav' },
  { id: 'ma-ja-da-tegevusnimi', topic: 'ma-da-infinitiiv' },
  { id: 'umbisikuline-tegumood', topic: 'umbisikuline' },
  { id: 'too-b2-kollokatsioonid', topic: 'sonavara' },
  { id: 'kaugtoo-plussid-ja-miinused', topic: 'lugemine' },
] as const;
export type DiagnosticTopic = typeof BLUEPRINT[number]['topic'];
export function diagnosticTasks(pool: readonly Exercise[] = exercises): Exercise[] {
  return BLUEPRINT.map(({id}) => {
    const task = pool.find(e => e.id === id && isPublished(e));
    if (!task) throw new Error('Missing published diagnostic exercise: ' + id);
    return task;
  });
}
export const diagnosticRunSchema = z.object({
  version: z.literal(DIAGNOSTIC_VERSION),
  startedAt: z.number().finite(),
  completedAt: z.number().finite(),
  records: z.array(attemptRecordSchema).length(BLUEPRINT.length),
}).refine(r => r.completedAt >= r.startedAt && r.records.every((a,i) => a.exerciseId === BLUEPRINT[i]?.id));
export type DiagnosticRun = z.infer<typeof diagnosticRunSchema>;
const storeSchema = z.object({ version: z.literal(DIAGNOSTIC_VERSION), history: z.array(diagnosticRunSchema) });
export function loadDiagnostics(storage: Storage = localStorage): DiagnosticRun[] {
  const raw = storage.getItem(DIAGNOSTIC_KEY);
  if (!raw) return [];
  return storeSchema.parse(JSON.parse(raw)).history;
}
export function saveDiagnostic(run: DiagnosticRun, storage: Storage = localStorage) {
  const history = loadDiagnostics(storage);
  if (history.some(r => r.startedAt === run.startedAt)) return;
  storage.setItem(DIAGNOSTIC_KEY, JSON.stringify({ version: DIAGNOSTIC_VERSION, history: [...history, diagnosticRunSchema.parse(run)] }));
}
// An unfinished run lives under its own key, so a reload or a closed tab does not lose answers.
export const DIAGNOSTIC_DRAFT_KEY = 'eesti-b2:diagnostic-draft:v1';
export const diagnosticDraftSchema = z.object({
  version: z.literal(DIAGNOSTIC_VERSION),
  startedAt: z.number().finite().nonnegative(),
  answers: z.record(z.string(), z.record(z.string(), z.string().nullable())),
});
export type DiagnosticDraft = { version: typeof DIAGNOSTIC_VERSION; startedAt: number; answers: Record<string, Responses> };
export function loadDiagnosticDraft(storage: Storage = localStorage): DiagnosticDraft | null {
  const raw = storage.getItem(DIAGNOSTIC_DRAFT_KEY);
  if (!raw) return null;
  let value: unknown;
  try { value = JSON.parse(raw); } catch { return null; }
  const r = diagnosticDraftSchema.safeParse(value);
  if (!r.success) return null;
  const ids = new Set<string>(BLUEPRINT.map(b => b.id));
  return { ...r.data, answers: Object.fromEntries(Object.entries(r.data.answers).filter(([id]) => ids.has(id))) };
}
export function saveDiagnosticDraft(startedAt: number, answers: Record<string, Responses>, storage: Storage = localStorage) {
  storage.setItem(DIAGNOSTIC_DRAFT_KEY, JSON.stringify(diagnosticDraftSchema.parse({ version: DIAGNOSTIC_VERSION, startedAt, answers: JSON.parse(JSON.stringify(answers)) })));
}
export function clearDiagnosticDraft(storage: Storage = localStorage) {
  storage.removeItem(DIAGNOSTIC_DRAFT_KEY);
}
export function finishDiagnostic(tasks: readonly Exercise[], answers: Record<string, Responses>, startedAt: number, completedAt = Date.now()): DiagnosticRun {
  const date = new Date(completedAt).toISOString();
  const records = tasks.map(e => {
    const s = summarize(evaluateExercise(e, answers[e.id] ?? {}));
    return { exerciseId: e.id, exerciseVersion: e.version, exerciseType: e.type, skill: e.skill, grammar: e.grammar,
      topic: e.topic, date, total: s.total, correct: s.correct, incorrect: s.incorrect, unanswered: s.unanswered, unverified: s.unverified };
  });
  return diagnosticRunSchema.parse({ version: DIAGNOSTIC_VERSION, startedAt, completedAt, records });
}
export function diagnosticScores(history: readonly DiagnosticRun[], practice: readonly AttemptRecord[] = []) {
  // Retakes are history, not fresh evidence. Earlier ordinary practice takes precedence.
  const all = [...practice, ...history.flatMap(r => r.records)];
  return BLUEPRINT.map(({ id, topic }) => {
    const score = attemptAccuracy(all.filter(a => a.exerciseId === id)).first;
    return { id, topic, ...score };
  });
}
export function diagnosticWeak(history: readonly DiagnosticRun[], practice: readonly AttemptRecord[] = []): DiagnosticTopic[] {
  if (!history.length || attemptAccuracy(practice).first.uniqueExercises >= MIN_FIRST_CHECKS) return [];
  return diagnosticScores(history, practice).filter(s => s.percent !== null && s.percent < 70)
    .sort((a,b) => (a.percent ?? 100) - (b.percent ?? 100)).map(s => s.topic);
}
