import type { Exercise, Narration, SynthAudio } from '../../types/content';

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

/**
 * Synthesis settings a recording depends on, as text (hashed into configSha256).
 * Changing the model, a voice, the speed or the text without regenerating the
 * audio makes the stored configSha256 stale, so validation fails.
 */
export function narrationConfigText(n: Pick<Narration, 'engine' | 'model' | 'voice' | 'speed' | 'textSha256'>): string {
  return [`engine=${n.engine}`, `model=${n.model}`, `voice=${n.voice}`, `speed=${n.speed}`, `text=${n.textSha256}`].join('\n');
}

export function dialogueConfigText(sa: Pick<SynthAudio, 'engine' | 'model' | 'voices' | 'speed' | 'scriptSha256'>): string {
  const voices = Object.keys(sa.voices).sort().map((k) => `${k}:${sa.voices[k]}`).join(',');
  return [`engine=${sa.engine}`, `model=${sa.model}`, `voices=${voices}`, `speed=${sa.speed}`, `script=${sa.scriptSha256}`].join('\n');
}

/** Rules shared by narration and synthAudio about generation and listening. */
export function recordingBindingErrors(r: { generatedAt?: string; audioSha256?: string; configSha256?: string; listenedBy?: string; listenedAt?: string; listenedAudioSha256?: string }, field: string): string[] {
  const errors: string[] = [];
  if (r.generatedAt && !r.audioSha256) errors.push(`${field}.audioSha256 is required once the audio is generated`);
  if (r.generatedAt && !r.configSha256) errors.push(`${field}.configSha256 is required once the audio is generated`);
  if (r.listenedBy && !r.listenedAt) errors.push(`${field}.listenedBy requires ${field}.listenedAt`);
  if (r.listenedBy && !r.listenedAudioSha256) errors.push(`${field}.listenedBy requires ${field}.listenedAudioSha256 (the recording that was heard)`);
  if (r.listenedAudioSha256 && r.listenedAudioSha256 !== r.audioSha256)
    errors.push(`${field}: the recording changed after it was listened to (listenedAudioSha256 ≠ audioSha256); a person must listen again`);
  return errors;
}
