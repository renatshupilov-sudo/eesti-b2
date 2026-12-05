/**
 * Pure state for the word bank. Invariant (tested): every chip is either in
 * the bank or in exactly one gap — words never duplicate or disappear.
 */
export interface Chip {
  id: string;
  word: string;
}

export interface Placement {
  /** gapKey -> chipId */
  gaps: Record<string, string | undefined>;
}

export const emptyPlacement = (): Placement => ({ gaps: {} });

export function chipInGap(p: Placement, gapKey: string): string | undefined {
  return p.gaps[gapKey];
}

export function gapOfChip(p: Placement, chipId: string): string | undefined {
  return Object.keys(p.gaps).find((k) => p.gaps[k] === chipId);
}

/**
 * Puts a chip into a gap. If the chip was in another gap it moves; if the
 * target gap was occupied, the previous chip goes back to the bank.
 */
export function place(p: Placement, chipId: string, gapKey: string): Placement {
  const gaps = { ...p.gaps };
  const from = gapOfChip(p, chipId);
  if (from) delete gaps[from];
  gaps[gapKey] = chipId;
  return { gaps };
}

export function removeFromGap(p: Placement, gapKey: string): Placement {
  const gaps = { ...p.gaps };
  delete gaps[gapKey];
  return { gaps };
}

export function returnChip(p: Placement, chipId: string): Placement {
  const from = gapOfChip(p, chipId);
  return from ? removeFromGap(p, from) : p;
}

export function bankChips(chips: readonly Chip[], p: Placement): Chip[] {
  const used = new Set(Object.values(p.gaps));
  return chips.filter((c) => !used.has(c.id));
}
