import { describe, expect, it } from 'vitest';
import { render, screen } from '@testing-library/react';
import { AppStateProvider } from '../../src/hooks/useAppState';
import { ExercisePlayer } from '../../src/pages/ExercisePage';
import { narrationText } from '../../src/services/content/narration';
import { crossCheckExercise } from '../../src/services/content/validate';
import { exerciseSchema, type Exercise } from '../../src/types/content';
import { defaultState } from '../../src/services/storage/schema';

const tax = { topics: new Set(['meedia']), grammar: new Set<string>() };

/** A synthetic fixture: tests the rules only, it is not content and is not in data/. */
const base = exerciseSchema.parse({
  id: 'test-lugemine',
  version: 1,
  type: 'multiple-choice',
  title: { et: 'Test', ru: 'Тест' },
  instruction: { et: 'Loe ja vasta.', ru: 'Читайте и отвечайте.' },
  skill: 'lugemine',
  topic: 'meedia',
  level: 'B2',
  grammar: [],
  passage: { title: 'Pealkiri', paragraphs: [' Esimene lõik. ', 'Teine lõik.'] },
  narration: {
    file: 'audio/lugemine/test-lugemine.mp3',
    engine: 'piper',
    model: 'et_EE-news-medium',
    voice: 'Vesta',
    textSha256: '0'.repeat(64),
    generatedAt: '2026-12-06',
    audioSha256: '1'.repeat(64),
    configSha256: '2'.repeat(64),
  },
  items: [
    { id: 'q1', prompt: 'Küsimus?', options: [{ id: 'a', text: 'Üks' }, { id: 'b', text: 'Kaks' }, { id: 'c', text: 'Kolm' }], correct: 'a', explanation: { et: 'Selgitus.', ru: 'Объяснение.' } },
  ],
  source: { kind: 'original', name: 'Test' },
  license: { id: 'CC-BY-4.0' },
  review: { status: 'validated' },
}) as Exercise;

const check = (patch: Partial<Exercise>) => crossCheckExercise({ ...base, ...patch } as Exercise, tax);

describe('reading narration (synthetic TTS)', () => {
  it('narration text is title + trimmed paragraphs, blank-line separated', () => {
    expect(narrationText(base)).toBe('Pealkiri\n\nEsimene lõik.\n\nTeine lõik.');
    expect(narrationText({ passage: undefined })).toBe('');
  });

  it('a reading passage with narration passes', () => {
    expect(check({})).toEqual([]);
  });

  it('only reading, only types that give no answers away, file named after id, listener needs a date', () => {
    expect(check({ skill: 'grammatika' }).join()).toContain('only allowed for skill lugemine');
    expect(check({ type: 'paragraph-order', items: [{ id: 'o1', paragraphs: [{ id: 'p1', text: 'A.' }, { id: 'p2', text: 'B.' }], order: ['p1', 'p2'] }] } as unknown as Partial<Exercise>).join()).toContain('give answers away');
    expect(check({ passage: undefined }).join()).toContain('needs a passage');
    expect(check({ narration: { ...base.narration!, file: 'audio/lugemine/other.mp3' } }).join()).toContain('named after the exercise id');
    expect(check({ narration: { ...base.narration!, listenedBy: 'X' } }).join()).toContain('requires narration.listenedAt');
  });

  it('schema rejects other paths and engines', () => {
    expect(exerciseSchema.safeParse({ ...base, narration: { ...base.narration, file: '../x.mp3' } }).success).toBe(false);
    expect(exerciseSchema.safeParse({ ...base, narration: { ...base.narration, engine: 'cloud' } }).success).toBe(false);
  });

  it('player is labelled as a machine voice and not checked by ear', () => {
    render(
      <AppStateProvider initial={defaultState('ru')}>
        <ExercisePlayer exercise={base} initialSeed={1} />
      </AppStateProvider>,
    );
    expect(screen.getByTestId('narration-audio').getAttribute('src')).toMatch(/audio\/lugemine\/test-lugemine\.mp3$/);
    expect(screen.getByTestId('narration').textContent).toContain('Машинный голос');
    expect(screen.getByTestId('narration').textContent).toContain('ещё не проверена');
  });
});
