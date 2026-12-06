import { describe, expect, it } from 'vitest';
import { fireEvent, render, screen } from '@testing-library/react';
import { AppStateProvider } from '../../src/hooks/useAppState';
import { ExercisePlayer } from '../../src/pages/ExercisePage';
import { dialogueConfigText, dialogueText, narrationConfigText, recordingBindingErrors } from '../../src/services/content/narration';
import { crossCheckExercise } from '../../src/services/content/validate';
import { exerciseSchema, type Exercise } from '../../src/types/content';
import { defaultState } from '../../src/services/storage/schema';

const tax = { topics: new Set(['meedia']), grammar: new Set<string>() };

/** A synthetic fixture: tests the rules only, it is not content and is not in data/. */
const base = exerciseSchema.parse({
  id: 'test-dialoog',
  version: 1,
  type: 'multiple-choice',
  title: { et: 'Test', ru: 'Тест' },
  instruction: { et: 'Kuula ja vasta.', ru: 'Слушайте и отвечайте.' },
  skill: 'kuulamine',
  topic: 'meedia',
  level: 'B2',
  grammar: [],
  synthAudio: {
    file: 'audio/kuulamine/test-dialoog.mp3',
    engine: 'piper',
    model: 'et_EE-news-medium',
    voices: { A: 'Albert', B: 'Vesta' },
    speakerNames: { A: 'Saatejuht', B: 'Külaline' },
    script: [{ speaker: 'A', text: ' Tere! ' }, { speaker: 'B', text: 'Tere, aitäh kutsumast.' }],
    speed: 0.95,
    scriptSha256: '0'.repeat(64),
    generatedAt: '2026-12-06',
    audioSha256: '1'.repeat(64),
    configSha256: '2'.repeat(64),
    listenedBy: 'Test Person',
    listenedAt: '2026-12-06',
    listenedAudioSha256: '1'.repeat(64),
  },
  items: [
    { id: 'q1', prompt: 'Kes tervitab esimesena?', options: [{ id: 'a', text: 'Saatejuht' }, { id: 'b', text: 'Külaline' }, { id: 'c', text: 'Keegi' }], correct: 'a', explanation: { et: 'Selgitus.', ru: 'Объяснение.' } },
  ],
  source: { kind: 'original', name: 'Test' },
  license: { id: 'CC-BY-4.0' },
  review: { status: 'validated' },
}) as Exercise;

const check = (patch: Partial<Exercise>) => crossCheckExercise({ ...base, ...patch } as Exercise, tax);
const sa = base.synthAudio!;

describe('synthetic listening (machine voices)', () => {
  it('dialogue text is one trimmed "SPEAKER: text" line per turn', () => {
    expect(dialogueText(sa)).toBe('A: Tere!\nB: Tere, aitäh kutsumast.');
  });

  it('a listened machine-voiced script passes', () => {
    expect(check({})).toEqual([]);
  });

  it('rules: one audio kind, voices for all speakers, listener unless draft, no external source, no passage', () => {
    expect(check({ synthAudio: undefined }).join()).toContain('needs audio');
    expect(check({ audio: { provider: 'err', url: 'https://vikerraadio.err.ee/1/x', programme: 'X', aired: '2026-12-01', start: '1:00', end: '2:00' } }).join()).toContain('not both');
    expect(check({ synthAudio: { ...sa, script: [{ speaker: 'C', text: 'Hei' }] } }).join()).toContain('speaker "C" has no voice');
    expect(check({ synthAudio: { ...sa, file: 'audio/kuulamine/muu.mp3' } }).join()).toContain('named after the exercise id');
    const unlistened = { ...sa, listenedBy: undefined, listenedAt: undefined, listenedAudioSha256: undefined };
    expect(check({ synthAudio: unlistened }).join()).toContain('requires synthAudio.listenedBy');
    expect(check({ synthAudio: unlistened, review: { status: 'draft' } })).toEqual([]);
    expect(check({ source: { kind: 'external', name: 'X', url: 'https://err.ee/x', checkedAt: '2026-12-06' } }).join()).toContain('not external');
    expect(check({ passage: { title: 'T', paragraphs: ['P'] } }).join()).toContain('must not have a passage');
    expect(check({ skill: 'lugemine' }).join()).toContain('synthAudio is only allowed for skill kuulamine');
  });

  it('schema: only known voices, one-letter speaker ids', () => {
    expect(exerciseSchema.safeParse({ ...base, synthAudio: { ...sa, voices: { A: 'Siri' } } }).success).toBe(false);
    expect(exerciseSchema.safeParse({ ...base, synthAudio: { ...sa, voices: { host: 'Albert' } } }).success).toBe(false);
  });

  it('UI: labelled practice, transcript hidden until checking', () => {
    render(
      <AppStateProvider initial={defaultState()}>
        <ExercisePlayer exercise={base} initialSeed={1} />
      </AppStateProvider>,
    );
    expect(screen.getByTestId('synth-audio-player').getAttribute('src')).toMatch(/audio\/kuulamine\/test-dialoog\.mp3$/);
    expect(screen.getByTestId('synth-audio').textContent).toContain('masinhäältega (Albert, Vesta)');
    expect(screen.getByTestId('synth-audio').textContent).toContain('Test Person');
    expect(screen.queryByTestId('transcript')).toBeNull();
    expect(screen.getByTestId('transcript-hidden')).toBeTruthy();
    fireEvent.click(screen.getByRole('radio', { name: /Saatejuht/ }));
    fireEvent.click(screen.getByRole('button', { name: 'Kontrolli' }));
    expect(screen.getByTestId('transcript').textContent).toMatch(/Saatejuht:\s+Tere!/);
  });
});

