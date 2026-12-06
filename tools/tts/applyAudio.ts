import { createHash } from 'node:crypto';
import { copyFileSync, existsSync, mkdirSync, readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { dialogueConfigText, narrationConfigText } from '../../src/services/content/narration';
import { exerciseSchema } from '../../src/types/content';

/** One entry of the generation manifest written next to the MP3s by the local TTS run. */
export interface ManifestEntry {
  model: string;
  engine?: string;
  speed: number;
  /** Reading narration. */
  voice?: string;
  textSha256?: string;
  /** Synthetic listening. */
  voices?: Record<string, string>;
  scriptSha256?: string;
  /** SHA-256 of the MP3 as written by the generator. */
  audioSha256: string;
}

export interface ApplyOptions {
  listenedBy?: string;
  listenedAt?: string;
  today?: string;
}

const sha256 = (d: string | Buffer) => createHash('sha256').update(d).digest('hex');

/**
 * Applies generated recordings from `dir` (MP3s + manifest.json) to the exercises
 * under `root`. The manifest is the generation record: its settings must equal
 * the exercise's current settings and its audioSha256 must equal the file, or
 * the recording is rejected before anything is copied. A recording whose
 * audio or settings differ from what was listened to loses its listened fields,
 * unless listenedBy is given for this import.
 */
export function applyRecordings(root: string, dir: string, opts: ApplyOptions = {}): { applied: string[]; errors: string[] } {
  const errors: string[] = [];
  const applied: string[] = [];
  const manifestPath = join(dir, 'manifest.json');
  if (!existsSync(manifestPath)) return { applied, errors: ['manifest.json missing in ' + dir] };
  const manifest = JSON.parse(readFileSync(manifestPath, 'utf8')) as Record<string, ManifestEntry>;
  const today = opts.today ?? new Date().toISOString().slice(0, 10);
  const plan: (() => void)[] = [];

  for (const skill of ['lugemine', 'kuulamine'] as const) {
    const dataDir = join(root, 'data', skill);
    if (!existsSync(dataDir)) continue;
    for (const name of readdirSync(dataDir).filter((f) => f.endsWith('.json'))) {
      const path = join(dataDir, name);
      const raw = JSON.parse(readFileSync(path, 'utf8'));
      const key = skill === 'lugemine' ? 'narration' : 'synthAudio';
      if (!raw[key]) continue;
      const ex = exerciseSchema.parse(raw);
      const mp3 = join(dir, `${ex.id}.mp3`);
      if (!existsSync(mp3)) continue;
      const m = manifest[ex.id];
      if (!m) { errors.push(`${ex.id}: no manifest entry`); continue; }
      const audioSha256 = sha256(readFileSync(mp3));
      if (m.audioSha256 !== audioSha256) { errors.push(`${ex.id}: MP3 does not match manifest audioSha256`); continue; }
      const engine = (m.engine ?? 'piper') as 'piper';
      let generatedConfig: string;
      let currentConfig: string;
      if (key === 'narration') {
        const n = ex.narration!;
        if (!m.voice || !m.textSha256) { errors.push(`${ex.id}: manifest lacks voice/textSha256`); continue; }
        generatedConfig = narrationConfigText({ engine, model: m.model, voice: m.voice, speed: m.speed, textSha256: m.textSha256 });
        currentConfig = narrationConfigText(n);
      } else {
        const sa = ex.synthAudio!;
        if (!m.voices || !m.scriptSha256) { errors.push(`${ex.id}: manifest lacks voices/scriptSha256`); continue; }
        generatedConfig = dialogueConfigText({ engine, model: m.model, voices: m.voices as typeof sa.voices, speed: m.speed, scriptSha256: m.scriptSha256 });
        currentConfig = dialogueConfigText(sa);
      }
      if (generatedConfig !== currentConfig) {
        errors.push(`${ex.id}: recording was generated with other settings than the exercise has now (model/voice/speed/text) — regenerate`);
        continue;
      }
      const configSha256 = sha256(generatedConfig);
      const rec = raw[key];
      plan.push(() => {
        const target = join(root, 'public', rec.file);
        mkdirSync(dirname(target), { recursive: true });
        copyFileSync(mp3, target);
        const same = rec.audioSha256 === audioSha256 && rec.configSha256 === configSha256;
        if (!same || (rec.listenedAudioSha256 && rec.listenedAudioSha256 !== audioSha256)) {
          delete rec.listenedBy; delete rec.listenedAt; delete rec.listenedAudioSha256;
        }
        rec.speed = m.speed;
        rec.generatedAt = same && rec.generatedAt ? rec.generatedAt : today;
        rec.audioSha256 = audioSha256;
        rec.configSha256 = configSha256;
        if (opts.listenedBy) { rec.listenedBy = opts.listenedBy; rec.listenedAt = opts.listenedAt; rec.listenedAudioSha256 = audioSha256; }
        writeFileSync(path, JSON.stringify(raw, null, 2) + '\n');
        applied.push(ex.id);
      });
    }
  }
  if (errors.length === 0) for (const step of plan) step();
  return { applied, errors };
}
