import { expect,test } from '@playwright/test';

test('export, reset and import restore first-attempt statistics',async({page},testInfo)=>{
  await page.goto('./#/harjutus/tegusonade-rektsioon');
  await page.getByTestId('select-i1:g1').selectOption('ajalugu');
  await page.getByRole('button',{name:'Kontrolli'}).click();
  await page.goto('./#/seaded');
  const download=page.waitForEvent('download');
  await page.getByRole('button',{name:'Ekspordi',exact:true}).click();
  const file=testInfo.outputPath('progress.json');
  await (await download).saveAs(file);
  await page.evaluate(()=>{localStorage.removeItem('eesti-b2:state');});
  await page.reload();
  await page.goto('./#/minu-edusammud');
  await expect(page.getByTestId('progress-empty')).toBeVisible();
  await page.goto('./#/seaded');
  await page.getByTestId('backup-input').setInputFiles(file);
  await expect(page.getByTestId('backup-preview')).toContainText('Katseid: 1');
  await page.getByRole('button',{name:'Jätka importimist'}).click();
  await page.getByRole('button',{name:'Asenda andmed',exact:true}).click();
  await page.waitForLoadState('load');
  await page.goto('./#/minu-edusammud');
  await expect(page.getByTestId('first-accuracy')).toHaveText('0%');
  expect(await page.evaluate(()=>localStorage.getItem('eesti-b2:rollback:v1'))).not.toBeNull();
});
