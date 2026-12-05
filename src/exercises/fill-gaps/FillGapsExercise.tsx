import type { ExerciseViewProps } from '../types';
import { statusClasses, statusMark } from '../types';
import { parseGapText } from '../../engine/gapText';
import { slotKey } from '../../engine/evaluate';
import { useAppState } from '../../hooks/useAppState';
import { fmt } from '../../i18n';
import { cx } from '../../components/ui';

export function FillGapsExercise({ exercise, responses, onChange, checked, results }: ExerciseViewProps<'fill-gaps'>) {
  const { t } = useAppState();
  let n = 0;
  return (
    <ol className="space-y-4 text-lg leading-loose">
      {exercise.items.map((item) => (
        <li key={item.id}>
          {parseGapText(item.text).map((seg, i) => {
            if (seg.kind === 'text') return <span key={i}>{seg.value}</span>;
            n++;
            const key = slotKey(item.id, seg.id);
            const gap = item.gaps.find((g) => g.id === seg.id);
            const status = results?.get(key)?.status;
            const label = gap?.base ? fmt(t.fill.gapLabel, { n, base: gap.base }) : fmt(t.fill.gapLabelNoBase, { n });
            return (
              <span key={i} className="mx-1 inline-flex flex-wrap items-center gap-1">
                {status && <span aria-hidden="true">{statusMark(status)}</span>}
                <input
                  type="text"
                  data-testid={`input-${key}`}
                  aria-label={label + (status ? ` — ${t.exercise[status]}` : '')}
                  value={responses[key] ?? ''}
                  readOnly={checked}
                  autoComplete="off"
                  autoCorrect="off"
                  autoCapitalize="off"
                  spellCheck={false}
                  lang="et"
                  maxLength={60}
                  onChange={(e) => onChange(key, e.target.value)}
                  className={cx(
                    'min-h-10 w-40 rounded-lg border-2 bg-white px-2 text-base dark:bg-slate-900',
                    status ? statusClasses(status) : 'border-slate-400 dark:border-slate-500',
                  )}
                />
                {gap?.base && <span className="text-base text-slate-500 dark:text-slate-400">({gap.base})</span>}
              </span>
            );
          })}
        </li>
      ))}
    </ol>
  );
}
