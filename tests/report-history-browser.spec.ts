import {test,expect} from '@playwright/test';
import {report} from './fixtures/report.mjs';
// Prepared only: run against the built UI on a host permitting Chromium.
for(const viewport of [{width:1280,height:900},{width:390,height:844}]) {
 test.describe(`${viewport.width}px`,()=>{
 test.use({viewport});
 test.beforeEach(async({page})=>{
  await page.addInitScript(()=>localStorage.setItem('userSession',JSON.stringify({sessionKind:'local-demo',email:'fixture@example.test',companyName:'Fixture',companyType:'Baumeister',subscriptionPlan:'Free'})));
  await page.route('**/api/**',route=>route.abort());
 });
 test('PDF bytes → fixture response → complete TXT → fresh history reload',async({page})=>{
  const bytes=Buffer.from('%PDF-1.7\nfixture-only');let calls=0;
  await page.route('**/api/analyze',async route=>{
   calls++;const body=route.request().postDataJSON();expect(body.fileData).toEqual({base64:bytes.toString('base64'),mimeType:'application/pdf'});expect(body.documentText).toBe('');
   await route.fulfill({json:report});
  });
  await page.goto(process.env.BAUGUARD_UI_URL || 'http://127.0.0.1:4173');
  await page.locator('input[type=file]').setInputFiles({name:'fixture.pdf',mimeType:'application/pdf',buffer:bytes});
  await page.getByRole('button',{name:'Risiken jetzt finden',exact:true}).click();
  await expect(page.getByRole('heading',{name:'fixture.pdf',exact:true})).toBeVisible();expect(calls).toBe(1);
  const downloading=page.waitForEvent('download');await page.getByRole('button',{name:'TXT herunterladen',exact:true}).click();
  const stream=await (await downloading).createReadStream();let text='';for await (const chunk of stream!)text+=chunk.toString('utf8');expect(text).toContain('Fixture cost.');expect(text).toContain('Fixture letter');
  await page.reload();await page.getByRole('button',{name:viewport.width<1000?'Verlauf':'Mein Verlauf',exact:true}).click();
  await page.getByRole('button',{name:'Bericht öffnen: fixture.pdf',exact:true}).click();await expect(page.getByRole('heading',{name:'fixture.pdf',exact:true})).toBeVisible();expect(calls).toBe(1);
 });
 test('unreadable history preserves bytes and exposes reload without seeding demo',async({page})=>{
  await page.addInitScript(()=>localStorage.setItem('bauAnalyseHistory','{broken'));
  await page.goto(process.env.BAUGUARD_UI_URL || 'http://127.0.0.1:4173');await expect(page.getByRole('alert')).toContainText('nicht geladen');
  await page.getByRole('button',{name:'Verlauf neu laden',exact:true}).click();expect(await page.evaluate(()=>localStorage.getItem('bauAnalyseHistory'))).toBe('{broken');
 });
 });
}
