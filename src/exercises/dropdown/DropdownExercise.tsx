import { useMemo } from 'react';
import type { ExerciseViewProps } from '../types';
import { statusClasses, statusMark } from '../types';
import { parseGapText } from '../../engine/gapText';
import { slotKey } from '../../engine/evaluate';
import { shuffle } from '../../utils/shuffle';
import { useAppState } from '../../hooks/useAppState';
import { fmt } from '../../i18n';
import { cx } from '../../components/ui';

export function DropdownExercise({ exercise, responses, onChange, checked, results, seed }: ExerciseViewProps<'dropdown'>) {
  const { t } = useAppState();
  const optionsByGap = useMemo(() => {
    const map = new Map<string, string[]>();
    exercise.items.forEach((item, i) =>
      item.gaps.forEach((gap, j) => map.set(slotKey(item.id, gap.id), shuffle(gap.options ?? [], seed + i * 31 + j))),
    );
    return map;
  }, [exercise, seed]);

  let n = 0;
  return (
    <ol className="space-y-4 text-lg leading-loose">
      {exercise.items.map((item) => (
        <li key={item.id}>
          {parseGapText(item.text).map((seg, i) => {
            if (seg.kind === 'text') return <span key={i}>{seg.value}</span>;
            n++;
            const key = slotKey(item.id, seg.id);
            const status = results?.get(key)?.status;
            return (
              <span key={i} className="mx-1 inline-flex items-center gap-1">
                {status && <span aria-hidden="true">{statusMark(status)}</span>}
                <select
                  data-testid={`select-${key}`}
                  aria-label={fmt(t.dropdown.gapLabel, { n }) + (status ? ` — ${t.exercise[status]}` : '')}
                  value={responses[key] ?? ''}
                  disabled={checked}
                  onChange={(e) => onChange(key, e.target.value || null)}
                  className={cx(
                    'min-h-10 rounded-lg border-2 bg-white px-2 text-base dark:bg-slate-900',
                    status ? statusClasses(status) : 'border-slate-400 dark:border-slate-500',
                  )}
                >
                  <option value="">{t.dropdown.choose}</option>
                  {optionsByGap.get(key)?.map((o) => (
                    <option key={o} value={o}>
                      {o}
                    </option>
                  ))}
                </select>
              </span>
            );
          })}
        </li>
      ))}
    </ol>
  );
}
