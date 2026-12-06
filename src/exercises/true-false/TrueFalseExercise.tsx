import type { ExerciseViewProps } from '../types';
import { statusClasses, statusMark } from '../types';
import { slotKey } from '../../engine/evaluate';
import { useAppState } from '../../hooks/useAppState';
import { cx } from '../../components/ui';

/**
 * Õige / vale. The passage is shown above by ExercisePage. Each statement is a
 * fieldset with two radio buttons, values "true" and "false".
 */
export function TrueFalseExercise({ exercise, responses, onChange, checked, results }: ExerciseViewProps<'true-false'>) {
  const { t } = useAppState();
  return (
    <div className="space-y-6">
      <p className="sr-only">{t.trueFalse.instructionsSr}</p>
      {exercise.items.map((item) => (
        <ol key={item.id} className="space-y-3">
          {item.statements.map((st, i) => {
            const key = slotKey(item.id, st.id);
            const status = results?.get(key)?.status;
            return (
              <li key={st.id}>
                <fieldset className={cx('grid gap-2 rounded-xl border-2 p-3 sm:grid-cols-[1fr_auto] sm:items-center', status ? statusClasses(status) : 'border-slate-200 dark:border-slate-700')}>
                  <legend className="sr-only">{`${i + 1}. ${st.text}`}</legend>
                  <p className="text-base" lang="et" aria-hidden="true">
                    {status && <span className="mr-1">{statusMark(status)}</span>}
                    <span className="mr-1 font-semibold">{i + 1}.</span>
                    {st.text}
                  </p>
                  <div className="flex gap-2">
                    {(['true', 'false'] as const).map((v) => {
                      const isCorrect = checked && String(st.answer) === v;
                      return (
                        <label
                          key={v}
                          className={cx(
                            'flex min-h-11 cursor-pointer items-center gap-2 rounded-lg border px-3 py-2 text-base',
                            isCorrect ? 'border-green-600 font-semibold' : 'border-slate-300 dark:border-slate-600',
                            checked && 'cursor-default',
                          )}
                        >
                          <input
                            type="radio"
                            name={`${exercise.id}-${key}`}
                            value={v}
                            data-testid={`tf-${key}-${v}`}
                            checked={responses[key] === v}
                            disabled={checked}
                            onChange={() => onChange(key, v)}
                            className="h-5 w-5 accent-brand-600"
                          />
                          {t.trueFalse[v]}
                        </label>
                      );
                    })}
                  </div>
                </fieldset>
              </li>
            );
          })}
        </ol>
      ))}
    </div>
  );
}
