import { z } from 'zod';
import { localized, levelSchema } from '../../types/content';
import raw from '../../../data/writing/tasks.json';

/**
 * Free-writing tasks in the B2 exam format (harno.ee, checked 2026-12-06):
 * task 1 — semi-formal or informal letter, about 140 words;
 * task 2 — summary of source data with own opinion, or an argumentative text, about 180 words.
 * Both together take 80 minutes. There is no automatic scoring: the learner
 * checks the text against the task points and the Harno criteria.
 */
export const WRITING_KINDS = ['poolametlik-kiri', 'mitteametlik-kiri', 'kokkuvote-arvamus', 'arutlev-tekst'] as const;
export type WritingKind = (typeof WRITING_KINDS)[number];

export const TARGET_WORDS: Record<WritingKind, number> = {
  'poolametlik-kiri': 140,
  'mitteametlik-kiri': 140,
  'kokkuvote-arvamus': 180,
  'arutlev-tekst': 180,
};

const dataTableSchema = z.object({
  title: z.string().min(1),
  unit: z.string().min(1),
  series: z.array(z.string().min(1)).min(1),
  rows: z.array(z.object({ label: z.string().min(1), values: z.array(z.number()) })).min(2),
  /** Shown under the table, e.g. that the figures are invented for practice. */
  note: z.string().min(1),
});

export const writingTaskSchema = z.object({
  id: z.string().regex(/^[a-z0-9]+(-[a-z0-9]+)*$/),
  version: z.number().int().positive().default(1),
  kind: z.enum(WRITING_KINDS),
  title: localized,
  topic: z.string().min(1),
  level: levelSchema,
  /** The task as the learner reads it, in Estonian. */
  situation: z.string().min(1),
  /** Content points the text must cover (Estonian). */
  points: z.array(z.string().min(1)).min(2),
  /** For the auto-check: per point, word beginnings (lowercase) of which at least one should appear in the answer. */
  pointKeys: z.array(z.array(z.string().min(2)).min(1)).optional(),
  data: dataTableSchema.optional(),
  targetWords: z.number().int().positive(),
  minutes: z.number().int().positive(),
  status: z.literal('prototype'),
  note: z.string().min(1),
});
export const writingTasksSchema = z.array(writingTaskSchema).min(1);
export type WritingTask = z.infer<typeof writingTaskSchema>;

export const writingTasks = writingTasksSchema.parse(raw);
export const getWritingTask = (id: string) => writingTasks.find((w) => w.id === id);

export function validateWritingTasks(input: unknown, topicIds: readonly string[]): string[] {
  const result = writingTasksSchema.safeParse(input);
  if (!result.success) return result.error.issues.map((i) => i.path.join('.') + ': ' + i.message);
  const errors: string[] = [];
  const seen = new Set<string>();
  for (const w of result.data) {
    if (seen.has(w.id)) errors.push('Duplicate writing task: ' + w.id);
    seen.add(w.id);
    if (!topicIds.includes(w.topic)) errors.push(`${w.id}: unknown topic ${w.topic}`);
    if (w.targetWords !== TARGET_WORDS[w.kind]) errors.push(`${w.id}: ${w.kind} should target about ${TARGET_WORDS[w.kind]} words (harno.ee)`);
    if (w.kind === 'kokkuvote-arvamus' && !w.data) errors.push(`${w.id}: a summary task needs source data`);
    if (w.kind !== 'kokkuvote-arvamus' && w.data) errors.push(`${w.id}: only a summary task has source data`);
    if (w.pointKeys && w.pointKeys.length !== w.points.length) errors.push(`${w.id}: pointKeys needs one list per point`);
    if (w.pointKeys) for (const list of w.pointKeys) for (const k of list) if (k !== k.toLowerCase()) errors.push(`${w.id}: pointKeys must be lowercase (${k})`);
    if (w.data) for (const row of w.data.rows) if (row.values.length !== w.data.series.length) errors.push(`${w.id}: row "${row.label}" needs ${w.data.series.length} values`);
  }
  return errors;
}

/**
 * Words as a reader counts them: whitespace-separated tokens with at least one
 * letter or digit. Punctuation alone and dashes are not words; "e-kiri" is one.
 */
export function countWords(text: string): number {
  return text.split(/\s+/).filter((t) => /[\p{L}\p{N}]/u.test(t)).length;
}

/** Advisory band around the target ("umbes 140 sõna"): ±15 %. */
export function wordBand(target: number): { min: number; max: number } {
  return { min: Math.round(target * 0.85), max: Math.round(target * 1.15) };
}

/** Self-check criteria per task kind, following the Harno B2 assessment areas (task completion, language use). */
export const CRITERIA = {
  task: {
    common: ['vastavus', 'ulesehitus', 'pikkus'],
    'poolametlik-kiri': ['kiri-vorm', 'toon-viisakas'],
    'mitteametlik-kiri': ['kiri-vorm', 'toon-isiklik'],
    'kokkuvote-arvamus': ['andmed-tapselt', 'protsendid', 'arvamus-eraldi', 'sidusus'],
    'arutlev-tekst': ['arutlus-osad', 'argumendid', 'seisukoht', 'sidusus'],
  },
  language: ['sonavara', 'grammatika', 'oigekiri'],
} as const;

export type CriterionId =
  | (typeof CRITERIA.task.common)[number]
  | (typeof CRITERIA.task)[WritingKind][number]
  | (typeof CRITERIA.language)[number];

export function criteriaFor(kind: WritingKind): { task: CriterionId[]; language: CriterionId[] } {
  return { task: [...CRITERIA.task.common, ...CRITERIA.task[kind]], language: [...CRITERIA.language] };
}
