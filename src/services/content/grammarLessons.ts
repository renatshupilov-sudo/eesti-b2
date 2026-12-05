import { z } from 'zod';
import { localized, safeUrl, type Exercise, type TaxonomyEntry } from '../../types/content';
import raw from '../../../data/lessons/grammar.json';

export const grammarLessonSchema = z.object({
  id: z.string().min(1),
  title: localized,
  rule: localized,
  examples: z.array(localized).min(1),
  source: safeUrl,
  practice: z.array(z.string().min(1)).min(1),
  status: z.literal('prototype'),
  checkedAt: z.iso.date(),
  sourceStatus: z.enum(['unverified', 'verified']),
});
export const grammarLessonsSchema = z.array(grammarLessonSchema).min(1);
export type GrammarLesson = z.infer<typeof grammarLessonSchema>;

/** Shared build/runtime check. Practice must be available to learners. */
export function validateGrammarLessons(input: unknown, grammar: readonly TaxonomyEntry[], exercises: readonly Exercise[]): string[] {
  const parsed = grammarLessonsSchema.safeParse(input);
  if (!parsed.success) return parsed.error.issues.map(i => i.path.join('.') + ': ' + i.message);
  const errors: string[] = [];
  const seen = new Set<string>();
  const available = new Set(exercises.filter(e => e.review.status !== 'draft' && e.review.status !== 'rejected').map(e => e.id));
  for (const lesson of parsed.data) {
    if (seen.has(lesson.id)) errors.push('Duplicate lesson: ' + lesson.id);
    seen.add(lesson.id);
    if (!grammar.some(g => g.id === lesson.id)) errors.push('Unknown grammar ID: ' + lesson.id);
    if (new Set(lesson.practice).size !== lesson.practice.length) errors.push('Duplicate practice link: ' + lesson.id);
    for (const id of lesson.practice) if (!available.has(id)) errors.push(lesson.id + ': unavailable practice ' + id);
  }
  return errors;
}
export const grammarLessons = grammarLessonsSchema.parse(raw);
