import { afterEach, describe, expect, it } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { AppStateProvider } from '../../src/hooks/useAppState';
import { App } from '../../src/App';
import { PHRASES, usedPhraseKeys } from '../../src/services/content/writingPhrases';
import { WRITING_KINDS } from '../../src/services/content/writingTasks';

afterEach(() => {
  cleanup();
  localStorage.clear();
});

describe('writing stage 3: phrase bank and sample comparison', () => {
  it('every phrase key occurs in its phrase and keys are unique per kind', () => {
    for (const kind of WRITING_KINDS) {
      const keys = PHRASES[kind].flatMap((g) => g.phrases.map((p) => p.key));
      expect(new Set(keys).size, kind).toBe(keys.length);
      for (const g of PHRASES[kind]) for (const p of g.phrases) expect(p.et.toLowerCase(), p.key).toContain(p.key);
    }
  });

  it('marks used phrases, also with another verb form, and does not mark the closing as "tähelepanu"', () => {
    const used = usedPhraseKeys('poolametlik-kiri', 'Pöördun teie poole seoses remondiga. Mind häiris müra. Tänan teid tähelepanu eest.\n\nLugupidamisega');
    expect(used.has('pöördun teie poole')).toBe(true);
    expect(used.has('häiri')).toBe(true);
    expect(used.has('tähelepanu eest')).toBe(true);
    expect(used.has('juhtida teie tähelepanu')).toBe(false);
    expect(usedPhraseKeys('arutlev-tekst', 'Kokkuvõtteks arvan, et …').has('kokkuvõt')).toBe(true);
  });

  it('shows phrases with ticks and compares the text with the sample', () => {
    window.location.hash = '/kirjutamine/kiri-korteriuhistule-parkimine';
    render(
      <AppStateProvider>
        <App />
      </AppStateProvider>,
    );
    expect(screen.getByTestId('phrase-lugupidamisega').getAttribute('data-used')).toBe('false');
    expect(screen.getByText(/See ei kinnita, et väljendit on õigesti kasutatud/)).toBeInTheDocument();
    expect(screen.getByText(/eemalda isikuandmed/)).toBeInTheDocument();
    fireEvent.change(screen.getByTestId('writing-text'), { target: { value: 'Lugupeetud juhatus!\n\nPöördun teie poole parkimise pärast.\n\nLugupidamisega\nMari' } });
    expect(screen.getByTestId('phrase-lugupidamisega').getAttribute('data-used')).toBe('true');
    expect(screen.getByTestId('writing-sample-compare').textContent).toMatch(/Näidistekstis on \d+ sõna/);
  });
});
