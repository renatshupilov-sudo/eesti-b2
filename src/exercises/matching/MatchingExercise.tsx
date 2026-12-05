import { useMemo } from 'react';
import type { ExerciseViewProps } from '../types';
import { statusClasses, statusMark } from '../types';
import { slotKey } from '../../engine/evaluate';
import { shuffle } from '../../utils/shuffle';
import { useAppState } from '../../hooks/useAppState';
import { cx } from '../../components/ui';

/**
 * Matching with one native <select> per word: accessible, works the same on
 * phones and desktops. A meaning already chosen for another word stays
 * selectable (choosing it twice is simply wrong for one of them), so no
 * answer is revealed by elimination before "Kontrolli".
 */
export function MatchingExercise({ exercise, responses, onChange, checked, results, seed }: ExerciseViewProps<'matching'>) {
  const { t } = useAppState();
  const rights = useMemo(() => exercise.items.map((item, i) => shuffle(item.pairs, seed + i * 7)), [exercise, seed]);
  return (
    <div className="space-y-6">
      <p className="sr-only">{t.matching.instructionsSr}</p>
      {exercise.items.map((item, i) => (
        <ul key={item.id} className="space-y-3">
          {item.pairs.map((pair) => {
            const key = slotKey(item.id, pair.id);
            const status = results?.get(key)?.status;
            const id = `${exercise.id}-${key}`;
            return (
              <li key={pair.id} className={cx('grid gap-2 rounded-xl border-2 p-3 sm:grid-cols-[12rem_1fr] sm:items-center', status ? statusClasses(status) : 'border-slate-200 dark:border-slate-700')}>
                <label htmlFor={id} className="text-base font-semibold" lang="et">
                  {status && <span aria-hidden="true" className="mr-1">{statusMark(status)}</span>}
                  {pair.left}
                </label>
                <select
                  id={id}
                  data-testid={`match-${key}`}
                  value={responses[key] ?? ''}
                  disabled={checked}
                  onChange={(e) => onChange(key, e.target.value || null)}
                  className="min-h-11 w-full rounded-lg border-2 border-slate-300 bg-white px-2 text-base dark:border-slate-600 dark:bg-slate-900"
                >
                  <option value="">{t.matching.choose}</option>
                  {rights[i]?.map((r) => (
                    <option key={r.id} value={r.id}>
                      {r.right}
                    </option>
                  ))}
                </select>
              </li>
            );
          })}
        </ul>
      ))}
    </div>
  );
}
