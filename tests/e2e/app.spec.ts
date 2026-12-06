import { expect, test, type Page } from '@playwright/test';

function collectErrors(page: Page): string[] {
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('console', (m) => m.type() === 'error' && errors.push(m.text()));
  page.on('response', (r) => r.status() >= 400 && errors.push(`${r.status()} ${r.url()}`));
  return errors;
}

test('home page loads under /eesti-b2/ without errors', async ({ page }) => {
  const errors = collectErrors(page);
  await page.goto('./');
  await expect(page.getByRole('heading', { level: 1 })).toContainText('Õpi päris eesti keelt');
  expect(errors).toEqual([]);
});

test('deep links survive a reload (GitHub Pages routing)', async ({ page }) => {
  await page.goto('./#/grammatika');
  await expect(page.getByRole('heading', { level: 1, name: 'Grammatika' })).toBeVisible();
  await page.reload();
  await expect(page.getByRole('heading', { level: 1, name: 'Grammatika' })).toBeVisible();
  await page.goto('./#/harjutus/kohakaanded');
  await expect(page.getByRole('heading', { level: 1 })).toContainText('Käänded: kus? kuhu? kust?');
});

test('no horizontal scrolling on the exercise page', async ({ page }) => {
  await page.goto('./#/harjutus/sidesonad-keeleope');
  const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
  expect(overflow).toBeLessThanOrEqual(0);
});

test('drag and drop with the mouse, check, explanation', async ({ page, isMobile }) => {
  test.skip(isMobile, 'mouse drag is a desktop interaction');
  await page.goto('./#/harjutus/osastav-arvsona-jarel');
  const bank = page.getByTestId('word-bank');
  const gap = page.getByTestId('gap-i1:g1');
  await bank.getByRole('button', { name: 'venda', exact: true }).dragTo(gap);
  await expect(gap).toHaveText('venda');
  await expect(bank.getByRole('button', { name: 'venda', exact: true })).toHaveCount(0);

  // drag the word back from the gap into the bank
  await gap.dragTo(bank);
  await expect(bank.getByRole('button', { name: 'venda', exact: true })).toHaveCount(1);

  await bank.getByRole('button', { name: 'vend', exact: true }).dragTo(gap);
  await page.getByRole('button', { name: 'Kontrolli' }).click();
  await expect(page.getByTestId('result-line')).toContainText('0 / 5');
  // wording comes from data/grammatika/osastav-arvsona-jarel.json; only check the explanation block exists
  await expect(page.getByTestId('explanations')).toContainText('venda');
  await expect(page.getByTestId('explanations').locator('li').first()).toContainText(/Selgitus/);
});

test('tap mode works on touch screens', async ({ page, isMobile }) => {
  test.skip(!isMobile, 'touch-only');
  await page.goto('./#/harjutus/osastav-arvsona-jarel');
  const bank = page.getByTestId('word-bank');
  const pairs: [string, string][] = [['i1:g1', 'venda'], ['i2:g2', 'õuna'], ['i2:g3', 'piima'], ['i3:g4', 'õpilast'], ['i4:g5', 'lund']];
  for (const [gap, word] of pairs) {
    await bank.getByRole('button', { name: word, exact: true }).tap();
    await page.getByTestId(`gap-${gap}`).tap();
    await expect(page.getByTestId(`gap-${gap}`)).toHaveText(word);
  }
  await page.getByRole('button', { name: 'Kontrolli' }).tap();
  await expect(page.getByTestId('result-line')).toContainText('5 / 5');
});

test('progress, mistakes, language and theme survive a reload', async ({ page }) => {
  await page.goto('./#/harjutus/tais-ja-osasihitis');
  await page.getByTestId('select-i3:g3').selectOption('see film');
  await page.getByRole('button', { name: 'Kontrolli' }).click();
  await expect(page.getByTestId('result-line')).toContainText('0 / 6');

  await page.goto('./#/minu-vead');
  await page.reload();
  await expect(page.getByTestId('mistakes-count')).toContainText('Vigu kokku: 1');

  await page.goto('./#/treening');
  await expect(page.getByTestId('plan-reason-tais-ja-osasihitis')).toContainText('Parandamata vigu: 1');
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
  await page.goto('./#/minu-edusammud');
  await expect(page.getByTestId('weekly-table')).toBeVisible();
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);

  await page.goto('./#/seaded');
  await page.getByLabel('Tume', { exact: true }).check();
  await page.getByRole('button', { name: 'ru', exact: true }).click();
  await page.reload();
  await expect(page.locator('html')).toHaveClass(/dark/);
  await expect(page.locator('html')).toHaveAttribute('lang', 'ru');
  await expect(page.getByRole('heading', { level: 1, name: 'Настройки' })).toBeVisible();
});

test('finger drag works on touch screens', async ({ page, isMobile, browserName }) => {
  test.skip(!isMobile || browserName !== 'chromium', 'uses Chromium touch emulation via CDP');
  await page.goto('./#/harjutus/osastav-arvsona-jarel');
  const word = page.getByTestId('word-bank').getByRole('button', { name: 'lund', exact: true });
  const gap = page.getByTestId('gap-i4:g5');
  // Word order in the bank is random: bring the bank's bottom into view so both
  // the last gap and every word are on screen before touching.
  await page.getByTestId('word-bank').evaluate((el) => el.scrollIntoView({ block: 'end' }));
  const from = (await word.boundingBox())!;
  const to = (await gap.boundingBox())!;
  const viewport = page.viewportSize()!;
  for (const box of [from, to]) {
    expect(box.y).toBeGreaterThanOrEqual(0);
    expect(box.y + box.height).toBeLessThanOrEqual(viewport.height);
  }
  const cdp = await page.context().newCDPSession(page);
  const point = (x: number, y: number) => [{ x, y, id: 1, radiusX: 1, radiusY: 1, force: 1 }];
  const sx = from.x + from.width / 2;
  const sy = from.y + from.height / 2;
  const ex = to.x + to.width / 2;
  const ey = to.y + to.height / 2;
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: point(sx, sy) });
  for (let i = 1; i <= 10; i++) {
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: point(sx + ((ex - sx) * i) / 10, sy + ((ey - sy) * i) / 10) });
  }
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
  await expect(gap).toHaveText('lund');
});
