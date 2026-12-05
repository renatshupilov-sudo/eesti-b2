/**
 * Regression tests for the ChatGPT audit of PR #2 (items 1–4):
 * blocked storage, newer-version data, unreadable data, outdated mistakes,
 * canonical mistake keys and stricter record validation.
 */
import { afterEach, describe, expect, it, vi } from 'vitest';
import { act, fireEvent, render, screen } from '@testing-library/react';
import { App } from '../../src/App';
import { AppStateProvider } from '../../src/hooks/useAppState';
import { ExercisePlayer } from '../../src/pages/ExercisePage';
import { exercises } from '../../src/services/content';
import {
  BACKUP_KEY,
  loadState,
  loadStateWithStatus,
  migrate,
  saveState,
} from '../../src/services/storage/storage';
import { defaultState, STORAGE_KEY, STORAGE_SCHEMA_VERSION, type MistakeRecord } from '../../src/services/storage/schema';
import { mistakeId, recordAttempt } from '../../src/services/storage/progress';
import { evaluateExercise } from '../../src/engine/evaluate';
import { dragDrop } from './fixtures';

afterEach(() => {
  vi.restoreAllMocks();
  localStorage.clear();
});

const securityError = () => {
  throw new DOMException('The operation is insecure.', 'SecurityError');
};

describe('audit #1: blocked or missing storage', () => {
  it('does not throw when reading localStorage itself throws', () => {
    expect(loadStateWithStatus(securityError)).toMatchObject({ status: 'unavailable', state: { attempts: [] } });
    expect(saveState(defaultState(), securityError)).toBe(false);
  });

  it('does not throw when the global localStorage getter throws', () => {
    vi.spyOn(globalThis, 'localStorage', 'get').mockImplementation(securityError);
    expect(() => loadState()).not.toThrow();
    expect(saveState(defaultState())).toBe(false);
  });

  it('reports missing storage as not saved', () => {
    expect(loadStateWithStatus(null).status).toBe('unavailable');
    expect(saveState(defaultState(), null)).toBe(false);
    expect(saveState(defaultState(), () => undefined)).toBe(false);
  });

  it('getItem throwing is treated as unavailable', () => {
    const s = { getItem: securityError, setItem: securityError } as unknown as Storage;
    expect(loadStateWithStatus(s).status).toBe('unavailable');
  });

  it('the exercise page does not claim the result was saved when the write fails', () => {
    vi.spyOn(Storage.prototype, 'setItem').mockImplementation(securityError);
    const ex = exercises.find((e) => e.type === 'multiple-choice')!;
    render(
      <AppStateProvider>
        <ExercisePlayer exercise={ex} initialSeed={1} />
      </AppStateProvider>,
    );
    fireEvent.click(screen.getByRole('button', { name: 'Kontrolli' }));
    const note = screen.getByTestId('saved-note');
    expect(note.textContent).not.toMatch(/on salvestatud/);
    expect(note.textContent).toMatch(/ei õnnestunud salvestada/);
  });
});

