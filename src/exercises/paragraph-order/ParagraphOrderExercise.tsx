import { useMemo } from 'react';
import type { ExerciseViewProps } from '../types';
import { statusClasses, statusMark } from '../types';
import { slotKey } from '../../engine/evaluate';
import { shuffle } from '../../utils/shuffle';
import { useAppState } from '../../hooks/useAppState';
import { Card, cx } from '../../components/ui';

/**
 * Restore paragraph order (B2 reading task 4). Paragraphs are shown shuffled;
 * each gets a native <select> with its position. The first paragraph can be
 * fixed in place as a starting point. Selects instead of drag and drop: the
 * same on phones, desktops and with a keyboard or screen reader.
 */
export function ParagraphOrderExercise({ exercise, responses, onChange, checked, results, seed }: ExerciseViewProps<'paragraph-order'>) {
  const { t } = useAppState();
  const shuffled = useMemo(
    () => exercise.items.map((item, i) => shuffle(item.fixedFirst ? item.paragraphs.slice(1) : item.paragraphs, seed + i * 11)),
    [exercise, seed],
  );
  return (
    <div className="space-y-6">
      <p className="sr-only">{t.paragraphOrder.instructionsSr}</p>
      {exercise.items.map((item, i) => {
        const first = item.fixedFirst ? 2 : 1;
        const positions = Array.from({ length: item.paragraphs.length - first + 1 }, (_, k) => k + first);
        return (
          <div key={item.id} className="space-y-3">
            {item.fixedFirst && item.paragraphs[0] && (
              <Card className="space-y-1 border-l-4 border-l-slate-500">
                <p className="text-sm font-semibold">1. {t.paragraphOrder.fixed}</p>
                <p lang="et" className="text-lg leading-relaxed">{item.paragraphs[0].text}</p>
              </Card>
            )}
            <ul className="space-y-3">
              {shuffled[i]?.map((p) => {
                const key = slotKey(item.id, p.id);
                const status = results?.get(key)?.status;
                const id = `${exercise.id}-${key}`;
                return (
                  <li key={p.id} className={cx('space-y-2 rounded-xl border-2 p-3', status ? statusClasses(status) : 'border-slate-200 dark:border-slate-700')}>
                    <p lang="et" className="text-lg leading-relaxed">
                      {status && <span aria-hidden="true" className="mr-1">{statusMark(status)}</span>}
                      {p.text}
                    </p>
                    <label htmlFor={id} className="flex flex-wrap items-center gap-2 text-sm font-medium">
                      {t.paragraphOrder.position}
                      <select
                        id={id}
                        data-testid={`po-${key}`}
                        value={responses[key] ?? ''}
                        disabled={checked}
                        onChange={(e) => onChange(key, e.target.value || null)}
                        className="min-h-11 rounded-lg border-2 border-slate-300 bg-white px-2 text-base dark:border-slate-600 dark:bg-slate-900"
                      >
                        <option value="">{t.paragraphOrder.choose}</option>
                        {positions.map((n) => (
                          <option key={n} value={String(n)}>{n}</option>
                        ))}
                      </select>
                    </label>
                  </li>
                );
              })}
            </ul>
          </div>
        );
      })}
    </div>
  );
}
