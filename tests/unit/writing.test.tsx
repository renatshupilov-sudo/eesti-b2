import { afterEach, describe, expect, it, vi } from 'vitest';
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { AppStateProvider } from '../../src/hooks/useAppState';
import { App } from '../../src/App';
import { matchRoute } from '../../src/hooks/useHashRoute';
import { countWords, criteriaFor, validateWritingTasks, wordBand, writingTasks } from '../../src/services/content/writingTasks';
import { WRITING_KEY, clearDrafts, deleteDraft, loadDrafts, saveDraft } from '../../src/services/storage/writingDrafts';
import raw from '../../data/writing/tasks.json';
import topics from '../../data/taxonomy/topics.json';

const topicIds = topics.map((x: { id: string }) => x.id);
afterEach(() => {
  cleanup();
  localStorage.clear();
});

describe('v0.6 writing: content and counting', () => {
  it('task data is valid and covers all four Harno B2 kinds', () => {
    expect(validateWritingTasks(raw, topicIds)).toEqual([]);
    expect(new Set(writingTasks.map((w) => w.kind))).toEqual(new Set(['poolametlik-kiri', 'mitteametlik-kiri', 'kokkuvote-arvamus', 'arutlev-tekst']));
  });

  it('rejects wrong targets, missing data and mismatched rows', () => {
    const letter = writingTasks.find((w) => w.kind === 'poolametlik-kiri')!;
    const summary = writingTasks.find((w) => w.kind === 'kokkuvote-arvamus')!;
    expect(validateWritingTasks([{ ...letter, targetWords: 200 }], topicIds).join()).toContain('about 140 words');
    expect(validateWritingTasks([{ ...summary, data: undefined }], topicIds).join()).toContain('needs source data');
    expect(validateWritingTasks([{ ...letter, data: summary.data }], topicIds).join()).toContain('only a summary task');
    const bad = { ...summary, data: { ...summary.data!, rows: [{ label: 'x', values: [1] }, ...summary.data!.rows] } };
    expect(validateWritingTasks([bad], topicIds).join()).toContain('needs 2 values');
  });

  it('counts words like a reader', () => {
    expect(countWords('')).toBe(0);
    expect(countWords('  Tere,   Mari!  ')).toBe(2);
    expect(countWords('Saadan e-kirja – vasta palun 15. mail.')).toBe(6);
    expect(wordBand(140)).toEqual({ min: 119, max: 161 });
  });

  it('criteria follow the task kind', () => {
    expect(criteriaFor('poolametlik-kiri').task).toContain('toon-viisakas');
    expect(criteriaFor('kokkuvote-arvamus').task).toContain('andmed-tapselt');
    expect(criteriaFor('arutlev-tekst').language).toEqual(['sonavara', 'grammatika', 'oigekiri']);
  });
});

describe('v0.6 writing: drafts', () => {
  it('saves, loads and deletes a draft', () => {
    expect(saveDraft('a', { text: 'Tere', checked: ['x', 'x'] }, localStorage, new Date('2026-12-06T10:00:00Z'))).toBe(true);
    expect(loadDrafts(localStorage)).toEqual({ status: 'ok', drafts: { a: { text: 'Tere', checked: ['x'], updatedAt: '2026-12-06T10:00:00.000Z' } } });
    expect(deleteDraft('a', localStorage)).toBe(true);
    expect(loadDrafts(localStorage).drafts).toEqual({});
  });

  it('never overwrites unreadable data and can clear it on request', () => {
    localStorage.setItem(WRITING_KEY, '{oops');
    expect(loadDrafts(localStorage).status).toBe('protected');
    expect(saveDraft('a', { text: 'x', checked: [] }, localStorage)).toBe(false);
    expect(localStorage.getItem(WRITING_KEY)).toBe('{oops');
    expect(clearDrafts(localStorage)).toBe(true);
    expect(loadDrafts(localStorage).status).toBe('ok');
  });

  it('reports unavailable storage and a failing write', () => {
    expect(loadDrafts(null).status).toBe('unavailable');
    const broken = { getItem: () => null, setItem: () => { throw new Error('QuotaExceeded'); } } as unknown as Storage;
    expect(saveDraft('a', { text: 'x', checked: [] }, broken)).toBe(false);
  });
});

