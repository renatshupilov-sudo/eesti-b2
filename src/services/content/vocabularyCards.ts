import { z } from 'zod';
import { localized, levelSchema } from '../../types/content';
import raw from '../../../data/vocabulary/cards.json';
export const vocabularyCardSchema = z.object({
  id: z.string().regex(/^[a-z0-9]+(-[a-z0-9]+)*$/),
  lemma: z.string().min(1),
  topic: z.string().min(1),
  level: levelSchema,
  translation: z.string().min(1),
  example: localized,
  status: z.literal('prototype'),
});
export const vocabularyCardsSchema = z.array(vocabularyCardSchema).min(1);
export type VocabularyCard = z.infer<typeof vocabularyCardSchema>;
export const vocabularyCards = vocabularyCardsSchema.parse(raw);
export function validateVocabulary(input: unknown, topicIds: readonly string[]): string[] {
  const result = vocabularyCardsSchema.safeParse(input);
  if (!result.success) return result.error.issues.map(i => i.path.join('.') + ': ' + i.message);
  const errors: string[] = [];
  const seen = new Set<string>();
  for (const card of result.data) {
    if (seen.has(card.id)) errors.push('Duplicate card: ' + card.id);
    seen.add(card.id);
    if (!topicIds.includes(card.topic)) errors.push('Unknown topic: ' + card.topic);
  }
  return errors;
}
