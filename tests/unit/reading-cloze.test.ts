import { describe, expect, it } from 'vitest';
import { exercises } from '../../src/services/content';

describe('reading cloze (Lugemine 3 format)', () => {
  const cloze = exercises.filter((e) => e.skill === 'lugemine' && e.type === 'dropdown');

  it('has at least two texts', () => {
    expect(cloze.length).toBeGreaterThanOrEqual(2);
  });

  it.each(cloze.map((e) => [e.id, e] as const))('%s: 12 gaps, 4 options each, one answer', (_id, e) => {
    if (e.type !== 'dropdown') throw new Error('type');
    const gaps = e.items.flatMap((i) => i.gaps);
    expect(gaps).toHaveLength(12);
    for (const g of gaps) {
      expect(g.options).toHaveLength(4);
      expect(g.answers).toHaveLength(1);
      expect(g.options).toContain(g.answers[0]);
    }
  });
});
