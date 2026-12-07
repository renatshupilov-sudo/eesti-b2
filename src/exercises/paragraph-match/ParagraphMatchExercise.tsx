import type { ExerciseViewProps } from '../types';
import { statusClasses, statusMark } from '../types';
import { paragraphLabel, slotKey } from '../../engine/evaluate';
import { useAppState } from '../../hooks/useAppState';
import { cx } from '../../components/ui';

/**
 * Statement ↔ paragraph (B2 reading task 2). The passage with lettered
 * paragraphs is shown above by ExercisePage. Each statement gets a native
 * <select> of paragraph letters; a letter may be used for several statements.
 */
export function ParagraphMatchExercise({ exercise, responses, onChange, checked, results }: ExerciseViewProps<'paragraph-match'>) {
  const { t } = useAppState();
  const count = exercise.passage?.paragraphs.length ?? 0;
  const letters = Array.from({ length: count }, (_, i) => i + 1);
  const allowsUnused = exercise.items.some(item => item.statements.some(st => st.paragraph === 0));
  return (
    <div className="space-y-6">
      <p className="sr-only">{allowsUnused ? t.paragraphMatch.instructionsUnusedSr : t.paragraphMatch.instructionsSr}</p>
      {exercise.items.map((item) => (
        <ol key={item.id} className="space-y-3">
          {item.statements.map((st, i) => {
            const key = slotKey(item.id, st.id);
            const status = results?.get(key)?.status;
            const id = `${exercise.id}-${key}`;
            return (
              <li key={st.id} className={cx('grid gap-2 rounded-xl border-2 p-3 sm:grid-cols-[1fr_9rem] sm:items-center', status ? statusClasses(status) : 'border-slate-200 dark:border-slate-700')}>
                <label htmlFor={id} className="text-base" lang="et">
                  {status && <span aria-hidden="true" className="mr-1">{statusMark(status)}</span>}
                  <span className="mr-1 font-semibold">{i + 1}.</span>
                  {st.text}
                </label>
                <select
                  id={id}
                  data-testid={`pm-${key}`}
                  value={responses[key] ?? ''}
                  disabled={checked}
                  onChange={(e) => onChange(key, e.target.value || null)}
                  className="min-h-11 w-full rounded-lg border-2 border-slate-300 bg-white px-2 text-base dark:border-slate-600 dark:bg-slate-900"
                >
                  <option value="">{t.paragraphMatch.choose}</option>
                  {allowsUnused && <option value="0">{t.paragraphMatch.unused}</option>}
                  {letters.map((n) => (
                    <option key={n} value={String(n)}>
                      {t.paragraphMatch.paragraph} {paragraphLabel(n)}
                    </option>
                  ))}
                </select>
              </li>
            );
          })}
        </ol>
      ))}
    </div>
  );
}
