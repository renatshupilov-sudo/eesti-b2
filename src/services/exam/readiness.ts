import type { Exercise } from '../../types/content';
import type { WritingTask } from '../content/writingTasks';
import { countWords } from '../content/writingTasks';
import { evaluateExercise } from '../../engine/evaluate';
import { eligibleReading, FORMATS, LISTENING_FORMATS, type ExamMode } from './session';

const ranges = [[500, 600], [300, 400], [230, 270], [350, 400]] as const;

/** Only an inventory of current metadata, not human acceptance or an exam score. */
export function readingWords(e: Exercise): number | null {
  if (e.type === 'dropdown') return countWords(e.items.map(i =>
    i.text.replace(/\{\{([^}]+)\}\}/g, (_, id: string) => i.gaps.find(g => g.id === id)?.answers[0] ?? '')
  ).join(' '));
  if (e.type === 'sentence-bank') return countWords(e.items.flatMap(i => i.paragraphs.map(p =>
    p.replace(/\{\{([^}]+)\}\}/g, (_, id: string) => i.sentences.find(s => s.id === i.gaps.find(g => g.id === id)?.answer)?.text ?? '')
  )).join(' '));
  return e.passage ? countWords(e.passage.paragraphs.join(' ')) : null;
}

function published(e: Exercise): boolean {
  return e.review.status !== 'draft' && e.review.status !== 'rejected';
}
function fitsSlot(e: Exercise, mode: ExamMode, index: number): boolean {
  if (e.skill !== mode || e.level !== 'B2') return false;
  if (mode === 'lugemine') {
    // Reuse the production blueprint, ignoring status only for inventory of drafts.
    return eligibleReading({ ...e, review: { ...e.review, status: 'validated' } }, index);
  }
  // Mirrors current listening assembler (not an official Harno format claim).
  return e.type === LISTENING_FORMATS[index] && !!e.synthAudio &&
    (index === 0 ? e.id.startsWith('b2-luhitekstid-') : index === 1 ? e.id.startsWith('b2-intervjuu-') : true);
}
export function examReadiness(pool: readonly Exercise[], writing: readonly WritingTask[]) {
  const objective = (['lugemine', 'kuulamine'] as const).flatMap(mode =>
    (mode === 'lugemine' ? FORMATS : LISTENING_FORMATS).map((format, index) => {
      const tasks = pool.filter(e => fitsSlot(e, mode, index)).map(e => {
        const words = mode === 'lugemine' ? readingWords(e) : null;
        const range = ranges[index];
        const lengthInRange = words !== null && range ? words >= range[0] && words <= range[1] : null;
        const audio = e.synthAudio;
        return {
          id: e.id, version: e.version, status: e.review.status, published: published(e),
          humanReviewRecorded: ['linguistic_review', 'approved'].includes(e.review.status) && !!e.review.reviewedBy,
          words, lengthInRange, answerSlots: evaluateExercise(e, {}).length,
          listeningAttestation: mode === 'kuulamine' ? !!(audio?.generatedAt && audio.audioSha256 && audio.listenedBy && audio.listenedAt && audio.listenedAudioSha256 === audio.audioSha256) : null,
        };
      }).sort((a, b) => a.id.localeCompare(b.id));
      return { mode, slot: index + 1, format,
        published: tasks.filter(t => t.published).length,
        drafts: tasks.filter(t => t.status === 'draft').length,
        rejected: tasks.filter(t => t.status === 'rejected').length,
        humanReviewRecorded: tasks.filter(t => t.published && t.humanReviewRecorded).length,
        publishedLengthInRange: mode === 'lugemine' ? tasks.filter(t => t.published && t.lengthInRange).length : null,
        publishedListeningAttested: mode === 'kuulamine' ? tasks.filter(t => t.published && t.listeningAttestation).length : null,
        tasks };
    }));
  const writingSlots = [
    ['poolametlik-kiri', 'mitteametlik-kiri'],
    ['kokkuvote-arvamus', 'arutlev-tekst'],
  ].map((kinds, i) => ({
    slot: i + 1, kinds, prototypes: writing.filter(t => t.level === 'B2' && kinds.includes(t.kind)).map(t => ({id: t.id, version: t.version, targetWords: t.targetWords})).sort((a,b) => a.id.localeCompare(b.id)),
  }));
  return { objective, writing: writingSlots };
}
