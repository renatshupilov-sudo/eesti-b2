import { topicScore, exerciseHasTopic } from './topicScores';
import { splitAttempts } from './firstAttempts';
import type { Exercise } from '../../types/content';
import type { AttemptRecord, MistakeRecord } from './schema';
import { isResolved } from './progress';
import { problemCategories, statsByGrammar } from './stats';

/** Monday 00:00 UTC of the week containing `d`, as YYYY-MM-DD. */
export function weekStart(d: Date): string {
  const day = (d.getUTCDay() + 6) % 7; // Monday = 0
  const m = new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate() - day));
  return m.toISOString().slice(0, 10);
}

export interface WeekTotals {
  week: string;
  attempts: number;
  answers: number;
  correct: number;
  percent: number | null;
}

/** Answers per week for the last `weeks` weeks (oldest first), including empty weeks. */
export function weeklyTrend(attempts: readonly AttemptRecord[], now: Date = new Date(), weeks = 8): WeekTotals[] {
  const current = new Date(`${weekStart(now)}T00:00:00Z`);
  const rows: WeekTotals[] = [];
  for (let i = weeks - 1; i >= 0; i--) {
    const w = new Date(current.getTime() - i * 7 * 86_400_000).toISOString().slice(0, 10);
    rows.push({ week: w, attempts: 0, answers: 0, correct: 0, percent: null });
  }
  const byWeek = new Map(rows.map((r) => [r.week, r]));
  for (const a of attempts) {
    const d = new Date(a.date);
    if (Number.isNaN(d.getTime())) continue;
    const row = byWeek.get(weekStart(d));
    if (!row) continue;
    row.attempts += 1;
    row.answers += a.total - (a.unverified ?? 0);
    row.correct += a.correct;
  }
  for (const r of rows) r.percent = r.answers === 0 ? null : Math.round((r.correct / r.answers) * 100);
  return rows;
}

export type Trend = 'up' | 'down' | 'same' | null;

/**
 * Compares the share of correct answers in the most recent `recentDays`
 * with everything before. Null when either side has no answers.
 */
export function grammarTrend(
  attempts: readonly AttemptRecord[],
  grammarId: string,
  now: Date = new Date(),
  recentDays = 14,
): { earlier: number | null; recent: number | null; trend: Trend } {
  const cutoff = now.getTime() - recentDays * 86_400_000;
  let eA = 0, eC = 0, rA = 0, rC = 0;
  for (const a of attempts) {
    const score = topicScore(a, grammarId);
    if (!score) continue;
    if (new Date(a.date).getTime() >= cutoff) { rA += score.total - score.unverified; rC += score.correct; }
    else { eA += score.total - score.unverified; eC += score.correct; }
  }
  const earlier = eA === 0 ? null : Math.round((eC / eA) * 100);
  const recent = rA === 0 ? null : Math.round((rC / rA) * 100);
  let trend: Trend = null;
  if (earlier !== null && recent !== null) {
    const diff = recent - earlier;
    trend = diff >= 5 ? 'up' : diff <= -5 ? 'down' : 'same';
  }
  return { earlier, recent, trend };
}

/**
 * Weak grammar categories: most open mistakes first, then those with a share of
 * correct answers below WEAK_PERCENT (lowest first).
 */
export function weakCategories(attempts: readonly AttemptRecord[], mistakes: readonly MistakeRecord[]): string[] {
  const weak: string[] = problemCategories(mistakes, 10)
    .map((p) => p.id)
    .filter((id) => !id.startsWith('topic:'));
  const lowPercent = [...statsByGrammar(splitAttempts(attempts).first)]
    .filter(([, v]) => v.percent !== null && v.percent < WEAK_PERCENT)
    .sort((a, b) => (a[1].percent ?? 0) - (b[1].percent ?? 0))
    .map(([id]) => id);
  for (const id of lowPercent) if (!weak.includes(id)) weak.push(id);
  return weak;
}

export type PlanReason = 'open-mistakes' | 'weak-grammar' | 'new-in-grammar' | 'diagnostic';

export interface PlanItem {
  exerciseId: string;
  reason: PlanReason;
  /** Open mistakes in this exercise (for 'open-mistakes'). */
  open: number;
  /** The weak grammar category that led to this item, if any. */
  grammar?: string;
}

/** Share of correct answers below which a grammar category counts as weak. */
export const WEAK_PERCENT = 70;

/**
 * Builds a personal training plan from the learner's own data only:
 * 1. exercises with open (not yet corrected) mistakes, most open first, then most recent;
 * 2. for the weakest grammar categories, exercises not tried yet;
 * 3. then exercises of those categories tried longest ago.
 * Mistakes whose exercise no longer exists are skipped.
 */
export function trainingPlan(
  attempts: readonly AttemptRecord[],
  mistakes: readonly MistakeRecord[],
  available: readonly Exercise[],
  limit = 6,
  firstAttempts?: readonly AttemptRecord[],
  diagnosticTopics: readonly string[] = [],
): PlanItem[] {
  const ids = new Set(available.map((e) => e.id));
  const plan: PlanItem[] = [];
  const used = new Set<string>();

  const open = new Map<string, { count: number; last: string }>();
  for (const m of mistakes) {
    if (isResolved(m) || !ids.has(m.exerciseId)) continue;
    const cur = open.get(m.exerciseId);
    open.set(m.exerciseId, {
      count: (cur?.count ?? 0) + 1,
      last: cur && cur.last > m.lastWrongAt ? cur.last : m.lastWrongAt,
    });
  }
  const byOpen = [...open].sort((a, b) => b[1].count - a[1].count || b[1].last.localeCompare(a[1].last));
  for (const [exerciseId, { count }] of byOpen) {
    if (plan.length >= limit) return plan;
    plan.push({ exerciseId, reason: 'open-mistakes', open: count });
    used.add(exerciseId);
  }

  const weak = weakCategories(firstAttempts ?? attempts, mistakes);

  const lastTried = new Map<string, string>();
  for (const a of [...(firstAttempts ?? []), ...attempts]) {
    const prev = lastTried.get(a.exerciseId);
    if (!prev || a.date > prev) lastTried.set(a.exerciseId, a.date);
  }

  for (const g of diagnosticTopics) {
    const candidates = available.filter(e => !used.has(e.id) && (g === 'lugemine' || g === 'sonavara' ? e.skill === g : exerciseHasTopic(e, g)));
    const candidate = candidates.find(e => !lastTried.has(e.id)) ?? candidates[0];
    if (candidate && plan.length < limit) { plan.push({ exerciseId: candidate.id, reason: 'diagnostic', open: 0, grammar: g }); used.add(candidate.id); }
  }
  for (const g of weak) {
    const candidates = available.filter((e) => exerciseHasTopic(e, g) && !used.has(e.id));
    const fresh = candidates.filter((e) => !lastTried.has(e.id));
    const old = candidates
      .filter((e) => lastTried.has(e.id))
      .sort((a, b) => (lastTried.get(a.id) ?? '').localeCompare(lastTried.get(b.id) ?? ''));
    for (const e of fresh) {
      if (plan.length >= limit) return plan;
      plan.push({ exerciseId: e.id, reason: 'new-in-grammar', open: 0, grammar: g });
      used.add(e.id);
    }
    for (const e of old) {
      if (plan.length >= limit) return plan;
      plan.push({ exerciseId: e.id, reason: 'weak-grammar', open: 0, grammar: g });
      used.add(e.id);
    }
  }
  return plan;
}
