import { expect,test } from '@playwright/test';

test('a wrong answer schedules a delayed check, which becomes due after one day',async({page})=>{
  await page.clock.install({time:new Date('2026-12-01T10:00:00Z')});
  await page.goto('./#/harjutus/ma-ja-da-tegevusnimi');
  await page.locator('input[name="ma-ja-da-tegevusnimi-q1"][value="b"]').check();
  await page.getByRole('button',{name:'Kontrolli'}).click();
  await page.goto('./#/treening');
  const row=page.getByTestId('delayed-ma-da-infinitiiv');
  await expect(row).toBeVisible();
  await expect(row.getByRole('link',{name:'Alusta kontrolli'})).toHaveCount(0);
  await page.clock.fastForward(86400000);
  await page.reload();
  await expect(row.getByRole('link',{name:'Alusta kontrolli'})).toBeVisible();
  const link=await row.getByRole('link',{name:'Alusta kontrolli'}).getAttribute('href');
  expect(link).not.toContain('/harjutus/ma-ja-da-tegevusnimi?');
  await row.getByRole('link',{name:'Alusta kontrolli'}).click();
  await expect(page.getByText('Teine sama teema harjutus')).toBeVisible();
  await page.getByRole('button',{name:'Kontrolli'}).click();
  await page.goto('./#/treening');
  await expect(row.getByRole('link',{name:'Alusta kontrolli'})).toBeVisible();
});
