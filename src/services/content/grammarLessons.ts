import { z } from 'zod';
import { localized, safeUrl } from '../../types/content';
import raw from '../../../data/lessons/grammar.json';

export const grammarLessonSchema = z.object({
  id: z.string().min(1),
  title: localized,
  rule: localized,
  examples: z.array(localized).min(1),
  source: safeUrl,
  practice: z.array(z.string().min(1)).min(1),
});
export const grammarLessons = z.array(grammarLessonSchema).parse(raw);
