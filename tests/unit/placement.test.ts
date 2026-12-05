import { describe, expect, it } from 'vitest';
import { bankChips, emptyPlacement, place, removeFromGap, returnChip, type Chip, type Placement } from '../../src/exercises/drag-drop/placement';
import { seededRandom } from '../../src/utils/shuffle';

const chips: Chip[] = ['a', 'b', 'c', 'd'].map((w, i) => ({ id: `c${i}`, word: w }));
const gaps = ['g1', 'g2', 'g3'];

function assertInvariant(p: Placement) {
  const inGaps = Object.values(p.gaps).filter(Boolean) as string[];
  // no chip in two gaps
  expect(new Set(inGaps).size).toBe(inGaps.length);
  // every chip is in exactly one place: bank or a gap
  const inBank = bankChips(chips, p).map((c) => c.id);
  expect([...inBank, ...inGaps].sort()).toEqual(chips.map((c) => c.id).sort());
}

describe('drag-drop placement', () => {
  it('places, replaces and returns words', () => {
    let p = place(emptyPlacement(), 'c0', 'g1');
    expect(p.gaps.g1).toBe('c0');
    p = place(p, 'c1', 'g1'); // replace: c0 goes back to bank
    expect(p.gaps.g1).toBe('c1');
    expect(bankChips(chips, p).map((c) => c.id)).toContain('c0');
    p = place(p, 'c1', 'g2'); // move between gaps
    expect(p.gaps.g1).toBeUndefined();
    expect(p.gaps.g2).toBe('c1');
    p = returnChip(p, 'c1');
    expect(bankChips(chips, p)).toHaveLength(4);
    assertInvariant(p);
  });

  it('never duplicates or loses a word under random operations', () => {
    const rand = seededRandom(7);
    let p = emptyPlacement();
    for (let i = 0; i < 2000; i++) {
      const chip = chips[Math.floor(rand() * chips.length)]!.id;
      const gap = gaps[Math.floor(rand() * gaps.length)]!;
      const op = rand();
      p = op < 0.6 ? place(p, chip, gap) : op < 0.8 ? removeFromGap(p, gap) : returnChip(p, chip);
      assertInvariant(p);
    }
  });
});
