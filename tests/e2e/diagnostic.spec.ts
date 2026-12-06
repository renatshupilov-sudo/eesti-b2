import { expect, test } from '@playwright/test';

test('diagnostic links, result history and starter training plan survive reload', async ({ page }) => {
  await page.goto('./');
  await page.getByRole('link', { name: 'Algdiagnostika' }).click();
  await page.getByRole('button', { name: 'Alusta diagnostikat' }).click();
  await expect(page.getByTestId('diagnostic-result')).toHaveCount(0);
  page.once('dialog', d => d.accept());
  await page.getByRole('button', { name: 'Esita vastused' }).click();
  await expect(page.getByTestId('diagnostic-result').locator('li')).toHaveCount(7);
  await page.reload();
  await expect(page.getByTestId('diagnostic-history').locator('li')).toHaveCount(1);
  await page.getByRole('button', { name: 'Uus katse' }).click();
  page.once('dialog', d => d.accept());
  await page.getByRole('button', { name: 'Esita vastused' }).click();
  await expect(page.getByTestId('diagnostic-history').locator('li')).toHaveCount(2);
  await page.goto('./#/treening');
  await expect(page.getByTestId('training-plan')).toBeVisible();
  await expect(page.getByTestId('training-plan')).toContainText('Diagnostika põhjal');
});
