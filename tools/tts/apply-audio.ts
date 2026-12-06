/**
 * Puts generated recordings into the app and fills their metadata.
 *
 *   npm run narration:apply -- <dir> [--listened-by "Name" --listened-at YYYY-MM-DD]
 *
 * <dir> holds <id>.mp3 files and manifest.json (the generation record: model,
 * engine, speed, voice/voices, textSha256/scriptSha256, audioSha256 per id).
 * Nothing is copied if any recording does not match its manifest or the
 * exercise's current settings. See applyRecordings().
 */
import { join } from 'node:path';
import { applyRecordings } from './applyAudio';

const args = process.argv.slice(2);
const dir = args[0];
const opt = (name: string) => { const i = args.indexOf(name); return i >= 0 ? args[i + 1] : undefined; };
const listenedBy = opt('--listened-by');
const listenedAt = opt('--listened-at');
if (!dir || (listenedBy && !listenedAt)) {
  console.error('usage: npm run narration:apply -- <dir> [--listened-by "Name" --listened-at YYYY-MM-DD]');
  process.exit(2);
}
const { applied, errors } = applyRecordings(join(import.meta.dirname, '..', '..'), dir, { listenedBy, listenedAt });
for (const e of errors) console.error(`✗ ${e}`);
if (errors.length) { console.error('Nothing applied.'); process.exit(1); }
console.log(`${applied.length} recording(s) applied${listenedBy ? `, listened by ${listenedBy}` : ''}: ${applied.join(', ')}`);
