import { expect,test } from '@playwright/test';

test('dropdown draft restores same answers and shuffled order across navigation and reload',async({page})=>{
  await page.goto('./#/harjutus/tegusonade-rektsioon');
  const select=page.getByTestId('select-i1:g1');
  await select.selectOption('ajaloost');
  const order=await select.locator('option').allTextContents();
  await page.goto('./#/grammatika');
  await page.goto('./#/harjutus/tegusonade-rektsioon');
  await expect(select).toHaveValue('ajaloost');
  await page.reload();
  await expect(page.getByTestId('draft-restored')).toBeVisible();
  await expect(select).toHaveValue('ajaloost');
  expect(await select.locator('option').allTextContents()).toEqual(order);
  await page.getByRole('button',{name:'Kontrolli'}).click();
  await expect(page.getByTestId('result-line')).toBeVisible();
  await page.reload();
  await expect(select).toHaveValue('');
});

test('outdated draft is not applied',async({page})=>{
  await page.addInitScript(()=>{
    if(sessionStorage.getItem('draft-seeded'))return;
    localStorage.setItem('eesti-b2:exercise-draft:v1:tegusonade-rektsioon',JSON.stringify({version:1,exerciseId:'tegusonade-rektsioon',exerciseVersion:999,seed:123,responses:{'i1:g1':'ajaloost'}}));
    sessionStorage.setItem('draft-seeded','1');
  });
  await page.goto('./#/harjutus/tegusonade-rektsioon');
  await expect(page.getByTestId('draft-outdated')).toBeVisible();
  await expect(page.getByTestId('select-i1:g1')).toHaveValue('');
});

test('drag-drop draft reconstructs placements and bank',async({page})=>{
  await page.goto('./#/harjutus/osastav-arvsona-jarel');
  const bank=page.getByTestId('word-bank');
  await bank.getByRole('button',{name:'venda',exact:true}).click();
  await page.getByTestId('gap-i1:g1').click();
  await expect(page.getByTestId('gap-i1:g1')).toHaveText('venda');
  const order=await bank.locator('button').allTextContents();
  await page.reload();
  await expect(page.getByTestId('gap-i1:g1')).toHaveText('venda');
  expect(await bank.locator('button').allTextContents()).toEqual(order);
});

test('recovery deletion requires confirmation and leaves other keys',async({page})=>{
  await page.addInitScript(()=>{
    if(sessionStorage.getItem('recovery-seeded'))return;
    localStorage.setItem('eesti-b2:state:backup','broken');
    localStorage.setItem('eesti-b2:dictionary:v1','["test"]');
    sessionStorage.setItem('recovery-seeded','1');
  });
  await page.goto('./#/seaded');
  await page.getByRole('button',{name:'Kustuta säilitatud algandmed',exact:true}).click();
  await expect(page.getByRole('alertdialog')).toBeVisible();
  await Promise.all([
    page.waitForEvent('framenavigated',{predicate:f=>f===page.mainFrame()}),
    page.getByRole('button',{name:'Kustuta algandmed',exact:true}).click(),
  ]);
  await expect(page.getByRole('button',{name:'Ekspordi',exact:true})).toBeVisible();
  await expect(page.getByRole('button',{name:'Kustuta säilitatud algandmed',exact:true})).toHaveCount(0);
  expect(await page.evaluate(()=>localStorage.getItem('eesti-b2:dictionary:v1'))).toBe('["test"]');
});
