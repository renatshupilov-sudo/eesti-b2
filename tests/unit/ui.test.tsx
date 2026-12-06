import { describe, expect, it, vi } from 'vitest';
import { act, fireEvent, render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { App } from '../../src/App';
import { AppStateProvider } from '../../src/hooks/useAppState';
import { ExercisePlayer } from '../../src/pages/ExercisePage';
import { getExercise } from '../../src/services/content';
import { STORAGE_KEY } from '../../src/services/storage/schema';
import type { Exercise } from '../../src/types/content';

function renderApp(hash = '/') {
  window.location.hash = hash;
  return render(
    <AppStateProvider>
      <App />
    </AppStateProvider>,
  );
}

function renderPlayer(id: string) {
  const ex = getExercise(id) as Exercise;
  render(
    <AppStateProvider>
      <ExercisePlayer exercise={ex} initialSeed={1} />
    </AppStateProvider>,
  );
  return ex;
}

function firstGapExplanationEt(id: string): string {
  const ex = getExercise(id);
  if (!ex || !('items' in ex)) throw new Error(id);
  const item = ex.items[0] as { gaps?: { explanation: { et: string } }[] };
  return item.gaps?.[0]?.explanation.et ?? '';
}

const chip = (word: string) => within(screen.getByTestId('word-bank')).getByRole('button', { name: word });

describe('drag and drop exercise', () => {
  it('tap mode: select a word, tap a gap, check, see explanation, retry', async () => {
    const user = userEvent.setup();
    renderPlayer('osastav-arvsona-jarel');
    const gap1 = screen.getByTestId('gap-i1:g1');

    await user.click(chip('venda'));
    expect(chip('venda')).toHaveAttribute('aria-pressed', 'true');
    await user.click(gap1);
    expect(gap1).toHaveTextContent('venda');
    // the word left the bank (no duplicates)
    expect(within(screen.getByTestId('word-bank')).queryByRole('button', { name: 'venda' })).toBeNull();

    // replace: put a wrong word into the same gap, "venda" returns to the bank
    await user.click(chip('vend'));
    await user.click(gap1);
    expect(gap1).toHaveTextContent('vend');
    expect(chip('venda')).toBeInTheDocument();

    // a wrong word in g2, then remove it by tapping the filled gap
    const gap2 = screen.getByTestId('gap-i2:g2');
    await user.click(chip('õunad'));
    await user.click(gap2);
    await user.click(gap2);
    expect(gap2).not.toHaveTextContent('õunad');
    expect(chip('õunad')).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'Kontrolli' }));
    expect(screen.getByTestId('result-line')).toHaveTextContent('0 / 5');
    expect(gap1).toHaveAccessibleName(/Vale/);
    const explanations = screen.getByTestId('explanations');
    expect(explanations).toHaveTextContent('venda');
    // compare with the data, not with a hard-coded wording that content editors may change
    expect(explanations).toHaveTextContent(firstGapExplanationEt('osastav-arvsona-jarel'));
    // inputs locked after checking
    expect(gap1).toBeDisabled();

    await user.click(screen.getByRole('button', { name: 'Proovi uuesti' }));
    expect(screen.queryByTestId('result-line')).toBeNull();
    expect(screen.getByTestId('gap-i1:g1')).not.toHaveTextContent('vend');
    expect(screen.getByTestId('word-bank').querySelectorAll('button')).toHaveLength(10);
  });

  it('all correct gives 100%', async () => {
    const user = userEvent.setup();
    renderPlayer('osastav-arvsona-jarel');
    const answers: [string, string][] = [['i1:g1', 'venda'], ['i2:g2', 'õuna'], ['i2:g3', 'piima'], ['i3:g4', 'õpilast'], ['i4:g5', 'lund']];
    for (const [gap, word] of answers) {
      await user.click(chip(word));
      await user.click(screen.getByTestId(`gap-${gap}`));
    }
    await user.click(screen.getByRole('button', { name: 'Kontrolli' }));
    expect(screen.getByTestId('result-line')).toHaveTextContent('5 / 5 õiget (100%)');
  });

  it('keyboard: Enter picks a word and Enter on a gap places it', async () => {
    const user = userEvent.setup();
    renderPlayer('osastav-arvsona-jarel');
    chip('lund').focus();
    await user.keyboard('{Enter}');
    screen.getByTestId('gap-i4:g5').focus();
    await user.keyboard('{Enter}');
    expect(screen.getByTestId('gap-i4:g5')).toHaveTextContent('lund');
  });

  it('pointer drag moves a word into the gap under the pointer', () => {
    renderPlayer('osastav-arvsona-jarel');
    const gap = screen.getByTestId('gap-i3:g4');
    const word = chip('õpilast');
    // jsdom has no layout engine, so tell the component which element is under the pointer.
    document.elementFromPoint = vi.fn(() => gap);
    fireEvent.pointerDown(word, { pointerId: 1, clientX: 10, clientY: 10, button: 0, pointerType: 'mouse' });
    fireEvent.pointerMove(word, { pointerId: 1, clientX: 60, clientY: 80, pointerType: 'mouse' });
    fireEvent.pointerUp(word, { pointerId: 1, clientX: 60, clientY: 80, pointerType: 'mouse' });
    delete (document as Partial<Document>).elementFromPoint;
    expect(gap).toHaveTextContent('õpilast');
  });
});

