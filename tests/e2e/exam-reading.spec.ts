import { expect, test } from '@playwright/test';

test('reading exam preserves answers and deadline and automatically submits', async ({ page }) => {
  const initial = new Date('2026-12-06T10:00:00Z');
  await page.clock.install({ time: initial });
  await page.goto('./#/eksam/lugemine');
  await page.getByRole('button', { name: 'Alusta eksamit' }).click();
  await expect(page.getByTestId('exam-timer')).toHaveText('70:00');
  await expect(page.getByTestId('exam-results')).toHaveCount(0);
  const select = page.locator('main select').first();
  await select.selectOption({ index: 1 });
  const selected = await select.inputValue();
  const key = 'eesti-b2:exam-reading:v1';
  const deadline = await page.evaluate(k => JSON.parse(localStorage.getItem(k)!).deadline, key);
  await page.clock.fastForward(60_000);
  await page.reload();
  await expect(page.getByTestId('exam-timer')).toHaveText(/68:5[0-9]|69:00/);
  await expect(select).toHaveValue(selected);
  expect(await page.evaluate(k => JSON.parse(localStorage.getItem(k)!).deadline, key)).toBe(deadline);
  await expect(page.getByTestId('exam-results')).toHaveCount(0);
  await page.clock.fastForward(70 * 60_000);
  await expect(page.getByTestId('exam-results')).toBeVisible();
  await expect(select).toBeDisabled();
  await expect(page.getByTestId('exam-timer')).toHaveText('0:00');
  await page.reload();
  await expect(page.getByTestId('exam-results')).toBeVisible();
  const history = await page.evaluate(() => JSON.parse(localStorage.getItem('eesti-b2:exam-reading-history:v1')!));
  expect(history).toHaveLength(1);
  expect(history[0].submittedAt).toBe(deadline);
  expect(history[0].taskIds).toHaveLength(4);
  await expect(page.getByTestId('exam-selected-tasks').locator('li')).toHaveCount(4);
});

test('incompatible reading attempt survives cancellation and a failed replacement write', async ({ page }) => {
  await page.goto('./#/eksam/lugemine');
  const key = 'eesti-b2:exam-reading:v1';
  await page.getByRole('button', { name: 'Alusta eksamit' }).click();
  await page.locator('main select').first().selectOption({ index: 1 });
  const raw = await page.evaluate(k => {
    const data = JSON.parse(localStorage.getItem(k)!);
    data.taskRevisions[0] = 'incompatible-revision';
    const old = JSON.stringify(data);
    localStorage.setItem(k, old);
    return old;
  }, key);
  await page.reload();
  const start = page.getByRole('button', { name: 'Alusta eksamit' });
  await expect(page.getByText(/Salvestatud katset ei saa taastada/)).toBeVisible();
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
  await expect(page.getByText(/Salvestatud katset ei saa taastada/)).toBeVisible();
  await expect(page.getByText('Eksami salvestamine ebaõnnestus või ülesanded puuduvad.')).toBeVisible();
  await expect(page.getByTestId('exam-timer')).toHaveCount(0);
  expect(await page.evaluate(k => localStorage.getItem(k), key)).toBe(raw);
  expect(await page.evaluate(old => Array.from({ length: localStorage.length }, (_, i) => localStorage.key(i))
    .some(k => k !== null && k.includes(':exam-lugemine') && localStorage.getItem(k) === old), raw)).toBe(true);

  await page.reload();
  page.once('dialog', dialog => dialog.accept());
  await page.getByRole('button', { name: 'Alusta eksamit' }).click();
  await expect(page.getByTestId('exam-timer')).toBeVisible();
  expect(await page.evaluate(k => localStorage.getItem(k), key)).not.toBe(raw);
  expect(await page.evaluate(old => Array.from({ length: localStorage.length }, (_, i) => localStorage.key(i))
    .some(k => k !== null && k.includes(':exam-lugemine') && localStorage.getItem(k) === old), raw)).toBe(true);
});
