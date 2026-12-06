import { topicScore } from './topicScores';
import { splitAttempts } from './firstAttempts';
import type { Skill } from '../../types/content';
import type { AttemptRecord, MistakeRecord } from './schema';

export interface Totals {
  attempts: number;
  uniqueExercises: number;
  answers: number;
  correct: number;
  percent: number | null;
}

export function totals(attempts: readonly AttemptRecord[]): Totals {
  const answers = attempts.reduce((n, a) => n + a.total - (a.unverified ?? 0), 0);
  const correct = attempts.reduce((n, a) => n + a.correct, 0);
  return {
    attempts: attempts.length,
    uniqueExercises: new Set(attempts.map((a) => a.exerciseId)).size,
    answers,
    correct,
    percent: answers === 0 ? null : Math.round((correct / answers) * 100),
  };
}

export function attemptAccuracy(attempts: readonly AttemptRecord[], archive?: readonly AttemptRecord[]) {
  const split = splitAttempts(attempts);
  return { first: totals(archive ?? split.first), repeats: totals(split.repeats) };
}

export function overallStats(attempts: readonly AttemptRecord[]): Totals {
  return totals(attempts);
}

export function statsBySkill(attempts: readonly AttemptRecord[]): Map<Skill, Totals> {
  const groups = new Map<Skill, AttemptRecord[]>();
  for (const a of attempts) groups.set(a.skill, [...(groups.get(a.skill) ?? []), a]);
  return new Map([...groups].map(([k, v]) => [k, totals(v)]));
}

export function statsByGrammar(attempts: readonly AttemptRecord[]): Map<string, Totals> {
  const groups = new Map<string, AttemptRecord[]>();
  for (const a of attempts) for (const g of new Set(a.topicScores?.map(s => s.grammar) ?? a.grammar)) {
    const score = topicScore(a, g);
    if (score) groups.set(g, [...(groups.get(g) ?? []), { ...a, total: score.total, correct: score.correct, incorrect: score.incorrect, unanswered: score.unanswered, unverified: score.unverified, grammar: [g] }]);
  }
  return new Map([...groups].map(([k, v]) => [k, totals(v)]));
}

/** Grammar categories with the most open (not yet corrected) mistakes. */
export function problemCategories(mistakes: readonly MistakeRecord[], limit = 5): { id: string; open: number }[] {
  const counts = new Map<string, number>();
  for (const m of mistakes) {
    if (m.lastResult === 'correct') continue;
    for (const g of m.grammar.length ? m.grammar : [`topic:${m.topic}`]) counts.set(g, (counts.get(g) ?? 0) + 1);
  }
  return [...counts]
    .map(([id, open]) => ({ id, open }))
    .sort((a, b) => b.open - a.open)
    .slice(0, limit);
}