describe('audit #2: newer and unreadable data are never silently overwritten', () => {
  const newerRaw = JSON.stringify({
    schemaVersion: STORAGE_SCHEMA_VERSION + 1,
    settings: { lang: 'ru', theme: 'dark' },
    attempts: [{ future: true }],
    somethingNew: { keep: 'me' },
  });

  it('classifies newer data and leaves it untouched (downgrade round-trip)', () => {
    localStorage.setItem(STORAGE_KEY, newerRaw);
    expect(loadStateWithStatus().status).toBe('newer');

    window.location.hash = '#/seaded';
    render(
      <AppStateProvider>
        <App />
      </AppStateProvider>,
    );
    // Provider mounted and rendered: nothing was written back.
    expect(localStorage.getItem(STORAGE_KEY)).toBe(newerRaw);
    expect(screen.getByTestId('storage-alert').textContent).toMatch(/uuemast versioonist/);

    // Changing a setting in this session still does not overwrite it.
    fireEvent.click(screen.getByLabelText('Tume'));
    expect(localStorage.getItem(STORAGE_KEY)).toBe(newerRaw);
  });

  it('only an explicit reset unlocks writing', () => {
    localStorage.setItem(STORAGE_KEY, newerRaw);
    window.location.hash = '#/seaded';
    render(
      <AppStateProvider>
        <App />
      </AppStateProvider>,
    );
    fireEvent.click(screen.getByRole('button', { name: 'Kustuta kogu edusammude ajalugu' }));
    act(() => {
      fireEvent.click(screen.getByRole('button', { name: 'Kinnita kustutamine' }));
    });
    const saved = JSON.parse(localStorage.getItem(STORAGE_KEY)!);
    expect(saved.schemaVersion).toBe(STORAGE_SCHEMA_VERSION);
    expect(screen.queryByTestId('storage-alert')).toBeNull();
  });

  it('keeps a backup of unreadable data before writing', () => {
    localStorage.setItem(STORAGE_KEY, '{not json');
    const r = loadStateWithStatus();
    expect(r.status).toBe('corrupt');
    expect(localStorage.getItem(BACKUP_KEY)).toBe('{not json');
  });

  it('treats unreadable data as protected when the backup cannot be written', () => {
    const store: Record<string, string> = { [STORAGE_KEY]: '{not json' };
    const s = {
      getItem: (k: string) => store[k] ?? null,
      setItem: securityError,
    } as unknown as Storage;
    expect(loadStateWithStatus(s).status).toBe('newer');
  });

  it('classifies structurally invalid data as corrupt, valid data as ok', () => {
    localStorage.setItem(STORAGE_KEY, JSON.stringify({ schemaVersion: 'one' }));
    expect(loadStateWithStatus().status).toBe('corrupt');
    localStorage.setItem(STORAGE_KEY, JSON.stringify(defaultState()));
    expect(loadStateWithStatus().status).toBe('ok');
    localStorage.clear();
    expect(loadStateWithStatus().status).toBe('empty');
  });
});

describe('audit #3: outdated mistakes', () => {
  const id = mistakeId('dd-test', 'i1:g1');

  it('old v1 mistake → blank v2 → correct v2', () => {
    let s = recordAttempt(defaultState(), dragDrop, evaluateExercise(dragDrop, { 'i1:g1': 'vend' }));
    const v1 = s.mistakes[id]!;

    const v2 = {
      ...dragDrop,
      version: 2,
      items: [
        { id: 'i1', text: 'Mul on kolm {{g1}}.', gaps: [{ id: 'g1', answers: ['venda', 'vend'], explanation: { et: 'x', ru: 'x' } }] },
        dragDrop.items[1]!,
      ],
    } as typeof dragDrop;

    // Left blank in v2: nothing was reassessed, so the record stays a v1 record.
    s = recordAttempt(s, v2, evaluateExercise(v2, {}));
    expect(s.mistakes[id]).toMatchObject({
      exerciseVersion: 1,
      expected: v1.expected,
      context: v1.context,
      lastResult: 'unanswered',
      attempts: 2,
      wrongCount: 1,
    });

    // Answered correctly in v2: now it reflects v2.
    s = recordAttempt(s, v2, evaluateExercise(v2, { 'i1:g1': 'venda' }));
    expect(s.mistakes[id]).toMatchObject({ exerciseVersion: 2, expected: ['venda', 'vend'], lastResult: 'correct', attempts: 3 });
  });

  function mistakeFor(exerciseId: string, version: number | undefined): MistakeRecord {
    const date = '2026-12-01T10:00:00.000Z';
    return {
      id: mistakeId(exerciseId, 'i1:g1'),
      exerciseId,
      exerciseType: 'drag-drop',
      exerciseVersion: version,
      skill: 'grammatika',
      slotKey: 'i1:g1',
      context: 'Vana lause',
      given: 'vale',
      expected: ['vana-vastus'],
      grammar: [],
      topic: 'igapaevaelu',
      firstWrongAt: date,
      lastWrongAt: date,
      attempts: 1,
      wrongCount: 1,
      lastResult: 'incorrect',
      lastCheckedAt: date,
    };
  }

  it('Minu vead labels the stored answer as historical for outdated or removed exercises', () => {
    const ex = exercises[0]!;
    const outdated = mistakeFor(ex.id, ex.version + 1);
    const current = { ...mistakeFor(ex.id, ex.version), id: mistakeId(ex.id, 'cur'), slotKey: 'cur', lastWrongAt: '2026-12-01T09:00:00.000Z' };
    const removed = { ...mistakeFor('kustutatud-harjutus', 1), lastWrongAt: '2026-12-01T08:00:00.000Z' };
    const state = {
      ...defaultState(),
      mistakes: { [outdated.id]: outdated, [current.id]: current, [removed.id]: removed },
    };
    window.location.hash = '#/minu-vead';
    render(
      <AppStateProvider initial={state}>
        <App />
      </AppStateProvider>,
    );
    const cards = screen.getByTestId('mistakes-list').querySelectorAll('li');
    expect(cards).toHaveLength(3);
    const [o, c, r] = [...cards];
    expect(o!.textContent).toMatch(/vanas versioonis/);
    expect(o!.querySelector('[data-testid="mistake-outdated"]')).not.toBeNull();
    expect(c!.textContent).not.toMatch(/vanas versioonis/);
    expect(c!.textContent).toMatch(/Õige vastus/);
    expect(r!.querySelector('[data-testid="mistake-removed"]')).not.toBeNull();
    expect(r!.textContent).toMatch(/vanas versioonis/);
    expect(r!.textContent).not.toMatch(/Harjuta uuesti|Korda/);
  });
});

