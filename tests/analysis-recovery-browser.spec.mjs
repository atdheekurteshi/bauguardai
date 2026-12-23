import {test,expect} from '@playwright/test';
import {report} from './fixtures/report.mjs';
// Prepared actual App journey; NOT executed browser/provider acceptance.
for(const viewport of [{width:1280,height:900},{width:390,height:844}])test.describe(`${viewport.width}px analysis recovery`,()=>{
 test.use({viewport});
 for(const mode of ['cancel','deadline'])test(`${mode} retains document and history; explicit retry alone saves`,async({page})=>{
  await page.clock.install();await page.goto(process.env.BAUGUARD_UI_URL||'http://127.0.0.1:4175');await page.evaluate(report=>{localStorage.setItem('bauguard.local-demo-session.v1',JSON.stringify({version:1,sessionKind:'local-demo',profile:{email:'demo@example.test',companyName:'Fixture',companyType:'Baumeister',subscriptionPlan:'Free'}}));localStorage.setItem('bauAnalyseHistory',JSON.stringify([report]));},report);await page.reload();
  await page.getByRole('button',{name:/Text.*einfügen/i}).click();const text=page.getByRole('textbox',{name:'Dokumenttext',exact:true});await text.fill('Retained fixture document');let calls=0;const documents=[];await page.route('**/api/analyze',async route=>{calls++;documents.push(route.request().postDataJSON().documentText);if(calls>1)await route.fulfill({json:report});});await page.getByRole('button',{name:'Risiken jetzt finden',exact:true}).click();await expect.poll(()=>calls).toBe(1);
  if(mode==='cancel')await page.getByRole('button',{name:'Warten auf Analyse beenden',exact:true}).click();else await page.clock.fastForward(90001);
  await expect(text).toHaveValue('Retained fixture document');await expect(text).toBeEnabled();expect(calls).toBe(1);expect(await page.evaluate(()=>JSON.parse(localStorage.getItem('bauAnalyseHistory')).length)).toBe(1);
  await text.fill('Reviewed retry text');
  await page.getByRole('button',{name:'Risiken jetzt finden',exact:true}).click();await expect.poll(()=>calls).toBe(2);expect(documents).toEqual(['Retained fixture document','Reviewed retry text']);await expect.poll(()=>page.evaluate(()=>JSON.parse(localStorage.getItem('bauAnalyseHistory')).length)).toBe(2);
 });
});
