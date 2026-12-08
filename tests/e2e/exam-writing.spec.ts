import { expect, test } from '@playwright/test';

test('writing exam restores both drafts and reveals self-check only at timeout', async ({ page }) => {
  await page.clock.install({ time: new Date('2026-12-06T10:00:00Z') });
  await page.goto('./#/eksam/kirjutamine');
  await page.getByRole('button', { name: 'Alusta eksamit' }).click();
  await expect(page.getByTestId('exam-timer')).toHaveText('80:00');
  const editors = page.getByTestId('exam-writing-text');
  await expect(editors).toHaveCount(2);
  await editors.nth(0).fill('Tere päevast!');
  await editors.nth(1).fill('Minu arvates on see oluline.');
  await expect(page.getByTestId('exam-writing-review')).toHaveCount(0);
  await expect(page.getByTestId('exam-writing-sample')).toHaveCount(0);
  const key = 'eesti-b2:exam-writing:v1';
  const deadline = await page.evaluate(k => JSON.parse(localStorage.getItem(k)!).deadline, key);
  await page.clock.fastForward(60_000);
  await page.reload();
  await expect(page.getByTestId('exam-timer')).toHaveText(/78:5[0-9]|79:00/);
  await expect(editors.nth(0)).toHaveValue('Tere päevast!');
  await expect(editors.nth(1)).toHaveValue('Minu arvates on see oluline.');
  expect(await page.evaluate(k => JSON.parse(localStorage.getItem(k)!).deadline, key)).toBe(deadline);
  await page.clock.fastForward(80 * 60_000);
  await expect(page.getByTestId('writing-exam-complete')).toBeVisible();
  await expect(editors.nth(0)).toHaveAttribute('readonly', '');
  await expect(page.getByTestId('exam-writing-review')).toHaveCount(2);
  await expect(page.getByTestId('exam-selected-tasks').locator('li')).toHaveCount(2);
  await expect(page.getByTestId('exam-writing-sample')).toHaveCount(2);
  await expect(page.getByTestId('result-line')).toHaveCount(0);
  await page.reload();
  await expect(page.getByTestId('writing-exam-complete')).toBeVisible();
  expect(await page.evaluate(() => JSON.parse(localStorage.getItem('eesti-b2:exam-writing-history:v1')!).length)).toBe(1);
});

test('manual submission also reveals examples without scoring', async ({ page }) => {
  await page.goto('./#/eksam/kirjutamine');
  await page.getByRole('button', { name: 'Alusta eksamit' }).click();
  page.once('dialog', dialog => dialog.accept());
  await page.getByRole('button', { name: 'Esita vastused' }).click();
  await expect(page.getByTestId('writing-exam-complete')).toBeVisible();
  await expect(page.getByTestId('exam-writing-sample')).toHaveCount(2);
});

test('incompatible writing draft survives cancellation and a failed replacement write', async ({ page }) => {
  await page.goto('./#/eksam/kirjutamine');
  const key = 'eesti-b2:exam-writing:v1';
  await page.getByRole('button', { name: 'Alusta eksamit' }).click();
  await page.getByTestId('exam-writing-text').first().fill('Minu alles hoitav mustand.');
  const raw = await page.evaluate(k => {
    const data = JSON.parse(localStorage.getItem(k)!);
    data.taskRevisions[0] = 'incompatible-revision';
    const old = JSON.stringify(data);
    localStorage.setItem(k, old);
    return old;
  }, key);
  await page.reload();
  const start = page.getByRole('button', { name: 'Alusta eksamit' });
  await expect(page.getByText(/Salvestatud kirjutamiskatset ei saa taastada/)).toBeVisible();
  page.once('dialog', dialog => dialog.dismiss());
  await start.click();
  expect(await page.evaluate(k => localStorage.getItem(k), key)).toBe(raw);
  await expect(page.getByTestId('exam-timer')).toHaveCount(0);
  await page.evaluate(k => {
    const original = Storage.prototype.setItem;
    Storage.prototype.setItem = function(name, value) {
      if (name === k) throw new DOMException('Test quota failure', 'QuotaExceededError');
      original.call(this, name, value);
    };
  }, key);
  page.once('dialog', dialog => dialog.accept());
  await start.click();
  await expect(page.getByText(/Salvestatud kirjutamiskatset ei saa taastada/)).toBeVisible();
  await expect(page.getByText('Eksami salvestamine ebaõnnestus või ülesanded puuduvad.')).toBeVisible();
  await expect(page.getByTestId('exam-timer')).toHaveCount(0);
  expect(await page.evaluate(k => localStorage.getItem(k), key)).toBe(raw);
  expect(await page.evaluate(old => Array.from({ length: localStorage.length }, (_, i) => localStorage.key(i))
    .some(k => k !== null && k.includes(':exam-kirjutamine') && localStorage.getItem(k) === old), raw)).toBe(true);
  await page.reload();
  page.once('dialog', dialog => dialog.accept());
  await page.getByRole('button', { name: 'Alusta eksamit' }).click();
  await expect(page.getByTestId('exam-timer')).toBeVisible();
  expect(await page.evaluate(k => localStorage.getItem(k), key)).not.toBe(raw);
  expect(await page.evaluate(old => Array.from({ length: localStorage.length }, (_, i) => localStorage.key(i))
    .some(k => k !== null && k.includes(':exam-kirjutamine') && localStorage.getItem(k) === old), raw)).toBe(true);
});
