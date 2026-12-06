/**
 * Writes tools/tts/narration-queue.json: the reading passages that may be
 * narrated (see NARRATION_TYPES), with the exact text and its SHA-256.
 * Run with `npm run narration:queue`. The local TTS run reads this file.
 */
import { createHash } from 'node:crypto';
import { readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { dialogueText, narrationText } from '../../src/services/content/narration';
import { NARRATION_TYPES, exerciseSchema } from '../../src/types/content';

const root = join(import.meta.dirname, '..', '..');
const dir = join(root, 'data', 'lugemine');
const queue = readdirSync(dir)
  .filter((n) => n.endsWith('.json'))
  .sort()
  .map((n) => exerciseSchema.parse(JSON.parse(readFileSync(join(dir, n), 'utf8'))))
  .filter((ex) => ex.passage && (NARRATION_TYPES as readonly string[]).includes(ex.type) && ex.review.status !== 'rejected')
  .map((ex) => {
    const text = narrationText(ex);
    return {
      id: ex.id,
      file: `audio/lugemine/${ex.id}.mp3`,
      textSha256: createHash('sha256').update(text, 'utf8').digest('hex'),
      words: text.split(/\s+/).length,
      text,
    };
  });
writeFileSync(join(import.meta.dirname, 'narration-queue.json'), JSON.stringify(queue, null, 2) + '\n');
console.log(`narration-queue.json: ${queue.length} passages, ${queue.reduce((a, q) => a + q.words, 0)} words`);

const kDir = join(root, 'data', 'kuulamine');
const dialogues = readdirSync(kDir)
  .filter((n) => n.endsWith('.json'))
  .sort()
  .map((n) => exerciseSchema.parse(JSON.parse(readFileSync(join(kDir, n), 'utf8'))))
  .filter((ex) => ex.synthAudio && ex.review.status !== 'rejected')
  .map((ex) => {
    const sa = ex.synthAudio!;
    return {
      id: ex.id,
      file: sa.file,
      speed: sa.speed,
      voices: sa.voices,
      script: sa.script,
      scriptSha256: createHash('sha256').update(dialogueText(sa), 'utf8').digest('hex'),
    };
  });
writeFileSync(join(import.meta.dirname, 'dialogue-queue.json'), JSON.stringify(dialogues, null, 2) + '\n');
console.log(`dialogue-queue.json: ${dialogues.length} scripts`);
