import { describe, expect, it } from 'vitest';
import { validateContent } from '../../src/services/content/validate';
import { dragDrop } from './fixtures';
import topicsRaw from '../../data/taxonomy/topics.json';
import grammarRaw from '../../data/taxonomy/grammar.json';

describe('content registry: duplicate exercise ids (v0.2 guard)', () => {
  it('withdraws both copies and flags both files', () => {
    const a = `data/grammatika/${dragDrop.id}.json`;
    const b = `data/grammatika/copy.json`;
    const copy = { ...dragDrop };
    const r = validateContent({ [a]: dragDrop, [b]: copy }, topicsRaw, grammarRaw);
    expect(r.exercises.find((e) => e.id === dragDrop.id)).toBeUndefined();
    const flagged = r.issues.map((i) => i.file);
    expect(flagged).toContain(a);
    expect(flagged).toContain(b);
    expect(r.issues.some((i) => i.message.includes('duplicate exercise id'))).toBe(true);
  });

  it('keeps unique exercises untouched', () => {
    const r = validateContent({ [`data/grammatika/${dragDrop.id}.json`]: dragDrop }, topicsRaw, grammarRaw);
    expect(r.exercises.map((e) => e.id)).toEqual([dragDrop.id]);
    expect(r.issues.filter((i) => i.message.includes('duplicate'))).toEqual([]);
  });
});
