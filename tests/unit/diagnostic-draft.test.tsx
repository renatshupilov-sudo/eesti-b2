import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { AppStateProvider } from '../../src/hooks/useAppState';
import { App } from '../../src/App';
import { DIAGNOSTIC_DRAFT_KEY, loadDiagnosticDraft, loadDiagnostics, saveDiagnosticDraft } from '../../src/services/storage/diagnostic';
import { prepareImport, serializeBackup, snapshot } from '../../src/services/storage/backup';

// Copilot audit 9.12 (claim 4): unfinished diagnostic answers lived only in React state.
const renderApp = () => {
  window.location.hash = '/diagnostika';
  return render(<AppStateProvider><App /></AppStateProvider>);
};
afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
  localStorage.clear();
});

describe('diagnostic draft', () => {
  it('stores, filters and rejects drafts', () => {
    saveDiagnosticDraft(1000, { 'tegusonade-rektsioon': { a: 'x', b: null }, unknown: { a: 'y' } });
    const d = loadDiagnosticDraft();
    expect(d?.startedAt).toBe(1000);
    expect(d?.answers).toEqual({ 'tegusonade-rektsioon': { a: 'x', b: null } });
    localStorage.setItem(DIAGNOSTIC_DRAFT_KEY, '{broken');
    expect(loadDiagnosticDraft()).toBeNull();
    localStorage.setItem(DIAGNOSTIC_DRAFT_KEY, JSON.stringify({ version: 1, startedAt: 'x', answers: {} }));
    expect(loadDiagnosticDraft()).toBeNull();
  });

  it('round-trips through backup export and import', () => {
    saveDiagnosticDraft(1000, { 'kohakaanded': { i1: 'majas' } });
    const preview = prepareImport(serializeBackup(snapshot()));
    expect(preview.skipped).toEqual([]);
    expect(JSON.parse(preview.entries[DIAGNOSTIC_DRAFT_KEY]!).answers).toEqual({ kohakaanded: { i1: 'majas' } });
  });

  it('an answered, unfinished run survives a reload and is cleared after finishing', () => {
    vi.spyOn(window, 'confirm').mockReturnValue(true);
    const first = renderApp();
    fireEvent.click(screen.getByRole('button', { name: 'Alusta diagnostikat' }));
    const radio = screen.getAllByRole('radio')[0] as HTMLInputElement;
    fireEvent.click(radio);
    const stored = loadDiagnosticDraft();
    expect(stored).not.toBeNull();
    expect(Object.keys(stored!.answers)).toHaveLength(1);
    first.unmount();

    renderApp();
    expect(screen.getByRole('button', { name: 'Esita vastused' })).toBeInTheDocument();
    expect((screen.getAllByRole('radio')[0] as HTMLInputElement).checked).toBe(true);
    fireEvent.click(screen.getByRole('button', { name: 'Esita vastused' }));
    expect(loadDiagnostics()).toHaveLength(1);
    expect(loadDiagnostics()[0]!.startedAt).toBe(stored!.startedAt);
    expect(localStorage.getItem(DIAGNOSTIC_DRAFT_KEY)).toBeNull();
  });
});