describe('other exercise types', () => {
  it('fill-gaps accepts an alternative answer and shows others', async () => {
    const user = userEvent.setup();
    renderPlayer('kohakaanded');
    await user.type(screen.getByTestId('input-i1:g1'), 'Tallinnas');
    await user.type(screen.getByTestId('input-i2:g2'), 'Narvasse');
    await user.type(screen.getByTestId('input-i3:g3'), 'poes');
    await user.click(screen.getByRole('button', { name: 'Kontrolli' }));
    expect(screen.getByTestId('result-line')).toHaveTextContent('2 / 6');
    expect(screen.getByTestId('explanations')).toHaveTextContent('poest');
  });

  it('dropdown, multiple choice and matching can be answered', async () => {
    const user = userEvent.setup();
    renderPlayer('tais-ja-osasihitis');
    await user.selectOptions(screen.getByTestId('select-i3:g3'), 'seda filmi');
    await user.click(screen.getByRole('button', { name: 'Kontrolli' }));
    expect(screen.getByTestId('result-line')).toHaveTextContent('1 / 6');
  });

  it('multiple choice', async () => {
    const user = userEvent.setup();
    renderPlayer('kaugtoo-plussid-ja-miinused');
    await user.click(screen.getByLabelText('Ta on raamatupidaja.'));
    await user.click(screen.getByRole('button', { name: 'Kontrolli' }));
    expect(screen.getByTestId('result-line')).toHaveTextContent('1 / 5');
  });

  it('matching', async () => {
    const user = userEvent.setup();
    renderPlayer('keskkond-sonad');
    await user.selectOptions(screen.getByLabelText('prügi'), 'мусор');
    await user.selectOptions(screen.getByLabelText('saaste'), 'мусор');
    await user.click(screen.getByRole('button', { name: 'Kontrolli' }));
    expect(screen.getByTestId('result-line')).toHaveTextContent('1 / 6');
  });

  it('sentence builder accepts an alternative word order', async () => {
    const user = userEvent.setup();
    renderPlayer('sonajarg-v2');
    for (const w of ['ma', 'käisin', 'eile', 'poes']) await user.click(screen.getByRole('button', { name: `Lisa sõna: ${w}` }));
    expect(screen.getByTestId('sentence-s1')).toHaveTextContent('Ma');
    await user.click(screen.getByRole('button', { name: 'Kontrolli' }));
    expect(screen.getByTestId('result-line')).toHaveTextContent('1 / 4');
  });
});

