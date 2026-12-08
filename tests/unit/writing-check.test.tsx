import { afterEach, describe, expect, it } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { AppStateProvider } from '../../src/hooks/useAppState';
import { App } from '../../src/App';
import { findMissingCommas, runTaskChecks, runWritingChecks } from '../../src/services/content/writingCheck';
import { writingSamples } from '../../src/services/exam/writingSamples';
import { writingTasks } from '../../src/services/content/writingTasks';

afterEach(() => {
  cleanup();
  localStorage.clear();
});

const byId = (r: ReturnType<typeof runWritingChecks>, id: string) => r.find((c) => c.id === id);

const BAD = `Tere Mati,
ma kirjutan sulle sest mul on probleem. Ma arvan et parkimine on halb. Koosolek viiakse läbi ühistu poolt korraldatud ruumis ja see mängib olulist rolli. Ma ei tea kas sa tead mis toimub. Auto auto auto auto on hoovis.
Aitäh.`;

describe('writing auto-check (pattern hints)', () => {
  it('flags form, register, commas and kantseliit in a weak semi-formal letter', () => {
    const r = runWritingChecks('poolametlik-kiri', BAD);
    expect(byId(r, 'closing')?.ok).toBe(false);
    expect(byId(r, 'signature')?.ok).toBe(false);
    expect(byId(r, 'paragraphs')?.ok).toBe(false);
    expect(byId(r, 'register-formal')?.ok).toBe(false);
    expect(byId(r, 'commas')?.quotes?.join(' ')).toMatch(/arvan et/);
    expect(byId(r, 'kantseliit')?.quotes?.join(' ')).toMatch(/läbi viima.*poolt.*mängib/s);
    expect(byId(r, 'repetition')?.quotes).toContain('auto ×4');
  });

  it('accepts comma-free "nii et", "kas … või", "mitte … kuid"-free patterns and "poolt" = in favour', () => {
    expect(findMissingCommas('Sadas vihma, nii et jäime koju.')).toEqual([]);
    expect(findMissingCommas('Kõige levinum oli kas raamat või ajakiri.')).toEqual([]);
    expect(findMissingCommas('Ta ütles, et tuleb.')).toEqual([]);
    expect(byId(runWritingChecks('arutlev-tekst', 'Tasuta sõidu poolt räägib see, et see on odav.'), 'kantseliit')?.ok).toBe(true);
  });

  it('flags missing commas in indirect questions, "see, kes" and "…, nii et" (GPT audit of #173)', () => {
    expect(findMissingCommas('Ma ei tea kas tulla või jääda.').length).toBe(1);
    expect(findMissingCommas('Ma ei tea, kas tulla või jääda.')).toEqual([]);
    expect(findMissingCommas('See kes töötab saab palka.').length).toBeGreaterThanOrEqual(1);
    expect(findMissingCommas('Sadas vihma nii et jäime koju.').length).toBe(1);
  });

  it('does not take "Ootan bussi." for a closing, but accepts "Ootan teie vastust."', () => {
    const body = 'Lugupeetud härra Tamm!\n\nKirjutan teile, sest mul on küsimus.\n\nOotan bussi.';
    expect(byId(runWritingChecks('poolametlik-kiri', body), 'closing')?.ok).toBe(false);
    expect(byId(runWritingChecks('poolametlik-kiri', body.replace('Ootan bussi.', 'Ootan teie vastust.')), 'closing')?.ok).toBe(true);
  });

  it('flags "% võrra" in a data summary but not "protsendipunkti võrra"', () => {
    expect(byId(runWritingChecks('kokkuvote-arvamus', 'Osakaal vähenes 8% võrra.'), 'percent')?.ok).toBe(false);
    expect(byId(runWritingChecks('kokkuvote-arvamus', 'Osakaal vähenes 5 protsendi võrra.'), 'percent')?.ok).toBe(false);
    expect(byId(runWritingChecks('kokkuvote-arvamus', 'Osakaal vähenes 8 protsendipunkti võrra.'), 'percent')?.ok).toBe(true);
  });

  it('gives no false alarms on the author samples except an expected register hint', () => {
    for (const [id, text] of Object.entries(writingSamples)) {
      const t = writingTasks.find((w) => w.id === id)!;
      const bad = runWritingChecks(t.kind, text, [t.title.et, t.situation, ...t.points].join(' ')).filter((c) => !c.ok).map((c) => c.id);
      // a letter to a couple legitimately uses teie-forms
      expect(bad.filter((b) => b !== 'register-informal'), id).toEqual([]);
    }
  });

  it('shows the hints on the writing page on demand', () => {
    window.location.hash = '/kirjutamine/kiri-korteriuhistule-parkimine';
    render(
      <AppStateProvider>
        <App />
      </AppStateProvider>,
    );
    expect(screen.getByTestId('writing-autocheck-run')).toBeDisabled();
    fireEvent.change(screen.getByTestId('writing-text'), { target: { value: BAD } });
    fireEvent.click(screen.getByTestId('writing-autocheck-run'));
    expect(screen.getByTestId('writing-autocheck-summary').textContent).toMatch(/Vihjeid: \d+/);
    expect(screen.getByTestId('autocheck-register-formal').getAttribute('data-ok')).toBe('false');
    expect(screen.getByTestId('autocheck-greeting').getAttribute('data-ok')).toBe('true');
    expect(screen.getByTestId('autocheck-point-1').getAttribute('data-ok')).toBe('true');
    expect(screen.getByTestId('autocheck-point-4').getAttribute('data-ok')).toBe('false');
    // clearing the text also clears the old results
    fireEvent.click(screen.getByText('Kustuta mustand'));
    fireEvent.click(screen.getByText('Kustuta jäädavalt?'));
    expect(screen.queryByTestId('writing-autocheck-summary')).toBeNull();
  });
});

