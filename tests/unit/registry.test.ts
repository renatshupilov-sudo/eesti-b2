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

  it('withdraws all copies when an id appears three times', () => {
    const files = {
      [`data/grammatika/${dragDrop.id}.json`]: dragDrop,
      'data/grammatika/copy-a.json': { ...dragDrop },
      'data/grammatika/copy-b.json': { ...dragDrop },
    };
    const r = validateContent(files, topicsRaw, grammarRaw);
    expect(r.exercises.find((e) => e.id === dragDrop.id)).toBeUndefined();
    for (const f of Object.keys(files)) expect(r.issues.some((i) => i.file === f)).toBe(true);
  });

  it('a malformed file with the same id does not withdraw the valid one', () => {
    // A schema-invalid file is rejected on its own; it never claims the id.
    const r = validateContent(
      { [`data/grammatika/${dragDrop.id}.json`]: dragDrop, 'data/grammatika/broken.json': { id: dragDrop.id, type: 'drag-drop' } },
      topicsRaw,
      grammarRaw,
    );
    expect(r.exercises.map((e) => e.id)).toEqual([dragDrop.id]);
    expect(r.issues.some((i) => i.file === 'data/grammatika/broken.json')).toBe(true);
    expect(r.issues.some((i) => i.message.includes('duplicate exercise id'))).toBe(false);
  });
});