describe('app shell', () => {
  it('switches language ET ↔ RU and remembers it', async () => {
    const user = userEvent.setup();
    const { unmount } = renderApp('/');
    expect(screen.getAllByRole('link', { name: 'Grammatika' }).length).toBeGreaterThan(0);
    await user.click(screen.getByRole('button', { name: 'ru' }));
    expect(screen.getAllByRole('link', { name: 'Грамматика' }).length).toBeGreaterThan(0);
    expect(document.documentElement.lang).toBe('ru');
    unmount();
    renderApp('/');
    expect(screen.getAllByRole('link', { name: 'Грамматика' }).length).toBeGreaterThan(0);
  });

  it('switches theme and remembers it', async () => {
    const user = userEvent.setup();
    const { unmount } = renderApp('/seaded');
    await user.click(screen.getByLabelText('Tume'));
    expect(document.documentElement).toHaveClass('dark');
    await user.click(screen.getByLabelText('Hele'));
    expect(document.documentElement).not.toHaveClass('dark');
    await user.click(screen.getByLabelText('Tume'));
    unmount();
    document.documentElement.className = '';
    renderApp('/');
    expect(document.documentElement).toHaveClass('dark');
  });

  it('progress and mistakes survive a reload, and reset clears them', async () => {
    const user = userEvent.setup();
    const first = renderApp('/harjutus/tais-ja-osasihitis');
    await user.selectOptions(screen.getByTestId('select-i3:g3'), 'see film');
    await user.click(screen.getByRole('button', { name: 'Kontrolli' }));
    first.unmount();
    expect(JSON.parse(localStorage.getItem(STORAGE_KEY) as string).attempts).toHaveLength(1);

    // "reload": a fresh provider reads LocalStorage
    renderApp('/minu-vead');
    expect(screen.getByTestId('mistakes-count')).toHaveTextContent('Vigu kokku: 1');
    expect(screen.getByTestId('mistakes-list')).toHaveTextContent('seda filmi');

    await act(async () => { window.location.hash = '/minu-edusammud'; window.dispatchEvent(new HashChangeEvent('hashchange')); });
    expect(screen.getByTestId('stat-attempts')).toHaveTextContent('1');

    await act(async () => { window.location.hash = '/seaded'; window.dispatchEvent(new HashChangeEvent('hashchange')); });
    await user.click(screen.getByRole('button', { name: 'Kustuta kogu edusammude ajalugu' }));
    await user.click(screen.getByRole('button', { name: 'Kinnita kustutamine' }));
    await act(async () => { window.location.hash = '/minu-edusammud'; window.dispatchEvent(new HashChangeEvent('hashchange')); });
    expect(screen.getByTestId('progress-empty')).toBeInTheDocument();
  });

  it('new user sees no invented progress', () => {
    renderApp('/minu-edusammud');
    expect(screen.getByTestId('progress-empty')).toBeInTheDocument();
  });

  it('listening page has no fake player', () => {
    const { container } = renderApp('/kuulamine');
    expect(container.querySelector('audio, video, iframe')).toBeNull();
    // The overview lists published listening tasks (machine-voiced, human-checked); players live on the exercise page only.
    expect(screen.queryByTestId('kuulamine-empty')).toBeNull();
    expect(screen.getByText(/Kuidas kuulamisharjutused on tehtud/)).toBeInTheDocument();
  });

  it('unknown route shows not-found page', () => {
    renderApp('/olematu');
    expect(screen.getByRole('heading', { name: 'Lehte ei leitud' })).toBeInTheDocument();
  });
});

describe('ordinary exercise draft notices', () => {
  const id = 'tegusonade-rektsioon';
  const key = 'eesti-b2:exercise-draft:v1:' + id;
  function mount() {
    return render(<AppStateProvider><ExercisePlayer exercise={getExercise(id)!} /></AppStateProvider>);
  }
  it.each([{}, {'i1:g1': null}, {'i1:g1': ''}])('does not announce a seed-only draft (%j)', responses => {
    localStorage.setItem(key, JSON.stringify({version:1,exerciseId:id,exerciseVersion:getExercise(id)!.version,seed:123,responses}));
    mount();
    expect(screen.queryByTestId('draft-restored')).toBeNull();
    expect(screen.getByTestId('select-i1:g1')).toHaveValue('');
  });
  it('announces an actual restored answer', () => {
    localStorage.setItem(key, JSON.stringify({version:1,exerciseId:id,exerciseVersion:getExercise(id)!.version,seed:123,responses:{'i1:g1':'ajaloost'}}));
    mount();
    expect(screen.getByTestId('draft-restored')).toBeVisible();
    expect(screen.getByTestId('select-i1:g1')).toHaveValue('ajaloost');
  });
  it('replaces a broken draft on change and clears the error', async () => {
    const user = userEvent.setup();
    localStorage.setItem(key, '{broken');
    mount();
    expect(screen.getByRole('alert')).toHaveTextContent('Mustandit ei õnnestunud');
    await user.selectOptions(screen.getByTestId('select-i1:g1'), 'ajaloost');
    expect(screen.queryByRole('alert')).toBeNull();
    expect(JSON.parse(localStorage.getItem(key)!)).toMatchObject({version:1,exerciseId:id,exerciseVersion:getExercise(id)!.version,responses:{'i1:g1':'ajaloost'}});
  });
});
