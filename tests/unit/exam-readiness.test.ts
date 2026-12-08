import { describe, expect, it } from 'vitest';
import { exercises, reviewExercises } from '../../src/services/content';
import { writingTasks } from '../../src/services/content/writingTasks';
import { assemble } from '../../src/services/exam/session';
import { examReadiness, readingWords } from '../../src/services/exam/readiness';

describe('exam readiness inventory', () => {
  it('counts drafts separately and agrees with current selection for published candidates', () => {
    const pool = [...exercises, ...reviewExercises];
    const report = examReadiness(pool, writingTasks);
    for (const mode of ['lugemine', 'kuulamine'] as const) {
      const selected = assemble(exercises, [], mode);
      const slots = report.objective.filter(s => s.mode === mode);
      expect(slots).toHaveLength(4);
      slots.forEach((s, i) => {
        expect(s.tasks.some(t => t.id === selected[i]?.id && t.published)).toBe(true);
        expect(s.published).toBe(s.tasks.filter(t => t.published).length);
        expect(s.drafts).toBe(s.tasks.filter(t => t.status === 'draft').length);
        expect(s.humanReviewRecorded).toBeLessThanOrEqual(s.published);
      });
    }
    expect(report.writing.flatMap(s => s.prototypes).length).toBe(writingTasks.filter(t => t.level === 'B2').length);
  });
  it('never counts a draft as published or human-approved', () => {
    const original = assemble(exercises)[0]!;
    const draft = { ...original, id: original.id + '-inventory-draft', review: { status: 'draft' as const } };
    const slot = examReadiness([draft], []).objective[0]!;
    expect(slot.published).toBe(0);
    expect(slot.drafts).toBe(1);
    expect(slot.humanReviewRecorded).toBe(0);
  });
  it('counts filled reading texts, not unused sentences or option banks', () => {
    const selected = assemble(exercises);
    const bank = selected[3]!;
    if (bank.type !== 'sentence-bank') throw new Error('fixture');
    const before = readingWords(bank);
    const changed = { ...bank, items: bank.items.map(i => ({ ...i, sentences: [...i.sentences, { id: 'extra', text: 'Unused extra sentence must not count.' }] })) };
    expect(readingWords(changed)).toBe(before);
    expect(before).toBeGreaterThan(0);
    expect(readingWords(selected[2]!)).toBeGreaterThan(0);
  });
  it('distinguishes recorded listening attestation from mere audio presence', () => {
    const e = assemble(exercises, [], 'kuulamine')[0]!;
    const unlistened = { ...e, synthAudio: { ...e.synthAudio!, listenedBy: undefined, listenedAt: undefined, listenedAudioSha256: undefined } };
    const slot = examReadiness([unlistened], []).objective.find(s => s.mode === 'kuulamine' && s.slot === 1)!;
    expect(slot.published).toBe(1);
    expect(slot.publishedListeningAttested).toBe(0);
  });
});
