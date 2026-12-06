import { expect,test } from '@playwright/test';

test('a government error schedules only government and survives reload',async({page})=>{
  await page.goto('./#/harjutus/tegusonade-rektsioon');
  await page.getByTestId('select-i1:g1').selectOption('ajalugu');
  await page.getByRole('button',{name:'Kontrolli'}).click();
  await page.goto('./#/treening');
  await expect(page.getByTestId('delayed-rektsioon')).toBeVisible();
  await expect(page.getByTestId('delayed-kaanded')).toHaveCount(0);
  await page.reload();
  await expect(page.getByTestId('delayed-rektsioon')).toBeVisible();
  const data=await page.evaluate(()=>JSON.parse(localStorage.getItem('eesti-b2:state')!));
  expect(data.schemaVersion).toBe(3);
  expect(data.firstAttempts[0].topicScores).toEqual([{grammar:'rektsioon',total:6,correct:0,incorrect:1,unanswered:5,unverified:0}]);
});
