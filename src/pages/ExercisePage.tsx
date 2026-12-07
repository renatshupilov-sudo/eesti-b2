import { loadExerciseDraft, saveExerciseDraft, deleteExerciseDraft } from '../services/storage/exerciseDrafts';
import { selectCheck } from '../services/storage/delayedChecks';
import { exercises } from '../services/content';
import { AudioSource } from '../components/AudioSource';
import { NarrationPlayer } from '../components/NarrationPlayer';
import { SynthListening } from '../components/SynthListening';
import { useMemo, useState, useRef, useEffect, type ComponentType } from 'react';
import type { Exercise } from '../types/content';
import { getExercise } from '../services/content';
import { evaluateExercise, paragraphLabel, summarize, type Responses, type SlotResult } from '../engine/evaluate';
import { exerciseViews } from '../exercises/registry';
import type { ExerciseViewProps } from '../exercises/types';
import { useAppState } from '../hooks/useAppState';
import { href } from '../hooks/useHashRoute';
import { loc } from '../i18n';
import { newSeed } from '../utils/shuffle';
import { Button, Card, PageTitle } from '../components/ui';
import { ExerciseMeta } from '../components/ExerciseMeta';
import { Explanations, ResultSummary } from '../components/ResultPanel';
import { NotFoundPage } from './NotFoundPage';

export function ExercisePage({ id, seed, checkTopic }: { id: string; seed?: number; checkTopic?: string }) {
  const exercise = getExercise(id);
  if (!exercise) return <NotFoundPage message="exercise" />;
  return <ExercisePlayer key={exercise.id + ':' + exercise.version + ':' + (checkTopic ?? '')} exercise={exercise} initialSeed={seed} checkTopic={checkTopic} />;
}

