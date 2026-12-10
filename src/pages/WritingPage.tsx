import { useEffect, useMemo, useRef, useState } from 'react';
import { useAppState } from '../hooks/useAppState';
import { href, ROUTES } from '../hooks/useHashRoute';
import { fmt } from '../i18n';
import { countWords, criteriaFor, getWritingTask, wordBand, type WritingTask } from '../services/content/writingTasks';
import { buildFeedbackPrompt } from '../services/content/writingFeedbackPrompt';
import { connectorsIn, runTaskChecks, runWritingChecks, type CheckResult, type TaskCheck } from '../services/content/writingCheck';
import { PHRASES, usedPhraseKeys } from '../services/content/writingPhrases';
import { writingSamples } from '../services/exam/writingSamples';
import { clearDrafts, deleteDraft, loadDrafts, saveDraft } from '../services/storage/writingDrafts';
import type { StorageSource } from '../services/storage/storage';
import { Badge, Card, PageTitle, cx } from '../components/ui';

export function WritingPage({ id }: { id: string }) {
  const { t } = useAppState();
  const task = getWritingTask(id);
  if (!task) return <p>{t.writing.notFound}</p>;
  return <WritingEditor key={task.id} task={task} />;
}

function formatTime(sec: number): string {
  const m = Math.floor(sec / 60);
  const s = sec % 60;
  return `${m}:${String(s).padStart(2, '0')}`;
}

function Timer({ minutes }: { minutes: number }) {
  const { t } = useAppState();
  // The countdown follows the wall clock (a deadline), not a tick counter: browsers
  // throttle timers in background tabs, so counting ticks would fall behind real time.
  const [leftMs, setLeftMs] = useState(minutes * 60_000);
  const [endsAt, setEndsAt] = useState<number | null>(null);
  const running = endsAt !== null;
  useEffect(() => {
    if (endsAt === null) return;
    const tick = () => {
      const rest = Math.max(0, endsAt - Date.now());
      setLeftMs(rest);
      if (rest === 0) setEndsAt(null);
    };
    tick();
    const timer = setInterval(tick, 250);
    document.addEventListener('visibilitychange', tick);
    window.addEventListener('focus', tick);
    return () => {
      clearInterval(timer);
      document.removeEventListener('visibilitychange', tick);
      window.removeEventListener('focus', tick);
    };
  }, [endsAt]);
  const left = Math.ceil(leftMs / 1000);
  const toggle = () => {
    if (endsAt === null) setEndsAt(Date.now() + leftMs);
    else {
      setLeftMs(Math.max(0, endsAt - Date.now()));
      setEndsAt(null);
    }
  };
  const btn = 'min-h-11 rounded-lg border-2 border-slate-300 px-3 text-sm font-semibold dark:border-slate-600';
  return (
    <div className="flex flex-wrap items-center gap-2" aria-label={t.writing.timer}>
      <span className="font-mono text-2xl tabular-nums" data-testid="writing-timer" role="timer" aria-live="off">
        {formatTime(left)}
      </span>
      <button type="button" className={btn} onClick={toggle} disabled={left === 0}>
        {running ? t.writing.pause : t.writing.start}
      </button>
      <button type="button" className={btn} onClick={() => { setEndsAt(null); setLeftMs(minutes * 60_000); }}>
        {t.writing.reset}
      </button>
      {left === 0 && <span role="status" className="font-semibold text-red-700 dark:text-red-400">{t.writing.timeUp}</span>}
    </div>
  );
}

