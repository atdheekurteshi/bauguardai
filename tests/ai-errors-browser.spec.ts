import {test,expect} from '@playwright/test';
import {report} from './fixtures/report.mjs';
// Prepared only; no unchanged Chromium launch in the restricted runtime.
for(const viewport of [{width:1280,height:900},{width:390,height:844}]) {
 test.describe(`${viewport.width}px`,()=>{
  test.use({viewport});
  test('letter failure preserves report; explicit retry accepts only a valid result',async({page})=>{
   await page.route('https://**/*',route=>route.abort());
   await page.route('**/api/**',route=>route.abort());
   await page.addInitScript(({saved})=>{
    localStorage.setItem('userSession',JSON.stringify({sessionKind:'local-demo',email:'fixture@example.test',companyName:'Fixture',companyType:'Baumeister',subscriptionPlan:'Free'}));
    localStorage.setItem('bauAnalyseHistory',JSON.stringify([saved]));
   },{saved:report});
   let calls=0;
   await page.route('**/api/ai/generate-letter',async route=>{
    calls++;if(calls===1)return route.fulfill({status:503,json:{error:'Fixture unavailable'}});
    return route.fulfill({json:{letterTitle:'Fixture generated letter',subject:'Fixture generated subject',salutation:'Hello',bodyParagraphs:['Fixture generated body'],normParagraphs:[],closing:'Regards'}});
   });
   await page.goto(process.env.BAUGUARD_UI_URL || 'http://127.0.0.1:4173');
   await page.getByRole('button',{name:viewport.width<768?'Verlauf':'Mein Verlauf',exact:true}).click();
   await page.getByRole('button',{name:'Bericht öffnen: Prüfung.pdf',exact:true}).click();
   const generate=page.getByRole('button',{name:'Bedenkenanmeldung § 6.5',exact:true});await generate.click();
   await expect(page.getByRole('alert')).toContainText('kein Ergebnis');await expect(page.getByText('Fixture generated body',{exact:true})).toHaveCount(0);
   expect(await page.evaluate(()=>JSON.parse(localStorage.getItem('bauAnalyseHistory')!)[0].executiveSummary)).toBe(report.executiveSummary);
   await generate.click();await expect(page.getByText('Fixture generated body',{exact:true})).toBeVisible();expect(calls).toBe(2);
   await expect(page.getByRole('alert')).toHaveCount(0);
  });
 });
}