export function ExercisePlayer({ exercise, initialSeed, checkTopic, reviewMode = false }: { exercise: Exercise; initialSeed?: number; checkTopic?: string; reviewMode?: boolean }) {
  const { t, lang, record, persistence, state } = useAppState();
  const [attempt, setAttempt] = useState(0);
  // Delayed checks and explicit seeded views are independent of ordinary practice drafts.
  const ordinary = !reviewMode && checkTopic === undefined && initialSeed === undefined;
  const [loaded] = useState(() => ordinary ? loadExerciseDraft(exercise) : { status: 'empty' as const, draft: undefined });
  const [draftFailed, setDraftFailed] = useState(loaded.status === 'failed');
  const [seed, setSeed] = useState(() => loaded.draft?.seed ?? initialSeed ?? newSeed());
  const [responses, setResponses] = useState<Responses>(loaded.draft?.responses ?? {});
  const [results, setResults] = useState<SlotResult[] | null>(null);

  const row = checkTopic ? state.delayedChecks?.[checkTopic] : undefined;
  const selected = row && !row.completed && row.dueAt <= Date.now() ? selectCheck(row, exercises, (state.firstAttempts ?? state.attempts).map(a => a.exerciseId)) : null;
  const activeCheck = attempt === 0 && selected?.exercise.id === exercise.id;
  const resultMap = useMemo(() => (results ? new Map(results.map((r) => [r.key, r])) : null), [results]);
  const View = exerciseViews[exercise.type] as ComponentType<ExerciseViewProps<typeof exercise.type>>;

  useEffect(() => {
    if (ordinary && loaded.status === 'empty') setDraftFailed(!saveExerciseDraft(exercise, seed, {}));
    // Initial mount only; subsequent edits and retries write synchronously.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  const responseRef = useRef(responses);
  const onChange = (key: string, value: string | null) => {
    const next = { ...responseRef.current, [key]: value };
    responseRef.current = next;
    setResponses(next);
    if (ordinary) setDraftFailed(!saveExerciseDraft(exercise, seed, next));
  };

  const check = () => {
    const evaluated = evaluateExercise(exercise, responses);
    setResults(evaluated);
    if (!reviewMode) record(exercise, evaluated, activeCheck ? checkTopic : undefined);
    if (ordinary) setDraftFailed(!deleteExerciseDraft(exercise));
  };

  const retry = () => {
    responseRef.current = {};
    setResponses({});
    setResults(null);
    setSeed(seed + 1);
    if (ordinary) setDraftFailed(!saveExerciseDraft(exercise, seed + 1, {}));
    setAttempt((a) => a + 1);
  };

  return (
    <article className="space-y-6">
      <div>
        <a href={href(reviewMode ? '/ulevaatus' : `/${exercise.skill}`)} className="text-sm text-brand-600 hover:underline dark:text-sky-400">
          ← {t.exercise.backToList}
        </a>
      </div>
      <PageTitle lead={loc(exercise.instruction, lang)}>
        <span lang="et">{exercise.title.et}</span>
        {lang === 'ru' && <span className="mt-1 block text-base font-normal text-slate-600 dark:text-slate-400">{exercise.title.ru}</span>}
      </PageTitle>
      <ExerciseMeta exercise={exercise} />
      {loaded.status === 'outdated' && <p role="status" data-testid="draft-outdated" className="text-sm text-amber-800 dark:text-amber-200">{t.exerciseDraft.outdated}</p>}
      {loaded.status === 'restored' && Object.values(loaded.draft?.responses ?? {}).some(value => value !== null && value.trim() !== '') && <p role="status" data-testid="draft-restored" className="text-sm text-slate-600 dark:text-slate-400">{t.exerciseDraft.restored}</p>}
      {draftFailed && <p role="alert" className="text-sm text-red-800 dark:text-red-200">{t.exerciseDraft.failed}</p>}
      {activeCheck && <p className="text-sm text-slate-600 dark:text-slate-400">{selected?.fallback ? t.delayed.fallback : t.delayed.transfer}</p>}

      {exercise.audio && <AudioSource audio={exercise.audio} />}
      {exercise.synthAudio && <SynthListening audio={exercise.synthAudio} checked={results !== null} source={exercise.source} />}
      {exercise.narration && exercise.passage && <NarrationPlayer narration={exercise.narration} />}

      {exercise.passage && (
        <Card>
          <h2 className="mb-3 text-xl font-semibold" lang="et">{exercise.passage.title}</h2>
          <div className="space-y-3 text-lg leading-relaxed" lang="et">
            {exercise.passage.paragraphs.map((p, i) =>
              exercise.type === 'paragraph-match' ? (
                <p key={i} data-testid={`passage-paragraph-${i + 1}`}>
                  <strong className="mr-2" aria-label={`${t.paragraphMatch.paragraph} ${paragraphLabel(i + 1)}`}>{paragraphLabel(i + 1)}</strong>
                  {p}
                </p>
              ) : (
                <p key={i}>{p}</p>
              ),
            )}
          </div>
        </Card>
      )}

      <Card>
        <div lang="et">
          <View
            key={attempt}
            exercise={exercise as never}
            responses={responses}
            onChange={onChange}
            checked={results !== null}
            results={resultMap}
            seed={seed}
          />
        </div>
        <div className="mt-6 flex flex-wrap gap-3">
          <Button onClick={check} disabled={results !== null}>
            {t.exercise.check}
          </Button>
          <Button variant="secondary" onClick={retry} disabled={results === null}>
            {t.exercise.retry}
          </Button>
        </div>
      </Card>

      {results && (
        <section aria-label={t.exercise.result} className="space-y-4">
          <ResultSummary summary={summarize(results)} />
          <Explanations results={results} includeCorrect={reviewMode} />
          {reviewMode ? null : persistence === 'saved' ? (
            <p className="text-sm text-slate-600 dark:text-slate-400" data-testid="saved-note">{t.exercise.savedNote}</p>
          ) : (
            <p role="status" className="text-sm text-amber-900 dark:text-amber-200" data-testid="saved-note">
              {persistence === 'protected' ? t.settings.storageProtected : t.exercise.notSavedNote}
            </p>
          )}
        </section>
      )}

      <p className="text-xs text-slate-500 dark:text-slate-400">
        {t.exercise.reviewStatus}: {t.review[exercise.review.status]}. {exercise.review.status === 'validated' && t.exercise.reviewNote}{' '}
        {t.exercise.source}: {exercise.source.name}.
      </p>
    </article>
  );
}
