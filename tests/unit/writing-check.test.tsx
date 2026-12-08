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
});
