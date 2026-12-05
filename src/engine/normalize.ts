export interface NormalizeOptions {
  caseSensitive: boolean;
}

/**
 * Normalises a typed or selected answer before comparison.
 *
 * What IS forgiven: surrounding whitespace, repeated inner whitespace,
 * Unicode composition differences (õ typed as o + combining tilde),
 * and letter case unless the exercise is caseSensitive.
 *
 * What is NOT forgiven: endings, letters, diacritics (o ≠ õ) and punctuation,
 * because these are usually exactly what the exercise trains.
 */
export function normalizeAnswer(value: string, { caseSensitive }: NormalizeOptions): string {
  const collapsed = value.normalize('NFC').trim().replace(/\s+/g, ' ');
  return caseSensitive ? collapsed : collapsed.toLocaleLowerCase('et');
}

export function isAccepted(given: string, accepted: readonly string[], options: NormalizeOptions): boolean {
  const g = normalizeAnswer(given, options);
  if (g === '') return false;
  return accepted.some((a) => normalizeAnswer(a, options) === g);
}

/** Joins sentence-builder tokens: "ma , sest" -> "ma, sest". */
export function joinTokens(tokens: readonly string[]): string {
  return tokens.join(' ').replace(/\s+([,.;:!?])/g, '$1');
}

/** Normalised form used to compare sentence-builder answers. */
export function sentenceKey(sentence: string): string {
  return joinTokens(sentence.normalize('NFC').trim().split(/\s+/)).toLocaleLowerCase('et');
}

export function capitalizeFirst(s: string): string {
  return s.length === 0 ? s : s.charAt(0).toLocaleUpperCase('et') + s.slice(1);
}

/** Display form of a built sentence: capitalised, with final punctuation. */
export function formatSentence(tokens: readonly string[], punctuation: string): string {
  if (tokens.length === 0) return '';
  return capitalizeFirst(joinTokens(tokens)) + punctuation;
}
