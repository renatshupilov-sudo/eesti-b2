import { createHash } from 'node:crypto';
import { existsSync, mkdirSync, mkdtempSync, readFileSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { applyRecordings } from '../../tools/tts/applyAudio';
import { dialogueText } from '../../src/services/content/narration';

const sha = (d: string | Buffer) => createHash('sha256').update(d).digest('hex');
const script = [{ speaker: 'A', text: 'Tere!' }, { speaker: 'B', text: 'Tere-tere.' }];
const scriptSha256 = sha(dialogueText({ script }));

/** A throwaway repo root with one draft listening exercise (not content). */
function setup() {
  const root = mkdtempSync(join(tmpdir(), 'apply-'));
  mkdirSync(join(root, 'data', 'kuulamine'), { recursive: true });
  const ex = {
    id: 'test-dialoog', version: 1, type: 'multiple-choice',
    title: { et: 'T', ru: 'T' }, instruction: { et: 'K', ru: 'K' },
    skill: 'kuulamine', topic: 'meedia', level: 'B2', grammar: [],
    synthAudio: { file: 'audio/kuulamine/test-dialoog.mp3', engine: 'piper', model: 'et_EE-news-medium', voices: { A: 'Albert', B: 'Vesta' }, script, speed: 0.95, scriptSha256 },
    items: [{ id: 'q1', prompt: 'K?', options: [{ id: 'a', text: '1' }, { id: 'b', text: '2' }, { id: 'c', text: '3' }], correct: 'a', explanation: { et: 'S', ru: 'S' } }],
    source: { kind: 'original', name: 'T' }, license: { id: 'CC-BY-4.0' }, review: { status: 'draft' },
  };
  const json = join(root, 'data', 'kuulamine', 'test-dialoog.json');
  writeFileSync(json, JSON.stringify(ex));
  const dir = mkdtempSync(join(tmpdir(), 'gen-'));
  const bytes = Buffer.from('fake mp3 bytes');
  writeFileSync(join(dir, 'test-dialoog.mp3'), bytes);
  const entry = { model: 'et_EE-news-medium', engine: 'piper', speed: 0.95, voices: { A: 'Albert', B: 'Vesta' }, scriptSha256, audioSha256: sha(bytes) };
  const writeManifest = (e: object) => writeFileSync(join(dir, 'manifest.json'), JSON.stringify({ 'test-dialoog': e }));
  writeManifest(entry);
  const read = () => JSON.parse(readFileSync(json, 'utf8'));
  const write = (d: object) => writeFileSync(json, JSON.stringify(d));
  return { root, dir, entry, writeManifest, read, write, bytes };
}

describe('narration:apply (generation manifest binding)', () => {
  it('applies a matching recording, creating public/ folders, and records listening on request', () => {
    const t = setup();
    expect(applyRecordings(t.root, t.dir, { today: '2026-12-06' }).errors).toEqual([]);
    expect(existsSync(join(t.root, 'public', 'audio', 'kuulamine', 'test-dialoog.mp3'))).toBe(true);
    const sa = t.read().synthAudio;
    expect(sa.audioSha256).toBe(sha(t.bytes));
    expect(sa.configSha256).toMatch(/^[0-9a-f]{64}$/);
    expect(sa.listenedBy).toBeUndefined();
    applyRecordings(t.root, t.dir, { listenedBy: 'P', listenedAt: '2026-12-06' });
    expect(t.read().synthAudio.listenedAudioSha256).toBe(sha(t.bytes));
  });

  it('rejects the same old MP3 after settings changed in the exercise (manifest has old settings)', () => {
    const t = setup();
    applyRecordings(t.root, t.dir, { listenedBy: 'P', listenedAt: '2026-12-06' });
    const d = t.read(); d.synthAudio.speed = 1; d.synthAudio.voices = { A: 'Kalev', B: 'Vesta' }; t.write(d);
    const r = applyRecordings(t.root, t.dir);
    expect(r.errors.join()).toContain('generated with other settings');
    expect(r.applied).toEqual([]);
  });

  it('a recording claimed for new settings (same bytes) loses the old listening', () => {
    const t = setup();
    applyRecordings(t.root, t.dir, { listenedBy: 'P', listenedAt: '2026-12-06' });
    const d = t.read(); d.synthAudio.speed = 1; t.write(d);
    t.writeManifest({ ...t.entry, speed: 1 });
    expect(applyRecordings(t.root, t.dir).errors).toEqual([]);
    const sa = t.read().synthAudio;
    expect(sa.listenedBy).toBeUndefined();
    expect(sa.listenedAudioSha256).toBeUndefined();
  });

  it('rejects an MP3 that is not the one in the manifest, copying nothing', () => {
    const t = setup();
    t.writeManifest({ ...t.entry, audioSha256: '0'.repeat(64) });
    const r = applyRecordings(t.root, t.dir);
    expect(r.errors.join()).toContain('does not match manifest');
    expect(existsSync(join(t.root, 'public', 'audio', 'kuulamine', 'test-dialoog.mp3'))).toBe(false);
  });
});
