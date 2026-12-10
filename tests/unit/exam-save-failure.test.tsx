import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { AppStateProvider } from '../../src/hooks/useAppState';
import { App } from '../../src/App';
import { sessionKey } from '../../src/services/exam/session';
import { WRITING_SESSION_KEY } from '../../src/services/exam/writingSession';

// Copilot audit 9.12 (claim 1): the exam pages showed results before the submit was stored.
const renderApp = (hash: string) => {
  window.location.hash = hash;
  return render(<AppStateProvider><App /></AppStateProvider>);
};
afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
  localStorage.clear();
});
const failWrites = () => vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => { throw new Error('quota'); });

describe('exam submit is shown only after it is stored', () => {
  it('reading exam stays open with an alert when the submit cannot be saved, and submits on retry', () => {
    vi.spyOn(window, 'confirm').mockReturnValue(true);
    renderApp('/eksam/lugemine');
    fireEvent.click(screen.getByRole('button', { name: 'Alusta eksamit' }));
    const spy = failWrites();
    fireEvent.click(screen.getByRole('button', { name: 'Esita vastused' }));
    expect(screen.queryByTestId('exam-results')).toBeNull();
    expect(screen.getByRole('alert')).toBeInTheDocument();
    expect(JSON.parse(localStorage.getItem(sessionKey('lugemine'))!).submittedAt).toBeNull();
    spy.mockRestore();
    fireEvent.click(screen.getByRole('button', { name: 'Esita vastused' }));
    expect(screen.getByTestId('exam-results')).toBeInTheDocument();
    expect(screen.queryByRole('alert')).toBeNull();
    expect(JSON.parse(localStorage.getItem(sessionKey('lugemine'))!).submittedAt).not.toBeNull();
  });

  it('writing exam keeps the text editable when the submit cannot be saved', () => {
    vi.spyOn(window, 'confirm').mockReturnValue(true);
    renderApp('/eksam/kirjutamine');
    fireEvent.click(screen.getByRole('button', { name: 'Alusta eksamit' }));
    const [first] = screen.getAllByTestId('exam-writing-text') as HTMLTextAreaElement[];
    fireEvent.change(first, { target: { value: 'Lugupeetud korraldaja!' } });
    const spy = failWrites();
    fireEvent.click(screen.getByRole('button', { name: 'Esita vastused' }));
    expect(screen.queryByTestId('writing-exam-complete')).toBeNull();
    expect(screen.getByRole('alert')).toBeInTheDocument();
    // Typing while storage fails is not swallowed: the alert stays and the text is visible.
    fireEvent.change(first, { target: { value: 'Lugupeetud korraldaja! Kirjutan' } });
    expect(first.value).toBe('Lugupeetud korraldaja! Kirjutan');
    expect(first.readOnly).toBe(false);
    spy.mockRestore();
    fireEvent.click(screen.getByRole('button', { name: 'Esita vastused' }));
    expect(screen.getByTestId('writing-exam-complete')).toBeInTheDocument();
    const stored = JSON.parse(localStorage.getItem(WRITING_SESSION_KEY)!);
    expect(stored.submittedAt).not.toBeNull();
    expect(Object.values(stored.drafts)).toContain('Lugupeetud korraldaja! Kirjutan');
  });
});