describe('audit #4: canonical keys and stricter records', () => {
  const base = recordAttempt(defaultState(), dragDrop, evaluateExercise(dragDrop, { 'i1:g1': 'vend' }));
  const good = Object.values(base.mistakes)[0]!;

  it('drops records whose id is not `${exerciseId}::${slotKey}`', () => {
    const forged = { ...good, id: 'other::key' };
    const wrongSlot = { ...good, id: mistakeId(good.exerciseId, 'x'), slotKey: 'y' };
    const out = migrate({ schemaVersion: 1, mistakes: { [good.id]: good, 'other::key': forged, [wrongSlot.id]: wrongSlot } }).mistakes;
    expect(Object.keys(out)).toEqual([good.id]);
  });

  it('a "__proto__" key cannot pollute prototypes', () => {
    const raw = JSON.parse(`{"schemaVersion":1,"mistakes":{"__proto__":${JSON.stringify({ ...good, id: '__proto__' })}}}`);
    const out = migrate(raw).mistakes;
    expect(Object.keys(out)).toEqual([]);
    expect(({} as Record<string, unknown>).exerciseId).toBeUndefined();
    expect(Object.getPrototypeOf(out)).toBeNull();
    // records written later still serialise normally
    expect(JSON.parse(JSON.stringify({ m: out }))).toEqual({ m: {} });
  });

  it('checks counts', () => {
    const cases = {
      tooManyWrong: { ...good, wrongCount: 3, attempts: 2 },
      noWrong: { ...good, wrongCount: 0, attempts: 1 },
    };
    const mistakes = Object.fromEntries(Object.entries(cases).map(([, v], i) => {
      const slotKey = `s${i}`;
      const id = mistakeId(v.exerciseId, slotKey);
      return [id, { ...v, id, slotKey }];
    }));
    expect(Object.keys(migrate({ schemaVersion: 1, mistakes }).mistakes)).toEqual([]);

    const attempt = base.attempts[0]!;
    const attempts = [attempt, { ...attempt, total: 0, correct: 0, incorrect: 0, unanswered: 0 }];
    expect(migrate({ schemaVersion: 1, attempts }).attempts).toEqual([attempt]);
  });

  it('accepts ISO date-times with Z or an offset, rejects looser dates', () => {
    const attempt = base.attempts[0]!;
    const attempts = [
      attempt,
      { ...attempt, date: '2026-12-05T16:00:00+02:00' },
      { ...attempt, date: '2026-12-05' },
      { ...attempt, date: 'Dec 5 2026' },
      { ...attempt, date: '2026-12-05T16:00:00' },
    ];
    expect(migrate({ schemaVersion: 1, attempts }).attempts.map((a) => a.date)).toEqual([
      attempt.date,
      '2026-12-05T16:00:00+02:00',
    ]);
  });
});
