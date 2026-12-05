import { z } from 'zod';
import { EXERCISE_TYPES, SKILLS } from '../../types/content';

/**
 * Runtime schemas for records read back from LocalStorage. Anything the user
 * (or a browser extension, or an older/broken app version) may have written is
 * untrusted: invalid records are dropped one by one instead of crashing a page
 * or wiping the whole history.
 */
const isoDateTime = z.string().refine((s) => !Number.isNaN(Date.parse(s)), 'invalid date');
const count = z.number().int().nonnegative();

export const attemptRecordSchema = z
  .object({
    exerciseId: z.string().min(1),
    exerciseVersion: z.number().int().positive(),
    exerciseType: z.enum(EXERCISE_TYPES),
    skill: z.enum(SKILLS),
    grammar: z.array(z.string()),
    topic: z.string(),
    date: isoDateTime,
    total: count,
    correct: count,
    incorrect: count,
    unanswered: count,
  })
  .refine((a) => a.correct + a.incorrect + a.unanswered === a.total, 'counts do not add up');

export const mistakeRecordSchema = z.object({
  id: z.string().min(1),
  exerciseId: z.string().min(1),
  exerciseType: z.enum(EXERCISE_TYPES),
  exerciseVersion: z.number().int().positive().optional(),
  skill: z.enum(SKILLS),
  slotKey: z.string().min(1),
  context: z.string(),
  given: z.string(),
  expected: z.array(z.string()),
  grammar: z.array(z.string()),
  topic: z.string(),
  firstWrongAt: isoDateTime,
  lastWrongAt: isoDateTime,
  attempts: count,
  wrongCount: count,
  lastResult: z.enum(['correct', 'incorrect', 'unanswered']),
  lastCheckedAt: isoDateTime,
});