export function WritingEditor({ task, storage }: { task: WritingTask; storage?: StorageSource }) {
  const { t, lang } = useAppState();
  const source = storage ?? (() => globalThis.localStorage);
  const initial = useMemo(() => loadDrafts(source), []); // eslint-disable-line react-hooks/exhaustive-deps
  const [storeStatus, setStoreStatus] = useState(initial.status);
  const draft = initial.drafts[task.id];
  const [text, setText] = useState(draft?.text ?? '');
  const [checked, setChecked] = useState<string[]>(draft?.checked ?? []);
  const [saveOk, setSaveOk] = useState<boolean | null>(null);
  const [clearFailed, setClearFailed] = useState(false);
  const [confirmClear, setConfirmClear] = useState(false);
  const [copied, setCopied] = useState(false);
  const [promptCopied, setPromptCopied] = useState(false);
  const [checks, setChecks] = useState<CheckResult[] | null>(null);
  const [taskCheck, setTaskCheck] = useState<TaskCheck | null>(null);
  const runChecks = () => {
    setChecks(runWritingChecks(task.kind, text, [task.title.et, task.situation, ...task.points].join(' ')));
    setTaskCheck(runTaskChecks(task, text));
  };
  const taskHints = taskCheck ? taskCheck.points.filter((x) => x === false).length + (taskCheck.figures && !taskCheck.figures.ok ? 1 : 0) + (taskCheck.missingSeries?.length ? 1 : 0) : 0;
  const first = useRef(true);

  useEffect(() => {
    if (first.current) {
      first.current = false;
      return;
    }
    if (storeStatus !== 'ok') return;
    setSaveOk(saveDraft(task.id, { text, checked }, source));
  }, [text, checked]); // eslint-disable-line react-hooks/exhaustive-deps

  const words = countWords(text);
  const band = wordBand(task.targetWords);
  const lengthState = words < band.min ? 'short' : words > band.max ? 'long' : 'ok';
  const crit = criteriaFor(task.kind);
  const used = useMemo(() => usedPhraseKeys(task.kind, text), [task.kind, text]);
  const sample = writingSamples[task.id];
  const sampleConn = sample ? connectorsIn(sample) : [];
  const myConn = connectorsIn(text);
  const toggle = (cid: string) => setChecked((c) => (c.includes(cid) ? c.filter((x) => x !== cid) : [...c, cid]));

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(text);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      /* clipboard not available: the text stays selectable in the editor */
    }
  };
  const copyPrompt = async () => {
    try {
      await navigator.clipboard.writeText(buildFeedbackPrompt(task, text, lang));
      setPromptCopied(true);
      setTimeout(() => setPromptCopied(false), 2000);
    } catch {
      /* clipboard not available */
    }
  };
  const clear = () => {
    if (!confirmClear) return setConfirmClear(true);
    // Only empty the editor once the stored draft is really gone; otherwise the old
    // draft would silently come back on the next visit. With unreadable or unavailable
    // storage nothing of this editor was saved, so there is nothing to delete.
    if (storeStatus === 'ok' && !deleteDraft(task.id, source)) {
      setClearFailed(true);
      setConfirmClear(false);
      return;
    }
    setClearFailed(false);
    first.current = true;
    setText('');
    setChecked([]);
    setChecks(null);
    setTaskCheck(null);
    setSaveOk(null);
    setConfirmClear(false);
  };

  const box = (cid: string, label: string) => (
    <li key={cid}>
      <label className="flex min-h-11 cursor-pointer items-start gap-3 py-1">
        <input type="checkbox" className="mt-1 h-5 w-5 accent-brand-600" checked={checked.includes(cid)} onChange={() => toggle(cid)} data-testid={`check-${cid}`} />
        <span>{label}</span>
      </label>
    </li>
  );

  return (
    <article className="space-y-6">
      <div>
        <a href={href(ROUTES.kirjutamine)} className="text-sm text-brand-600 hover:underline dark:text-sky-400">
          ← {t.exercise.backToList}
        </a>
      </div>
      <PageTitle lead={t.writing.kinds[task.kind]}>
        <span lang="et">{task.title.et}</span>
        {lang === 'ru' && <span className="mt-1 block text-base font-normal text-slate-600 dark:text-slate-400">{task.title.ru}</span>}
      </PageTitle>
      <div className="flex flex-wrap gap-2">
        <Badge>{fmt(t.writing.target, { n: task.targetWords })}</Badge>
        <Badge>{fmt(t.writing.minutes, { n: task.minutes })}</Badge>
        <Badge>{task.level}</Badge>
      </div>

      <Card className="space-y-3">
        <h2 className="text-lg font-semibold">{t.writing.situation}</h2>
        <p lang="et" className="text-lg leading-relaxed">{task.situation}</p>
        <p className="font-semibold">{t.writing.points}</p>
        <ul lang="et" className="list-disc space-y-1 pl-6 text-lg">
          {task.points.map((p) => (
            <li key={p}>{p}</li>
          ))}
        </ul>
      </Card>

      {task.data && (
        <Card className="space-y-2">
          <h2 className="text-lg font-semibold">{t.writing.data}</h2>
          <table className="w-full border-collapse text-left" lang="et" data-testid="writing-data">
            <caption className="mb-2 text-left font-medium">{task.data.title}</caption>
            <thead>
              <tr>
                <th scope="col" className="border-b-2 border-slate-300 py-2 pr-4 dark:border-slate-600"></th>
                {task.data.series.map((s) => (
                  <th key={s} scope="col" className="border-b-2 border-slate-300 py-2 pr-4 text-right dark:border-slate-600">{s}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {task.data.rows.map((r) => (
                <tr key={r.label}>
                  <th scope="row" className="border-b border-slate-200 py-2 pr-4 font-normal dark:border-slate-700">{r.label}</th>
                  {r.values.map((v, i) => (
                    <td key={i} className="border-b border-slate-200 py-2 pr-4 text-right tabular-nums whitespace-nowrap dark:border-slate-700">{v}&nbsp;{task.data!.unit}</td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
          <p className="text-sm text-slate-600 dark:text-slate-400">{task.data.note}</p>
        </Card>
      )}

      <Card className="space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <label htmlFor="writing-text" className="text-lg font-semibold">{t.writing.editorLabel}</label>
          <Timer minutes={task.minutes} />
        </div>
        <textarea
          id="writing-text"
          data-testid="writing-text"
          lang="et"
          spellCheck={false}
          rows={14}
          value={text}
          onChange={(e) => { setText(e.target.value); setChecks(null); setTaskCheck(null); }}
          className="w-full rounded-lg border-2 border-slate-300 bg-white p-3 text-lg leading-relaxed dark:border-slate-600 dark:bg-slate-900"
        />
        <p aria-live="polite" data-testid="writing-count" className={cx('font-medium', lengthState === 'ok' ? 'text-green-700 dark:text-green-400' : 'text-slate-700 dark:text-slate-300')}>
          {fmt(t.writing.words, { count: words })} ({fmt(t.writing.band, band)}). {lengthState === 'short' ? t.writing.tooShort : lengthState === 'long' ? t.writing.tooLong : t.writing.ok}
        </p>
        <p className="text-sm text-slate-600 dark:text-slate-400" data-testid="writing-save-status">
          {storeStatus === 'protected' ? t.writing.protected : storeStatus === 'unavailable' || saveOk === false ? t.writing.notSaved : saveOk ? t.writing.saved : ''}
        </p>
        {clearFailed && <p role="alert" data-testid="writing-clear-failed" className="text-sm font-semibold text-red-700 dark:text-red-400">{t.writing.clearFailed}</p>}
        {storeStatus === 'protected' && (
          <button type="button" className="min-h-11 rounded-lg border-2 border-red-600 px-3 text-sm font-semibold text-red-700 dark:text-red-400" onClick={() => { if (clearDrafts(source)) setStoreStatus('ok'); }}>
            {t.writing.resetProtected}
          </button>
        )}
        <p className="text-sm text-slate-600 dark:text-slate-400">{t.writing.aiPromptNote}</p>
        <div className="flex flex-wrap gap-2">
          <button type="button" onClick={copy} disabled={!text} className="min-h-11 rounded-lg bg-brand-600 px-4 text-sm font-semibold text-white hover:bg-brand-700 disabled:opacity-50">
            {copied ? t.writing.copied : t.writing.copy}
          </button>
          <button type="button" onClick={copyPrompt} disabled={!text.trim()} data-testid="writing-ai-prompt" className="min-h-11 rounded-lg border-2 border-brand-600 px-4 text-sm font-semibold text-brand-700 disabled:opacity-50 dark:text-sky-300">
            {promptCopied ? t.writing.aiPromptCopied : t.writing.aiPrompt}
          </button>
          <button type="button" onClick={clear} disabled={!text && checked.length === 0} className="min-h-11 rounded-lg border-2 border-slate-300 px-4 text-sm font-semibold disabled:opacity-50 dark:border-slate-600">
            {confirmClear ? t.writing.clearConfirm : t.writing.clear}
          </button>
        </div>
      </Card>

      <Card className="space-y-3" data-testid="writing-autocheck">
        <h2 className="text-lg font-semibold">{t.writing.autoCheck.title}</h2>
        <p className="text-sm text-slate-600 dark:text-slate-400">{t.writing.autoCheck.lead}</p>
        <button type="button" onClick={runChecks} disabled={!text.trim()} data-testid="writing-autocheck-run" className="min-h-11 rounded-lg bg-brand-600 px-4 text-sm font-semibold text-white hover:bg-brand-700 disabled:opacity-50">
          {checks ? t.writing.autoCheck.rerun : t.writing.autoCheck.run}
        </button>
        {checks && (
          <div aria-live="polite">
            <p className="font-semibold" data-testid="writing-autocheck-summary">{fmt(t.writing.autoCheck.summary, { n: checks.filter((c) => !c.ok).length + taskHints })}</p>
            {taskCheck && (
              <div className="mt-2" data-testid="autocheck-points">
                <h3 className="font-semibold">{t.writing.autoCheck.pointsTitle}</h3>
                <ol className="mt-1 space-y-1">
                  {task.points.map((p, i) => (
                    <li key={p} className="flex gap-2" data-testid={`autocheck-point-${i + 1}`} data-ok={taskCheck.points[i]}>
                      <span aria-hidden="true" className={taskCheck.points[i] === null ? 'text-slate-500' : taskCheck.points[i] ? 'text-green-700 dark:text-green-400' : 'text-amber-700 dark:text-amber-400'}>{taskCheck.points[i] === null ? '·' : taskCheck.points[i] ? '✓' : '!'}</span>
                      <span><span lang="et">{i + 1}. {p}</span> <span className="text-sm text-slate-600 dark:text-slate-400">({taskCheck.points[i] === null ? t.writing.autoCheck.pointUnknown : taskCheck.points[i] ? t.writing.autoCheck.pointOk : t.writing.autoCheck.pointMissing})</span></span>
                    </li>
                  ))}
                </ol>
                {taskCheck.figures && (
                  <p className="mt-1" data-testid="autocheck-figures" data-ok={taskCheck.figures.ok}>
                    {taskCheck.figures.ok ? '✓ ' : '! '}
                    {fmt(taskCheck.figures.ok ? t.writing.autoCheck.figuresOk : t.writing.autoCheck.figuresBad, { mentioned: taskCheck.figures.mentioned })}
                  </p>
                )}
                {taskCheck.missingSeries && taskCheck.missingSeries.length > 0 && (
                  <p className="mt-1" data-testid="autocheck-series">! {fmt(t.writing.autoCheck.seriesBad, { list: taskCheck.missingSeries.join(', ') })}</p>
                )}
              </div>
            )}
            <ul className="mt-2 space-y-2">
              {[...checks].sort((a, b) => Number(a.ok) - Number(b.ok)).map((c) => (
                <li key={c.id} data-testid={`autocheck-${c.id}`} data-ok={c.ok} className="flex gap-2">
                  <span aria-hidden="true" className={c.ok ? 'text-green-700 dark:text-green-400' : 'text-amber-700 dark:text-amber-400'}>{c.ok ? '✓' : '!'}</span>
                  <div>
                    <p>{fmt(c.ok ? t.writing.autoCheck.ok[c.id] : t.writing.autoCheck.bad[c.id], c.vars ?? {})}</p>
                    {!c.ok && c.quotes && c.quotes.length > 0 && (
                      <ul lang="et" className="mt-1 list-disc pl-6 text-sm text-slate-700 dark:text-slate-300">
                        {c.quotes.map((q, i) => <li key={i}>{q}</li>)}
                      </ul>
                    )}
                  </div>
                </li>
              ))}
            </ul>
          </div>
        )}
      </Card>

      <Card className="space-y-3" data-testid="writing-phrases">
        <h2 className="text-lg font-semibold">{t.writing.phrasesTitle}</h2>
        <p className="text-sm text-slate-600 dark:text-slate-400">{t.writing.phrasesLead}</p>
        {PHRASES[task.kind].map((g) => (
          <div key={g.title.et}>
            <h3 className="font-semibold">{lang === 'ru' ? g.title.ru : g.title.et}</h3>
            <ul className="mt-1 space-y-1">
              {g.phrases.map((ph) => (
                <li key={ph.key} className="flex gap-2" data-testid={`phrase-${ph.key}`} data-used={used.has(ph.key)}>
                  <span aria-hidden="true" className="w-4 text-green-700 dark:text-green-400">{used.has(ph.key) ? '✓' : ''}</span>
                  <span>
                    <span lang="et">{ph.et}</span>
                    {lang === 'ru' && <span className="text-sm text-slate-600 dark:text-slate-400"> — {ph.ru}</span>}
                  </span>
                </li>
              ))}
            </ul>
          </div>
        ))}
      </Card>

      {sample && (
        <Card className="space-y-2">
          <details data-testid="writing-sample">
            <summary className="cursor-pointer text-lg font-semibold">{t.writing.sampleTitle}</summary>
            <p className="mt-2 text-sm text-slate-600 dark:text-slate-400">{t.writing.sampleNote}</p>
            {text.trim() && (
              <div className="mt-2 space-y-1" data-testid="writing-sample-compare">
                <p>{fmt(t.writing.sampleCompare, { words: countWords(sample), conn: sampleConn.length, myWords: words, myConn: myConn.length })}</p>
                {sampleConn.some((c) => !myConn.includes(c)) && (
                  <p>{fmt(t.writing.sampleConnectors, { list: sampleConn.filter((c) => !myConn.includes(c)).join(', ') })}</p>
                )}
              </div>
            )}
            <p lang="et" className="mt-3 whitespace-pre-wrap text-lg leading-relaxed">{sample}</p>
          </details>
        </Card>
      )}

      <Card className="space-y-3">
        <h2 className="text-lg font-semibold">{t.writing.selfCheck}</h2>
        <p className="text-slate-700 dark:text-slate-300">{t.writing.selfCheckLead}</p>
        <h3 className="font-semibold">{t.writing.pointsGroup}</h3>
        <ul lang="et">{task.points.map((p, i) => box(`punkt-${i + 1}`, p))}</ul>
        <h3 className="font-semibold">{t.writing.taskGroup}</h3>
        <ul>{crit.task.map((c) => box(c, t.writing.criteria[c]))}</ul>
        <h3 className="font-semibold">{t.writing.languageGroup}</h3>
        <ul>{crit.language.map((c) => box(c, t.writing.criteria[c]))}</ul>
      </Card>
    </article>
  );
}
