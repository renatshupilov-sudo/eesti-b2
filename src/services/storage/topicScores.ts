import type { Exercise } from '../../types/content';
import { evaluateExercise, summarize, type SlotResult } from '../../engine/evaluate';
import type { AttemptRecord, TopicScore } from './schema';

/** Use author-defined effective tags, deduplicated within each slot. */
export function topicScores(exercise: Exercise, results: readonly SlotResult[]): TopicScore[] {
  const groups = new Map<string, SlotResult[]>();
  for (const result of results) for (const tag of new Set(result.grammar ?? exercise.grammar)) {
    const group = groups.get(tag) ?? [];
    group.push(result); groups.set(tag, group);
  }
  return [...groups].map(([grammar, slots]) => {
    const { total, correct, incorrect, unanswered, unverified } = summarize(slots);
    return { grammar, total, correct, incorrect, unanswered, unverified };
  });
}
/** Old mixed-topic totals cannot be attributed to individual topics without inventing evidence. */
export function topicScore(attempt: AttemptRecord, grammar: string): TopicScore | undefined {
  if (attempt.topicScores !== undefined) return attempt.topicScores.find(s => s.grammar === grammar);
  return attempt.grammar.length === 1 && attempt.grammar[0] === grammar
    ? { grammar, total: attempt.total, correct: attempt.correct, incorrect: attempt.incorrect, unanswered: attempt.unanswered, unverified: attempt.unverified ?? 0 }
    : undefined;
}
export function exerciseHasTopic(exercise: Exercise, grammar: string): boolean {
  // Some plan tests intentionally pass minimal fixtures without items.
  return exercise.items ? evaluateExercise(exercise, {}).some(r => (r.grammar ?? exercise.grammar).includes(grammar)) : exercise.grammar.includes(grammar);
}
