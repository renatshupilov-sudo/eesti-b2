/**
 * Puts generated recordings into the app and fills their metadata.
 *
 *   npm run narration:apply -- <dir-with-mp3s> [--listened-by "Name" --listened-at YYYY-MM-DD]
 *
 * For every <id>.mp3 in <dir> whose exercise has `narration` (data/lugemine) or
 * `synthAudio` (data/kuulamine): copies it to public/, sets generatedAt (today
 * unless already set by the manifest), audioSha256 and configSha256. A changed
 * file clears listenedBy/listenedAt/listenedAudioSha256 unless --listened-by
 * is given, which records that this exact file was heard.
 */
import { createHash } from 'node:crypto';
import { copyFileSync, existsSync, readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { dialogueConfigText, narrationConfigText } from '../../src/services/content/narration';
import { exerciseSchema } from '../../src/types/content';

const args = process.argv.slice(2);
const dir = args[0];
const opt = (name: string) => { const i = args.indexOf(name); return i >= 0 ? args[i + 1] : undefined; };
const listenedBy = opt('--listened-by');
const listenedAt = opt('--listened-at');
if (!dir || (listenedBy && !listenedAt)) {
  console.error('usage: npm run narration:apply -- <dir> [--listened-by "Name" --listened-at YYYY-MM-DD]');
  process.exit(2);
}
const root = join(import.meta.dirname, '..', '..');
const sha256 = (d: string | Buffer) => createHash('sha256').update(d).digest('hex');
const today = new Date().toISOString().slice(0, 10);
let n = 0;
for (const skill of ['lugemine', 'kuulamine']) {
  const dataDir = join(root, 'data', skill);
  for (const name of readdirSync(dataDir).filter((f) => f.endsWith('.json'))) {
    const path = join(dataDir, name);
    const raw = JSON.parse(readFileSync(path, 'utf8'));
    const ex = exerciseSchema.parse(raw);
    const key = skill === 'lugemine' ? 'narration' : 'synthAudio';
    const rec = raw[key];
    if (!rec) continue;
    const mp3 = join(dir, `${ex.id}.mp3`);
    if (!existsSync(mp3)) continue;
    const audioSha256 = sha256(readFileSync(mp3));
    copyFileSync(mp3, join(root, 'public', rec.file));
    const parsed = key === 'narration' ? ex.narration! : ex.synthAudio!;
    const config = key === 'narration' ? narrationConfigText(ex.narration!) : dialogueConfigText(ex.synthAudio!);
    if (rec.audioSha256 !== audioSha256 && !listenedBy) {
      delete rec.listenedBy; delete rec.listenedAt; delete rec.listenedAudioSha256;
    }
    rec.speed = parsed.speed;
    rec.generatedAt = rec.audioSha256 === audioSha256 && rec.generatedAt ? rec.generatedAt : today;
    rec.audioSha256 = audioSha256;
    rec.configSha256 = sha256(config);
    if (listenedBy) { rec.listenedBy = listenedBy; rec.listenedAt = listenedAt; rec.listenedAudioSha256 = audioSha256; }
    writeFileSync(path, JSON.stringify(raw, null, 2) + '\n');
    console.log(`${ex.id}: ${audioSha256.slice(0, 12)}${listenedBy ? ` listened by ${listenedBy}` : ''}`);
    n++;
  }
}
console.log(`${n} recording(s) applied`);
