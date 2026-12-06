import { z } from 'zod';
import { EXERCISE_TYPES, SKILLS } from '../../types/content';

/**
 * Runtime schemas for records read back from LocalStorage. Anything the user
 * (or a browser extension, or an older/broken app version) may have written is
 * untrusted: invalid records are dropped one by one instead of crashing a page
 * or wiping the whole history.
 */
/**
 * The app always writes `Date#toISOString()` (UTC, "Z"); an explicit offset is
 * also accepted. Anything looser (e.g. "2026-12-05" or "Dec 5 2026") is dropped.
 */
const isoDateTime = z.iso.datetime({ offset: true });
const count = z.number().int().nonnegative();

const topicScoreSchema = z.object({
  grammar: z.string().min(1), total: count, correct: count, incorrect: count, unanswered: count, unverified: count,
}).refine(s => s.total > 0 && s.total === s.correct + s.incorrect + s.unanswered + s.unverified);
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
    unverified: count.optional(),
    firstAttempt: z.boolean().optional(),
    topicScores: z.array(topicScoreSchema).optional(),
  })
  .refine(a => !a.topicScores || (new Set(a.topicScores.map(s => s.grammar)).size === a.topicScores.length && a.topicScores.every(s => s.total <= a.total && s.correct <= a.correct && s.incorrect <= a.incorrect && s.unanswered <= a.unanswered && s.unverified <= (a.unverified ?? 0))), 'invalid topic scores')
  .refine((a) => a.total >= 1, 'empty attempt')
  .refine((a) => a.correct + a.incorrect + a.unanswered + (a.unverified ?? 0) === a.total, 'counts do not add up');

export const mistakeRecordSchema = z
  .object({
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
  })
  // A mistake record exists only after at least one wrong answer, and every wrong
  // answer is also a check.
  .refine((m) => m.wrongCount >= 1 && m.wrongCount <= m.attempts, 'wrongCount out of range');
