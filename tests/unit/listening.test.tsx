import { describe, expect, it } from 'vitest';
import { render, screen } from '@testing-library/react';
import { AppStateProvider } from '../../src/hooks/useAppState';
import { ExercisePlayer } from '../../src/pages/ExercisePage';
import { crossCheckExercise } from '../../src/services/content/validate';
import { exerciseSchema, timecodeSeconds, type Exercise } from '../../src/types/content';
import { defaultState } from '../../src/services/storage/schema';

const tax = { topics: new Set(['meedia']), grammar: new Set<string>() };

/** A synthetic fixture: tests the rules only, it is not content and is not in data/. */
const base = exerciseSchema.parse({
  id: 'test-kuulamine',
  version: 1,
  type: 'multiple-choice',
  title: { et: 'Test', ru: 'Тест' },
  instruction: { et: 'Kuula ja vasta.', ru: 'Слушайте и отвечайте.' },
  skill: 'kuulamine',
  topic: 'meedia',
  level: 'B2',
  grammar: [],
  audio: {
    provider: 'err',
    url: 'https://vikerraadio.err.ee/1/test',
    programme: 'Testsaade',
    aired: '2026-12-01',
    start: '12:30',
    end: '16:05',
    listenedBy: 'Test Person',
    listenedAt: '2026-12-06',
  },
  items: [
    { id: 'q1', prompt: 'Küsimus?', options: [{ id: 'a', text: 'Üks' }, { id: 'b', text: 'Kaks' }, { id: 'c', text: 'Kolm' }], correct: 'a', explanation: { et: 'Selgitus.', ru: 'Объяснение.' } },
  ],
  source: { kind: 'external', name: 'ERR, Testsaade', url: 'https://vikerraadio.err.ee/1/test', checkedAt: '2026-12-06' },
  license: { id: 'LicenseRef-ERR-link-only' },
  review: { status: 'validated' },
}) as Exercise;

const check = (patch: Partial<Exercise>) => crossCheckExercise({ ...base, ...patch } as Exercise, tax);

describe('v0.4 listening: rules', () => {
  it('timecodes', () => {
    expect(timecodeSeconds('12:30')).toBe(750);
    expect(timecodeSeconds('1:02:03')).toBe(3723);
  });

  it('a valid listened ERR segment passes', () => {
    expect(check({})).toEqual([]);
  });

  it('needs audio, an ERR host, a forward segment and a listener unless draft', () => {
    expect(check({ audio: undefined }).join()).toContain('kuulamine needs audio');
    expect(check({ audio: { ...base.audio!, url: 'https://www.harno.ee/x' } }).join()).toContain('must point to ERR');
    expect(check({ audio: { ...base.audio!, end: '12:00' } }).join()).toContain('end must be after');
    const unlistened = { ...base.audio!, listenedBy: undefined, listenedAt: undefined };
    expect(check({ audio: unlistened }).join()).toContain('requires audio.listenedBy');
    expect(check({ audio: unlistened, review: { status: 'draft' } })).toEqual([]);
  });

  it('forbids a transcript passage, non-external source and audio outside kuulamine', () => {
    expect(check({ passage: { title: 'x', paragraphs: ['y'] } }).join()).toContain('must not have a passage');
    expect(check({ source: { kind: 'original', name: 'x' } }).join()).toContain('must be "external"');
    expect(check({ skill: 'lugemine' }).join()).toContain('only allowed for skill kuulamine');
  });
});

describe('v0.4 listening: UI', () => {
  it('shows the ERR link, segment and who listened; no embedded player', () => {
    const { container } = render(
      <AppStateProvider initial={defaultState()}>
        <ExercisePlayer exercise={base} initialSeed={1} />
      </AppStateProvider>,
    );
    const box = screen.getByTestId('audio-source');
    expect(box.textContent).toContain('Lõik 12:30–16:05');
    expect(box.textContent).toContain('Test Person');
    const link = screen.getByRole('link', { name: /Ava saade ERR-i lehel/ });
    expect(link).toHaveAttribute('href', 'https://vikerraadio.err.ee/1/test');
    expect(link).toHaveAttribute('target', '_blank');
    expect(link.getAttribute('rel')).toContain('noopener');
    expect(container.querySelector('audio, video, iframe')).toBeNull();
  });
});
