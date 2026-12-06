import type { ExerciseViewProps } from '../types';
import { statusClasses, statusMark } from '../types';
import { parseGapText } from '../../engine/gapText';
import { paragraphLabel, slotKey } from '../../engine/evaluate';
import { useAppState } from '../../hooks/useAppState';
import { fmt } from '../../i18n';
import { Card, cx } from '../../components/ui';

/**
 * Sentence bank (B2 reading task 4). The lettered bank is shown first, then the
 * text with a native <select> of letters in every gap. One sentence is extra.
 */
export function SentenceBankExercise({ exercise, responses, onChange, checked, results }: ExerciseViewProps<'sentence-bank'>) {
  const { t } = useAppState();
  let n = 0;
  return (
    <div className="space-y-6">
      <p className="sr-only">{t.sentenceBank.instructionsSr}</p>
      {exercise.items.map((item) => (
        <div key={item.id} className="space-y-4">
          <Card className="space-y-2 border-l-4 border-l-slate-500">
            <h3 className="text-base font-semibold">{t.sentenceBank.bank}</h3>
            <ol className="space-y-2 text-base" lang="et">
              {item.sentences.map((s, i) => (
                <li key={s.id} data-testid={`sb-sentence-${paragraphLabel(i + 1)}`}>
                  <strong className="mr-2">{paragraphLabel(i + 1)}</strong>
                  {s.text}
                </li>
              ))}
            </ol>
          </Card>
          <div className="space-y-3 text-lg leading-loose" lang="et">
            {item.paragraphs.map((para, pi) => (
              <p key={pi}>
                {parseGapText(para).map((seg, si) => {
                  if (seg.kind === 'text') return <span key={si}>{seg.value}</span>;
                  n++;
                  const key = slotKey(item.id, seg.id);
                  const status = results?.get(key)?.status;
                  return (
                    <span key={si} className="mx-1 inline-flex items-center gap-1">
                      {status && <span aria-hidden="true">{statusMark(status)}</span>}
                      <span className="text-sm font-semibold" aria-hidden="true">({n})</span>
                      <select
                        data-testid={`sb-${key}`}
                        aria-label={fmt(t.sentenceBank.gapLabel, { n }) + (status ? ` — ${t.exercise[status]}` : '')}
                        value={responses[key] ?? ''}
                        disabled={checked}
                        onChange={(e) => onChange(key, e.target.value || null)}
                        className={cx(
                          'min-h-10 rounded-lg border-2 bg-white px-2 text-base dark:bg-slate-900',
                          status ? statusClasses(status) : 'border-slate-400 dark:border-slate-500',
                        )}
                      >
                        <option value="">{t.sentenceBank.choose}</option>
                        {item.sentences.map((s, i) => (
                          <option key={s.id} value={s.id}>
                            {t.sentenceBank.sentence} {paragraphLabel(i + 1)}
                          </option>
                        ))}
                      </select>
                    </span>
                  );
                })}
              </p>
            ))}
          </div>
        </div>
      ))}
    </div>
  );
}
