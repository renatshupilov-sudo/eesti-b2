import type { Exercise, SynthAudio } from '../../types/content';

/**
 * The exact text a narration is generated from: passage title, then each
 * paragraph, separated by blank lines. tools/tts uses the same function (via
 * the exported queue), and the validator hashes it to detect stale audio.
 */
export function narrationText(ex: Pick<Exercise, 'passage'>): string {
  if (!ex.passage) return '';
  return [ex.passage.title, ...ex.passage.paragraphs].map((s) => s.trim()).join('\n\n');
}

/**
 * The exact script a synthetic listening recording is generated from, one
 * "SPEAKER: text" line per turn. Hashed to detect stale audio.
 */
export function dialogueText(sa: Pick<SynthAudio, 'script'>): string {
  return sa.script.map((l) => `${l.speaker}: ${l.text.trim()}`).join('\n');
}
