import { describe, expect, it } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { VocabularyCards } from '../../src/components/VocabularyCards';
import { AppStateProvider } from '../../src/hooks/useAppState';
import { vocabularyCards, validateVocabulary } from '../../src/services/content/vocabularyCards';
import { topics } from '../../src/services/content';
import { loadDictionary, saveDictionary, clearDictionary, DICTIONARY_KEY } from '../../src/services/storage/dictionary';
import { defaultState } from '../../src/services/storage/schema';

describe('vocabulary cards', () => {
  it('validates topic IDs and duplicate cards', () => {
    const ids = topics.map(t => t.id);
    expect(validateVocabulary(vocabularyCards, ids)).toEqual([]);
    expect(validateVocabulary([vocabularyCards[0], vocabularyCards[0]], ids)).not.toEqual([]);
    expect(validateVocabulary([{ ...vocabularyCards[0], topic: 'missing' }], ids)).not.toEqual([]);
  });
  it('protects corrupt and unavailable storage', () => {
    expect(loadDictionary(null).status).toBe('unavailable');
    expect(saveDictionary(['test'], null)).toBe(false);
    localStorage.setItem(DICTIONARY_KEY, '{bad');
    expect(loadDictionary().status).toBe('protected');
    expect(saveDictionary(['test'])).toBe(false);
    expect(localStorage.getItem(DICTIONARY_KEY)).toBe('{bad');
  });
  it('explicit deletion restores writes after corrupt storage', () => {
    localStorage.setItem(DICTIONARY_KEY, '{bad');
    expect(clearDictionary(null)).toBe(false);
    expect(clearDictionary()).toBe(true);
    expect(saveDictionary(['test'])).toBe(true);
    expect(loadDictionary().ids).toEqual(['test']);
  });
  it('requires confirmation and recovers corrupt dictionary through UI', async () => {
    localStorage.setItem(DICTIONARY_KEY, '{bad');
    const user = userEvent.setup();
    render(<AppStateProvider initial={defaultState()}><VocabularyCards /></AppStateProvider>);
    await user.click(screen.getByRole('button', { name: 'Tühjenda isiklik sõnastik' }));
    await user.click(screen.getByRole('button', { name: 'Loobu' }));
    expect(localStorage.getItem(DICTIONARY_KEY)).toBe('{bad');
    await user.click(screen.getByRole('button', { name: 'Tühjenda isiklik sõnastik' }));
    await user.click(screen.getByRole('button', { name: 'Kinnita sõnastiku kustutamine' }));
    await user.click(screen.getByRole('button', { name: 'Lisa sõnastikku' }));
    expect(loadDictionary().ids).toEqual([vocabularyCards[0]!.id]);
  });
  it('persists unique IDs', () => {
    localStorage.removeItem(DICTIONARY_KEY);
    expect(saveDictionary(['test', 'test'])).toBe(true);
    expect(loadDictionary().ids).toEqual(['test']);
  });
  it('reveals translation, saves and filters personal cards after reload', async () => {
    localStorage.removeItem(DICTIONARY_KEY);
    const user = userEvent.setup();
    const card = vocabularyCards[0]!;
    const mount = () => render(<AppStateProvider initial={defaultState()}><VocabularyCards /></AppStateProvider>);
    const first = mount();
    expect(screen.queryByText(card.translation)).toBeNull();
    await user.click(screen.getByRole('button', { name: 'Näita tõlget' }));
    expect(screen.getByText(card.translation)).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Lisa sõnastikku' }));
    first.unmount();
    mount();
    await user.click(screen.getByRole('button', { name: 'Minu sõnastik (1)' }));
    expect(screen.getByText(card.lemma)).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Eemalda sõnastikust' }));
    expect(screen.getByText('Selles valikus pole kaarte.')).toBeInTheDocument();
  });
});
