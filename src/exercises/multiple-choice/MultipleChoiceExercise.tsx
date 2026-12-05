import { useMemo } from 'react';
import type { ExerciseViewProps } from '../types';
import { statusClasses, statusMark } from '../types';
import { shuffle } from '../../utils/shuffle';
import { cx } from '../../components/ui';

export function MultipleChoiceExercise({ exercise, responses, onChange, checked, results, seed }: ExerciseViewProps<'multiple-choice'>) {
  const shuffled = useMemo(
    () => exercise.items.map((item, i) => ({ ...item, options: shuffle(item.options, seed + i * 17) })),
    [exercise, seed],
  );
  return (
    <ol className="space-y-5">
      {shuffled.map((item, idx) => {
        const status = results?.get(item.id)?.status;
        return (
          <li key={item.id}>
            <fieldset className={cx('rounded-xl border-2 p-4', status ? statusClasses(status) : 'border-slate-200 dark:border-slate-700')}>
              <legend className="px-1 text-base font-semibold">
                {status && <span aria-hidden="true" className="mr-1">{statusMark(status)}</span>}
                {idx + 1}. {item.prompt}
              </legend>
              <div className="mt-2 grid gap-2">
                {item.options.map((o) => {
                  const isCorrectOption = checked && o.id === item.correct;
                  return (
                    <label
                      key={o.id}
                      className={cx(
                        'flex min-h-11 cursor-pointer items-center gap-3 rounded-lg border px-3 py-2 text-base',
                        isCorrectOption ? 'border-green-600 font-semibold' : 'border-slate-200 dark:border-slate-700',
                        checked && 'cursor-default',
                      )}
                    >
                      <input
                        type="radio"
                        name={`${exercise.id}-${item.id}`}
                        value={o.id}
                        checked={responses[item.id] === o.id}
                        disabled={checked}
                        onChange={() => onChange(item.id, o.id)}
                        className="h-5 w-5 accent-brand-600"
                      />
                      <span>{o.text}</span>
                    </label>
                  );
                })}
              </div>
            </fieldset>
          </li>
        );
      })}
    </ol>
  );
}
