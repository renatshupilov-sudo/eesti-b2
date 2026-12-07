import type { Exercise } from '../../types/content';
import { normalizeAnswer } from '../../engine/normalize';

const key = (text: string) => normalizeAnswer(text, { caseSensitive: false });

// LINT-003: common absolute wording that may give away a distractor.
// Explicit forms rather than stems: e.g. igav and kõikuma are not markers.
const ABSOLUTE_MARKERS = [
  'kõik', 'kõigi', 'kõigis', 'kõigil', 'kõigile', 'kõigist',
  'iga', 'igal', 'igas', 'igast', 'ainult', 'üksnes', 'alati',
  'mitte kunagi', 'täielikult', 'ainuke', 'ainus',
] as const;
const absolutePattern = new RegExp(
  '(?<![\\p{L}\\p{M}\\p{N}_])(?:' + ABSOLUTE_MARKERS.join('|') + ')(?![\\p{L}\\p{M}\\p{N}_])', 'u',
);
const hasAbsoluteMarker = (text: string) => absolutePattern.test(key(text));

/** A gap starts a sentence only at the beginning of its text or after . ! ?.
 * Whitespace is ignored; semicolons, colons and commas are not boundaries.
 * Ignore options starting with uncased characters (numbers, punctuation).
 */
export function startsSentence(text: string, gapId: string): boolean {
  const pos = text.indexOf('{{' + gapId + '}}');
  if (pos < 0) return false;
  const before = text.slice(0, pos).trimEnd();
  return before.length === 0 || /[.!?]$/.test(before);
}

export function lintOptions(ex: Exercise): { errors: string[]; warnings: string[] } {
  const errors: string[] = [];
  const warnings: string[] = [];
  const counts = new Map<string, number>();
  const checkDuplicates = (options: readonly string[], where: string) => {
    const seen = new Set<string>();
    const reported = new Set<string>();
    for (const option of options) {
      const normalized = key(option);
      if (seen.has(normalized) && !reported.has(normalized)) {
        errors.push(where + ': duplicate option (case-insensitive) "' + normalized + '"');
        reported.add(normalized);
      }
      seen.add(normalized);
    }
  };
  const countWrong = (options: readonly string[]) => {
    // Count appearances in distinct gaps/questions, not repeated rows in one broken list.
    for (const option of new Set(options.map(key))) counts.set(option, (counts.get(option) ?? 0) + 1);
  };
  if (ex.type === 'dropdown') {
    for (const item of ex.items) {
      for (const gap of item.gaps) {
        const options = gap.options ?? [];
        const where = item.id + '/' + gap.id;
        checkDuplicates(options, where);
        const initial = startsSentence(item.text, gap.id);
        if (item.text.includes('{{' + gap.id + '}}')) {
          for (const option of options) {
            const first = option.normalize('NFC').trim().charAt(0);
            if (initial ? /\p{Ll}/u.test(first) : /\p{Lu}/u.test(first)) {
              errors.push(where + ': option capitalization: expected ' + (initial ? 'uppercase' : 'lowercase') + ' initial letter in "' + option + '"');
            }
          }
        }
        const accepted = new Set(gap.answers.map(a => normalizeAnswer(a, ex.answerPolicy)));
        countWrong(options.filter(o => !accepted.has(normalizeAnswer(o, ex.answerPolicy))));
      }
    }
  } else if (ex.type === 'multiple-choice') {
    let longest = 0;
    let shortest = 0;
    let markedWrong = 0, wrongTotal = 0, markedCorrect = 0, correctTotal = 0;
    for (const item of ex.items) {
      // Existing cross-check also validates option IDs and membership of the key.
      checkDuplicates(item.options.map(o => o.text), item.id);
      const correct = item.options.find(o => o.id === item.correct);
      const wrong = item.options.filter(o => o.id !== item.correct);
      countWrong(wrong.map(o => o.text));
      wrongTotal += wrong.length;
      markedWrong += wrong.filter(o => hasAbsoluteMarker(o.text)).length;
      if (correct) {
        correctTotal++;
        if (hasAbsoluteMarker(correct.text)) markedCorrect++;
      }
      const length = (s: string) => Array.from(key(s)).length;
      if (correct && wrong.length && wrong.every(o => length(correct.text) > length(o.text))) longest++;
      if (correct && wrong.length && wrong.every(o => length(correct.text) < length(o.text))) shortest++;
    }
    // Compare proportions, not raw counts: MC usually has more wrong options than keys.
    // Count each option once even if it contains several markers.
    if (markedWrong > 2 && correctTotal > 0 && markedWrong * correctTotal > markedCorrect * wrongTotal) {
      warnings.push('absolute markers in distractors ' + markedWrong + '/' + wrongTotal
        + ' versus correct options ' + markedCorrect + '/' + correctTotal + ' (LINT-003)');
    }
    if (ex.items.length && longest * 2 >= ex.items.length) {
      warnings.push('correct option is strictly longest in ' + longest + '/' + ex.items.length + ' questions (>=50%)');
    }
    if (ex.items.length && shortest * 2 >= ex.items.length) {
      warnings.push('correct option is strictly shortest in ' + shortest + '/' + ex.items.length + ' questions (>=50%)');
    }
  }
  for (const [option, count] of counts) {
    if (count > 2) warnings.push('distractor "' + option + '" occurs in ' + count + ' gaps/questions (maximum recommended: 2)');
  }
  return { errors, warnings };
}