describe('writing auto-check: task points and table figures (stage 2)', () => {
  it('every task has point keywords and every author sample covers all points and the period', () => {
    for (const t of writingTasks) {
      expect(t.pointKeys?.length, t.id).toBe(t.points.length);
      const sample = writingSamples[t.id];
      if (!sample) continue;
      const r = runTaskChecks(t, sample);
      expect(r.points.every(Boolean), t.id).toBe(true);
      if (t.data) {
        expect(r.figures?.ok, t.id).toBe(true);
        expect(r.missingSeries, t.id).toEqual([]);
      }
    }
  });

  it('flags uncovered points, few figures and a missing period in a thin summary', () => {
    const t = writingTasks.find((w) => w.id === 'kokkuvote-toole-liikumine')!;
    const r = runTaskChecks(t, 'Inimesed käivad tööl. Mõned sõidavad autoga ja mõned rattaga 2016.');
    expect(r.points.filter((x) => !x).length).toBeGreaterThanOrEqual(3);
    expect(r.figures?.ok).toBe(false);
    expect(r.missingSeries).toEqual(['2026']);
  });

  it('counts figures written as words ("kaheksa protsendipunkti")', () => {
    const t = writingTasks.find((w) => w.id === 'kokkuvote-toole-liikumine')!;
    const r = runTaskChecks(t, 'Autoga sõitjaid oli 54 ja hiljem 46 protsenti, vahe on kaheksa protsendipunkti. Rattaga sõitis viis ja siis kümme protsenti.');
    expect(r.figures?.mentioned).toBeGreaterThanOrEqual(4);
  });

  it('matches whole numbers and whole years only (GPT audit of #174)', () => {
    const t = writingTasks.find((w) => w.id === 'kokkuvote-toole-liikumine')!;
    expect(runTaskChecks(t, '54.7 12.5 10.3').figures?.mentioned).toBe(0);
    expect(runTaskChecks(t, 'kolmkümmend viiskümmend seitsekümmend kümme').figures?.mentioned).toBe(1);
    expect(runTaskChecks(t, '12016 12026').missingSeries).toEqual(['2016', '2026']);
    expect(runTaskChecks(t, '2016.5 2026,1').missingSeries).toEqual(['2016', '2026']);
    expect(runTaskChecks(t, 'Aastatel 2016.–2026. aastal muutus palju.').missingSeries).toEqual([]);
    expect(runTaskChecks(t, 'Aastal 2016 oli 54%, aastal 2026 aga 46%.').missingSeries).toEqual([]);
  });

  it('reports a point without keywords as unknown, not as covered', () => {
    const t = { ...writingTasks.find((w) => w.id === 'kokkuvote-toole-liikumine')!, pointKeys: undefined };
    expect(runTaskChecks(t, 'Midagi').points.every((x) => x === null)).toBe(true);
  });
});
