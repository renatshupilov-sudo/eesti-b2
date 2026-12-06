import { expect, test } from '@playwright/test';

test('listening exam keeps deadline and hides transcripts until automatic submission', async ({ page }) => {
  await page.clock.install({ time: new Date('2026-12-06T10:00:00Z') });
  await page.goto('./#/eksam/kuulamine');
  await page.getByRole('button', { name: 'Alusta eksamit' }).click();
  await expect(page.getByTestId('exam-timer')).toHaveText('40:00');
  await expect(page.getByTestId('synth-audio-player')).toHaveCount(4);
  await expect(page.getByTestId('transcript')).toHaveCount(0);
  await expect(page.getByTestId('exam-results')).toHaveCount(0);
  const input = page.locator('main input[type="text"]').first();
  await input.fill('katse');
  const key = 'eesti-b2:exam-listening:v1';
  const deadline = await page.evaluate(k => JSON.parse(localStorage.getItem(k)!).deadline, key);
  await page.clock.fastForward(60_000);
  await page.reload();
  await expect(page.getByTestId('exam-timer')).toHaveText(/38:5[0-9]|39:00/);
  await expect(input).toHaveValue('katse');
  expect(await page.evaluate(k => JSON.parse(localStorage.getItem(k)!).deadline, key)).toBe(deadline);
  await expect(page.getByTestId('transcript')).toHaveCount(0);
  await page.clock.fastForward(40 * 60_000);
  await expect(page.getByTestId('exam-results')).toBeVisible();
  await expect(page.getByTestId('transcript')).toHaveCount(4);
  await expect(input).toHaveAttribute('readonly', '');
  await page.reload();
  await expect(page.getByTestId('exam-results')).toBeVisible();
  expect(await page.evaluate(() => JSON.parse(localStorage.getItem('eesti-b2:exam-listening-history:v1')!).length)).toBe(1);
});