describe('recording binding (audio + settings + listening)', () => {
  const h = (c: string) => c.repeat(64);
  it('generated audio needs audio and config hashes; listening is bound to the heard file', () => {
    expect(recordingBindingErrors({ generatedAt: '2026-12-06' }, 'x').join()).toContain('x.audioSha256 is required');
    expect(recordingBindingErrors({ generatedAt: '2026-12-06', audioSha256: h('a') }, 'x').join()).toContain('x.configSha256 is required');
    const ok = { generatedAt: '2026-12-06', audioSha256: h('a'), configSha256: h('c'), listenedBy: 'P', listenedAt: '2026-12-06', listenedAudioSha256: h('a') };
    expect(recordingBindingErrors(ok, 'x')).toEqual([]);
    expect(recordingBindingErrors({ ...ok, listenedAudioSha256: undefined }, 'x').join()).toContain('requires x.listenedAudioSha256');
    expect(recordingBindingErrors({ ...ok, audioSha256: h('b') }, 'x').join()).toContain('changed after it was listened to');
  });

  it('config text changes with model, any voice, speed or script', () => {
    const c = dialogueConfigText(sa);
    expect(dialogueConfigText({ ...sa, voices: { A: 'Kalev', B: 'Vesta' } })).not.toBe(c);
    expect(dialogueConfigText({ ...sa, speed: 1 })).not.toBe(c);
    expect(dialogueConfigText({ ...sa, model: 'other' })).not.toBe(c);
    expect(dialogueConfigText({ ...sa, scriptSha256: h('f') })).not.toBe(c);
    expect(dialogueConfigText({ ...sa, voices: { B: 'Vesta', A: 'Albert' } })).toBe(c);
    const n = { engine: 'piper' as const, model: 'm', voice: 'Vesta', speed: 0.95, textSha256: h('1') };
    expect(narrationConfigText({ ...n, voice: 'Mari' })).not.toBe(narrationConfigText(n));
  });

  it('adapted scripts are labelled with their source', () => {
    render(
      <AppStateProvider initial={defaultState()}>
        <ExercisePlayer exercise={{ ...base, source: { kind: 'adapted', name: 'Vikipeedia, „Test“ (CC BY-SA 4.0)', url: 'https://et.wikipedia.org/wiki/Test', checkedAt: '2026-12-06' } } as Exercise} initialSeed={1} />
      </AppStateProvider>,
    );
    expect(screen.getByTestId('synth-audio').textContent).toContain('kohandatud avatud litsentsiga allikast: Vikipeedia');
  });
});