describe('v0.6 writing: UI', () => {
  const renderApp = (hash: string) => {
    window.location.hash = hash;
    return render(
      <AppStateProvider>
        <App />
      </AppStateProvider>,
    );
  };

  it('routes /kirjutamine/<id> to the writing page and lists tasks in the section', () => {
    expect(matchRoute('/kirjutamine/kiri-sobrale-uus-too')).toEqual({ name: 'writing', id: 'kiri-sobrale-uus-too' });
    expect(matchRoute('/kirjutamine')).toEqual({ name: 'section', section: 'kirjutamine' });
    renderApp('/kirjutamine');
    expect(screen.getByText('B2-taseme kirjutamisülesanded')).toBeInTheDocument();
    expect(screen.getAllByRole('link', { name: /^Kirjuta:/ })).toHaveLength(writingTasks.length);
  });

  it('counts words, autosaves the draft and restores it', () => {
    renderApp('/kirjutamine/kiri-korteriuhistule-parkimine');
    const box = screen.getByTestId('writing-text');
    fireEvent.change(box, { target: { value: 'Lugupeetud juhatus! Kirjutan teile parkimise pärast.' } });
    expect(screen.getByTestId('writing-count').textContent).toContain('Sõnu: 6');
    expect(screen.getByTestId('writing-count').textContent).toContain('Tekst on soovitatust lühem.');
    fireEvent.click(screen.getByTestId('check-vastavus'));
    expect(screen.getByTestId('writing-save-status').textContent).toContain('salvestatud');
    cleanup();
    renderApp('/kirjutamine/kiri-korteriuhistule-parkimine');
    expect((screen.getByTestId('writing-text') as HTMLTextAreaElement).value).toContain('parkimise');
    expect(screen.getByTestId('check-vastavus')).toBeChecked();
  });

  it('delete needs a second click', () => {
    renderApp('/kirjutamine/kiri-sobrale-uus-too');
    fireEvent.change(screen.getByTestId('writing-text'), { target: { value: 'Tere, Kati!' } });
    fireEvent.click(screen.getByRole('button', { name: 'Kustuta mustand' }));
    expect((screen.getByTestId('writing-text') as HTMLTextAreaElement).value).toBe('Tere, Kati!');
    fireEvent.click(screen.getByRole('button', { name: 'Kustuta jäädavalt?' }));
    expect((screen.getByTestId('writing-text') as HTMLTextAreaElement).value).toBe('');
    expect(loadDrafts(localStorage).drafts['kiri-sobrale-uus-too']).toBeUndefined();
  });

  it('keeps the editor text when deleting the stored draft fails', () => {
    renderApp('/kirjutamine/kiri-sobrale-uus-too');
    fireEvent.change(screen.getByTestId('writing-text'), { target: { value: 'Tere, Kati!' } });
    fireEvent.click(screen.getByRole('button', { name: 'Kustuta mustand' }));
    const spy = vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => { throw new Error('quota'); });
    try {
      fireEvent.click(screen.getByRole('button', { name: 'Kustuta jäädavalt?' }));
    } finally {
      spy.mockRestore();
    }
    expect((screen.getByTestId('writing-text') as HTMLTextAreaElement).value).toBe('Tere, Kati!');
    expect(screen.getByTestId('writing-clear-failed')).toBeInTheDocument();
    expect(loadDrafts(localStorage).drafts['kiri-sobrale-uus-too']?.text).toBe('Tere, Kati!');
  });

  it('practice timer follows the clock even when interval ticks are skipped (background tab)', () => {
    vi.useFakeTimers({ toFake: ['setInterval', 'clearInterval', 'Date'] });
    try {
      renderApp('/kirjutamine/kokkuvote-toole-liikumine');
      fireEvent.click(screen.getByRole('button', { name: 'Alusta' }));
      // Simulate a throttled background tab: ten minutes pass, but no interval fires.
      act(() => { vi.setSystemTime(Date.now() + 10 * 60_000); });
      act(() => { document.dispatchEvent(new Event('visibilitychange')); });
      expect(screen.getByTestId('writing-timer').textContent).toBe('35:00');
      fireEvent.click(screen.getByRole('button', { name: 'Peata' }));
      act(() => { vi.setSystemTime(Date.now() + 5 * 60_000); vi.advanceTimersByTime(1000); });
      expect(screen.getByTestId('writing-timer').textContent).toBe('35:00');
    } finally {
      vi.useRealTimers();
    }
  });

  it('summary task shows the data table with an invented-data note', () => {
    renderApp('/kirjutamine/kokkuvote-toole-liikumine');
    const table = screen.getByTestId('writing-data');
    expect(table.querySelectorAll('tbody tr').length).toBe(5);
    expect(screen.getByText(/väljamõeldud/)).toBeInTheDocument();
    expect(screen.getByTestId('writing-timer').textContent).toBe('45:00');
  });

  it('unknown writing task shows a not-found message', () => {
    renderApp('/kirjutamine/olematu');
    expect(screen.getByText('Kirjutamisülesannet ei leitud.')).toBeInTheDocument();
  });
});
