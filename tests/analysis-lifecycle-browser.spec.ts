import {test,expect} from '@playwright/test';
import {report} from './fixtures/report.mjs';
for(const viewport of [{width:1280,height:900},{width:390,height:844}])test.describe(`${viewport.width}px`,()=>{
 test.use({viewport});
 async function open(page:any){await page.goto(process.env.BAUGUARD_UI_URL||'http://127.0.0.1:4175');await page.evaluate(report=>{localStorage.setItem('userSession',JSON.stringify({sessionKind:'local-demo',email:'fixture@example.test',companyName:'Fixture',companyType:'Baumeister',subscriptionPlan:'Free'}));localStorage.setItem('bauAnalyseHistory',JSON.stringify([report]));},report);await page.reload();await page.locator('input[type=file]').setInputFiles({name:'fixture.txt',mimeType:'text/plain',buffer:Buffer.from('Fixture only, not a real document.')});}
 test('pending analysis locks history changes; logout ignores late report and preserves existing bytes',async({page})=>{
  let release:any,started:any;const entered=new Promise(r=>started=r);await page.route('**/api/analyze',async route=>{started();await new Promise<void>(r=>release=r);try{await route.fulfill({json:report});}catch{}});
  await open(page);const before=await page.evaluate(()=>localStorage.getItem('bauAnalyseHistory'));await page.getByRole('button',{name:'Risiken jetzt finden',exact:true}).click();await entered;
  await page.getByRole('button',{name:viewport.width<1000?'Verlauf':'Mein Verlauf',exact:true}).click();await expect(page.getByRole('button',{name:'Alle Einträge löschen',exact:true})).toBeDisabled();await expect(page.getByRole('button',{name:`Bericht löschen: ${report.documentName}`,exact:true})).toBeDisabled();const row=page.getByRole('button',{name:`Bericht öffnen: ${report.documentName}`,exact:true});await expect(row).toBeDisabled();
  await expect(page.getByRole('heading',{name:'Dein Verlauf',exact:true})).toBeVisible();await page.getByRole('button',{name:'Abmelden',exact:true}).filter({visible:true}).click();release();await expect(page.getByRole('heading',{name:'Dein Verlauf',exact:true})).toHaveCount(0);expect(await page.evaluate(()=>localStorage.getItem('bauguard.local-demo-session.v1'))).toBe('null');expect(await page.evaluate(()=>JSON.parse(localStorage.getItem('userSession')||'{}').sessionKind)).toBe('local-demo');expect(await page.evaluate(()=>localStorage.getItem('bauAnalyseHistory'))).toBe(before);
 });
 test('failed analysis retains file and history; explicit retry creates one exportable report',async({page})=>{
  let calls=0;await page.route('**/api/analyze',r=>r.fulfill({status:++calls===1?503:200,json:calls===1?{error:'PRIVATE'}:report}));await open(page);await page.getByRole('button',{name:'Risiken jetzt finden',exact:true}).click();await expect(page.getByText('Die Analyse ist derzeit nicht verfügbar.',{exact:false})).toBeVisible();await page.getByRole('button',{name:'Risiken jetzt finden',exact:true}).click();await expect(page.getByRole('heading',{name:'fixture.txt',exact:true})).toBeVisible();const downloading=page.waitForEvent('download');await page.getByRole('button',{name:'TXT herunterladen',exact:true}).click();const stream=await(await downloading).createReadStream();let text='';for await(const chunk of stream!)text+=chunk.toString('utf8');expect(text).toContain('Fixture cost.');expect(calls).toBe(2);expect(await page.evaluate(()=>JSON.parse(localStorage.getItem('bauAnalyseHistory')||'[]').length)).toBe(2);
 });
 test('document stays reviewed while pending, then can be replaced and explicitly retried',async({page})=>{
  let started!: ()=>void, release!: ()=>void;
  const entered=new Promise<void>(resolve=>{started=resolve;});
  const first=new Promise<void>(resolve=>{release=resolve;});
  const requests:string[]=[];
  await page.route('**/api/analyze',async route=>{
   requests.push(route.request().postDataJSON().documentText);
   if(requests.length===1){
    started();
    await first;
    await route.fulfill({json:report}).catch(()=>{});
    return;
   }
   await route.fulfill({json:report});
  });
  await open(page);
  await page.getByRole('button',{name:'Risiken jetzt finden',exact:true}).click();
  await entered;
  const remove=page.getByRole('button',{name:'Entfernen',exact:true});
  const input=page.locator('input[type=file]');
  await expect(remove).toBeDisabled();
  await expect(input).toBeDisabled();
  await expect(page.getByRole('heading',{name:'fixture.txt',exact:true})).toBeVisible();
  await page.getByRole('button',{name:'Warten auf Analyse beenden',exact:true}).click();
  release();
  await expect(remove).toBeEnabled();
  await remove.click();
  await input.setInputFiles({name:'reviewed.txt',mimeType:'text/plain',buffer:Buffer.from('Reviewed replacement')});
  await page.getByRole('button',{name:'Risiken jetzt finden',exact:true}).click();
  await expect(page.getByRole('heading',{name:'reviewed.txt',exact:true})).toBeVisible();
  await expect(page.getByRole('button',{name:'TXT herunterladen',exact:true})).toBeVisible();
  expect(requests).toEqual(['Fixture only, not a real document.','Reviewed replacement']);
  expect(await page.evaluate(()=>JSON.parse(localStorage.getItem('bauAnalyseHistory')||'[]').length)).toBe(2);
 });

 test('finishing analysis leaves the selected tool open until the user opens the result', async ({page}) => {
  let started!: () => void, release!: () => void;
  const entered=new Promise<void>(resolve=>{started=resolve;});
  const completion=new Promise<void>(resolve=>{release=resolve;});
  await page.route('**/api/analyze', async route => {
   started();
   await completion;
   await route.fulfill({json:report});
  });
  await open(page);
  const button=(name:string)=>page.getByRole('button',{name,exact:true});
  await button('Risiken jetzt finden').click();
  await entered;
  await button(viewport.width<768?'Klausel AI':'AI Klausel-Optimierer').click();
  await expect(button('Klausel mit AI umformulieren')).toBeVisible();
  await expect(page.getByRole('status').filter({hasText:'Die Analyse läuft weiter'})).toBeVisible();
  await expect(button('Warten auf Analyse beenden')).toBeVisible();
  release();
  await expect(page.getByRole('status').filter({hasText:'Analyse abgeschlossen'})).toBeVisible();
  await expect(button('Klausel mit AI umformulieren')).toBeVisible();
  await expect(page.getByRole('heading',{name:'fixture.txt',exact:true})).toHaveCount(0);
  await button('Analysebericht öffnen').focus();
  await page.keyboard.press('Enter');
  await expect(page.getByRole('heading',{name:'fixture.txt',exact:true})).toBeVisible();
  const downloading=page.waitForEvent('download');
  await button('TXT herunterladen').click();
  expect((await downloading).suggestedFilename()).toMatch(/\.txt$/);
 });

});
