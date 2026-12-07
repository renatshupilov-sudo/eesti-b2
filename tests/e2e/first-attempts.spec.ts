import { expect, test } from '@playwright/test';

test('legacy history migrates and perfect repeats cannot inflate first accuracy on progress or training', async ({ page }) => {
  // Seed before React mounts; never race the provider's initial storage effect.
  await page.addInitScript(() => {
    if (sessionStorage.getItem('first-attempts-seeded')) return;
    const first = {
      exerciseId: 'tais-ja-osasihitis', exerciseVersion: 1, exerciseType: 'dropdown', skill: 'grammatika',
      grammar: ['sihitis'], topic: 'igapaevaelu', date: '2026-12-01T10:00:00Z',
      total: 10, correct: 4, incorrect: 6, unanswered: 0,
    };
    localStorage.setItem('eesti-b2:state', JSON.stringify({
      schemaVersion: 1, settings: { lang: 'et', theme: 'system' }, mistakes: {},
      attempts: [first, ...Array.from({ length: 5 }, (_, i) => ({ ...first, date: new Date(Date.parse(first.date) + (i + 1) * 60000).toISOString(), correct: 10, incorrect: 0 }))],
    }));
    sessionStorage.setItem('first-attempts-seeded', '1');
  });
  await page.goto('./#/minu-edusammud');
  await expect(page.getByTestId('first-accuracy')).toHaveText('40%');
  await expect(page.getByTestId('repeat-accuracy')).toHaveText('100%');
  await page.goto('./#/treening');
  await expect(page.getByTestId('first-accuracy')).toHaveText('40%');
  await expect(page.getByTestId('repeat-accuracy')).toHaveText('100%');
  await page.reload();
  await expect(page.getByTestId('first-accuracy')).toHaveText('40%');
  // Wait for the migrated state to actually be persisted, not just rendered.
  await expect.poll(() => page.evaluate(() => JSON.parse(localStorage.getItem('eesti-b2:state') ?? '{}').firstAttempts?.length)).toBe(1);
  const stored = await page.evaluate(() => JSON.parse(localStorage.getItem('eesti-b2:state')!));
  expect(stored.attempts).toHaveLength(6);
  expect(stored.firstAttempts).toHaveLength(1);
  expect(stored.attempts.map((a: { firstAttempt: boolean }) => a.firstAttempt)).toEqual([true, false, false, false, false, false]);
});
