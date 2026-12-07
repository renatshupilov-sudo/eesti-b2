/**
 * Validates every JSON file in /data. Run with `npm run validate:data`.
 * Exits with code 1 on any problem so CI and `npm run build` fail.
 */
import { createHash } from 'node:crypto';
import { existsSync, readFileSync, readdirSync, statSync } from 'node:fs';
import { join, relative } from 'node:path';
import { validateGrammarLessons } from '../src/services/content/grammarLessons';
import { validateVocabulary } from '../src/services/content/vocabularyCards';
import { dialogueConfigText, dialogueText, narrationConfigText, narrationText } from '../src/services/content/narration';
import { validateContent } from '../src/services/content/validate';
import { validateWritingTasks } from '../src/services/content/writingTasks';

const root = join(import.meta.dirname, '..');
const dataDir = join(root, 'data');
const SKILL_DIRS = ['lugemine', 'kuulamine', 'kirjutamine', 'grammatika', 'sonavara'];

const files: Record<string, unknown> = {};
let parseErrors = 0;
for (const dir of SKILL_DIRS) {
  const full = join(dataDir, dir);
  if (!statSync(full, { throwIfNoEntry: false })?.isDirectory()) continue;
  for (const name of readdirSync(full).filter((n) => n.endsWith('.json'))) {
    const path = join(full, name);
    const rel = relative(root, path).split('\\').join('/');
    try {
      files[rel] = JSON.parse(readFileSync(path, 'utf8'));
    } catch (e) {
      console.error(`✗ ${rel}: invalid JSON — ${(e as Error).message}`);
      parseErrors++;
    }
  }
}

const read = (p: string) => JSON.parse(readFileSync(join(dataDir, p), 'utf8'));
const result = validateContent(files, read('taxonomy/topics.json'), read('taxonomy/grammar.json'));

const lessonErrors = validateGrammarLessons(read('lessons/grammar.json'), result.grammar, result.exercises);
for (const message of lessonErrors) console.error(`✗ data/lessons/grammar.json: ${message}`);
const vocabularyErrors = validateVocabulary(read('vocabulary/cards.json'), result.topics.map(t => t.id));
for (const message of vocabularyErrors) console.error(`✗ data/vocabulary/cards.json: ${message}`);
const writingErrors = validateWritingTasks(read('writing/tasks.json'), result.topics.map(t => t.id));
for (const message of writingErrors) console.error(`✗ data/writing/tasks.json: ${message}`);
// Synthetic narration: the audio file exists and was generated from the current text.
const narrationErrors: string[] = [];
const sha256 = (data: string | Buffer) => createHash('sha256').update(data).digest('hex');
/** The MP3 on disk is the one that was generated, and the settings did not change since. */
function checkRecording(id: string, file: string, r: { audioSha256?: string; configSha256?: string }, config: string) {
  const path = join(root, 'public', file);
  if (r.audioSha256 && existsSync(path) && sha256(readFileSync(path)) !== r.audioSha256)
    narrationErrors.push(`${id}: public/${file} is not the recording described by audioSha256 (regenerated? update the metadata and listen again)`);
  if (r.configSha256 && sha256(config) !== r.configSha256)
    narrationErrors.push(`${id}: synthesis settings changed after generation (model/voice/speed/text) — regenerate the audio`);
}
for (const ex of result.exercises) {
  const n = ex.narration;
  if (!n) continue;
  if (!existsSync(join(root, 'public', n.file))) narrationErrors.push(`${ex.id}: narration file public/${n.file} is missing`);
  const sha = createHash('sha256').update(narrationText(ex), 'utf8').digest('hex');
  if (sha !== n.textSha256) narrationErrors.push(`${ex.id}: passage changed after the narration was generated (regenerate audio, see tools/tts/README.md)`);
  checkRecording(ex.id, n.file, n, narrationConfigText(n));
}
for (const ex of result.exercises) {
  const sa = ex.synthAudio;
  if (!sa) continue;
  const published = ex.review.status !== 'draft' && ex.review.status !== 'rejected';
  if (published && !existsSync(join(root, 'public', sa.file))) narrationErrors.push(`${ex.id}: synthAudio file public/${sa.file} is missing`);
  const sha = createHash('sha256').update(dialogueText(sa), 'utf8').digest('hex');
  if (sha !== sa.scriptSha256) narrationErrors.push(`${ex.id}: script changed — set scriptSha256 to ${sha} and regenerate the audio (tools/tts/README.md)`);
  checkRecording(ex.id, sa.file, sa, dialogueConfigText(sa));
}
for (const message of narrationErrors) console.error(`✗ narration: ${message}`);
for (const warning of result.warnings) console.warn(`⚠ ${warning.file}: ${warning.message}`);
console.log(`Option quality warnings: ${result.warnings.length} (non-blocking).`);
for (const issue of result.issues) console.error(`✗ ${issue.file}: ${issue.message}`);
const byType = new Map<string, number>();
for (const ex of result.exercises) byType.set(ex.type, (byType.get(ex.type) ?? 0) + 1);
console.log(`Checked ${Object.keys(files).length} exercise files: ${[...byType].map(([t, n]) => `${t}=${n}`).join(', ')}`);

if (result.issues.length > 0 || parseErrors > 0 || narrationErrors.length > 0 || lessonErrors.length > 0 || vocabularyErrors.length > 0 || writingErrors.length > 0) {
  console.error(`Content validation FAILED with ${result.issues.length + parseErrors + narrationErrors.length + lessonErrors.length + vocabularyErrors.length + writingErrors.length} issue(s).`);
  process.exit(1);
}
console.log('Content validation passed.');
