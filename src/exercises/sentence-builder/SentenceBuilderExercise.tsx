import { useMemo, useState } from 'react';
import type { ExerciseViewProps } from '../types';
import { statusClasses, statusMark } from '../types';
import { formatSentence, joinTokens } from '../../engine/normalize';
import { shuffle } from '../../utils/shuffle';
import { useAppState } from '../../hooks/useAppState';
import { fmt } from '../../i18n';
import { Button, cx } from '../../components/ui';

/**
 * Learner taps words to build the sentence; tapping a placed word removes it.
 * Works the same with mouse, touch and keyboard. Correctness is checked against
 * the list of accepted word orders in the data (Estonian word order is flexible).
 */
export function SentenceBuilderExercise({ exercise, responses, onChange, checked, results, seed }: ExerciseViewProps<'sentence-builder'>) {
  const { t } = useAppState();
  const order = useMemo(
    () => exercise.items.map((item, i) => shuffle(item.tokens.map((_, idx) => idx), seed + i * 13)),
    [exercise, seed],
  );
  /** itemId -> indices of tokens in the order the learner placed them */
  const [built, setBuilt] = useState<Record<string, number[]>>(() => {
    const restored: Record<string, number[]> = {};
    for (const item of exercise.items) {
      const answer = responses[item.id];
      if (!answer) continue;
      const remaining = new Set(item.tokens.map((_, i) => i));
      const indices: number[] = [];
      let rest = answer;
      while (rest.length) {
        const index = [...remaining].find(i => {
          const token = item.tokens[i]!;
          const prefix = indices.length && !/^[,.;:!?]/.test(token) ? ' ' + token : token;
          return rest.startsWith(prefix) && (rest.length === prefix.length || /^[ ,.;:!?]/.test(rest.slice(prefix.length)));
        });
        if (index === undefined) break;
        const token = item.tokens[index]!;
        rest = rest.slice(token.length + (indices.length && !/^[,.;:!?]/.test(token) ? 1 : 0));
        indices.push(index); remaining.delete(index);
      }
      if (!rest && joinTokens(indices.map(i => item.tokens[i]!)) === answer) restored[item.id] = indices;
    }
    return restored;
  });

  const update = (itemId: string, tokens: readonly string[], next: number[]) => {
    setBuilt((b) => ({ ...b, [itemId]: next }));
    onChange(itemId, next.length ? joinTokens(next.map((i) => tokens[i] as string)) : null);
  };

  return (
    <ol className="space-y-6">
      {exercise.items.map((item, itemIdx) => {
        const placed = built[item.id] ?? [];
        const status = results?.get(item.id)?.status;
        const remaining = (order[itemIdx] ?? []).filter((i) => !placed.includes(i));
        return (
          <li key={item.id} className="space-y-3">
            <div
              data-testid={`sentence-${item.id}`}
              className={cx(
                'flex min-h-14 flex-wrap items-center gap-2 rounded-xl border-2 p-3',
                status ? statusClasses(status) : 'border-dashed border-slate-300 dark:border-slate-600',
              )}
            >
              <span className="sr-only">{t.sentence.yourSentence}:</span>
              {status && <span aria-hidden="true">{statusMark(status)}</span>}
              {placed.length === 0 && <span className="text-slate-500">{t.sentence.placeholder}</span>}
              {placed.map((tokenIdx, pos) => (
                <button
                  key={tokenIdx}
                  type="button"
                  disabled={checked}
                  aria-label={fmt(t.sentence.removeWord, { word: item.tokens[tokenIdx] as string })}
                  onClick={() => update(item.id, item.tokens, placed.filter((p) => p !== tokenIdx))}
                  className="min-h-10 rounded-lg border border-brand-500 bg-brand-50 px-3 text-base font-medium text-brand-700 dark:bg-slate-800 dark:text-sky-200"
                >
                  {pos === 0 ? formatSentence([item.tokens[tokenIdx] as string], '') : item.tokens[tokenIdx]}
                </button>
              ))}
              {placed.length > 0 && <span className="text-lg font-semibold">{item.punctuation}</span>}
            </div>
            {placed.length > 0 && (
              <p className="text-base text-slate-700 dark:text-slate-300" aria-live="polite">
                {formatSentence(
                  placed.map((i) => item.tokens[i] as string),
                  item.punctuation,
                )}
              </p>
            )}
            <div className="flex flex-wrap items-center gap-2" aria-label={t.sentence.words} role="group">
              {remaining.map((tokenIdx) => (
                <button
                  key={tokenIdx}
                  type="button"
                  disabled={checked}
                  data-token={item.tokens[tokenIdx]}
                  aria-label={fmt(t.sentence.addWord, { word: item.tokens[tokenIdx] as string })}
                  onClick={() => update(item.id, item.tokens, [...placed, tokenIdx])}
                  className="min-h-11 rounded-lg border-2 border-slate-300 bg-white px-3 text-base font-medium shadow-sm hover:border-brand-500 dark:border-slate-600 dark:bg-slate-900"
                >
                  {item.tokens[tokenIdx]}
                </button>
              ))}
              {placed.length > 0 && !checked && (
                <Button variant="ghost" onClick={() => update(item.id, item.tokens, [])}>
                  {t.sentence.clear}
                </Button>
              )}
            </div>
            {checked && item.translation && (
              <p className="text-sm text-slate-600 dark:text-slate-400">
                {t.sentence.translation}: <span lang="ru">{item.translation.ru}</span>
              </p>
            )}
          </li>
        );
      })}
    </ol>
  );
}
