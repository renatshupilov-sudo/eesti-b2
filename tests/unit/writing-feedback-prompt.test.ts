import { describe, expect, it } from 'vitest';
import { writingTasks } from '../../src/services/content/writingTasks';
import { buildFeedbackPrompt } from '../../src/services/content/writingFeedbackPrompt';

describe('writing: AI feedback prompt', () => {
  const letter = writingTasks.find((w) => w.kind === 'poolametlik-kiri')!;
  const summary = writingTasks.find((w) => w.kind === 'kokkuvote-arvamus')!;

  it('contains the task, every point, the criteria and the learner text', () => {
    const p = buildFeedbackPrompt(letter, '  Tere! Kirjutan teile seoses kursusega.  ', 'et');
    expect(p).toContain(letter.situation);
    for (const point of letter.points) expect(p).toContain(point);
    expect(p).toContain('Kirjal on pöördumine, lõputervitus ja allkiri.');
    expect(p).toContain('ÕPPIJA TEKST (5 sõna):\n<<<\nTere! Kirjutan teile seoses kursusega.\n>>>');
    expect(p).toContain('Ära anna ametlikku punktisummat');
    expect(p).not.toContain('vene keeles');
  });

  it('adds the source data table for a summary task and asks for Russian explanations in RU mode', () => {
    const p = buildFeedbackPrompt(summary, 'Tekst.', 'ru');
    expect(p).toContain('LÄHTEANDMED: ' + summary.data!.title);
    expect(p).toContain(`| ${summary.data!.rows[0]!.label} | ${summary.data!.rows[0]!.values.join(' | ')} |`);
    expect(p).toContain('vene keeles');
  });
});
