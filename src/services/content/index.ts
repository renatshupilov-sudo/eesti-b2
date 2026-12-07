/**
 * Content registry. All JSON under /data is bundled at build time and
 * validated with the same rules as `npm run validate:data`.
 */
import type { Exercise, Skill, TaxonomyEntry } from '../../types/content';
import { validateContent } from './validate';
import topicsRaw from '../../../data/taxonomy/topics.json';
import grammarRaw from '../../../data/taxonomy/grammar.json';

const files = import.meta.glob<unknown>('../../../data/{lugemine,kuulamine,kirjutamine,grammatika,sonavara}/*.json', {
  eager: true,
  import: 'default',
});

const normalized = Object.fromEntries(Object.entries(files).map(([path, data]) => [path.replace(/^(\.\.\/)+/, ''), data]));
const result = validateContent(normalized, topicsRaw, grammarRaw);

if (result.issues.length > 0) {
  // Build-time validation should have caught this; fail loudly in development.
  console.error('[content] validation issues', result.issues);
}

/** Only fully valid exercises are exposed to the UI. */
const invalidFiles = new Set(result.issues.map((i) => i.file));
const validIds = new Set(
  Object.entries(normalized)
    .filter(([file]) => !invalidFiles.has(file))
    .map(([, data]) => (data as { id?: string }).id),
);

/** Drafts and rejected material are hidden from learners (decision in PR #1). */
export function isPublished(e: Exercise): boolean {
  return e.review.status !== 'draft' && e.review.status !== 'rejected';
}

/** In `npm run dev` authors see drafts too (marked in the UI), so they can try them before validating. */
const SHOW_UNPUBLISHED = import.meta.env.DEV && import.meta.env.MODE !== 'test';

export const reviewExercises: Exercise[] = result.exercises.filter(e => validIds.has(e.id) && e.review.status === 'draft');
export const exercises: Exercise[] = result.exercises.filter((e) => validIds.has(e.id) && (isPublished(e) || SHOW_UNPUBLISHED));
export const topics: TaxonomyEntry[] = result.topics;
export const grammarCategories: TaxonomyEntry[] = result.grammar;
export const contentIssues = result.issues;

export function getExercise(id: string): Exercise | undefined {
  return exercises.find((e) => e.id === id);
}

export function exercisesBySkill(skill: Skill): Exercise[] {
  return exercises.filter((e) => e.skill === skill);
}

export function topicName(id: string): TaxonomyEntry['name'] | undefined {
  return topics.find((t) => t.id === id)?.name;
}

export function grammarName(id: string): TaxonomyEntry['name'] | undefined {
  return grammarCategories.find((g) => g.id === id)?.name;
}
