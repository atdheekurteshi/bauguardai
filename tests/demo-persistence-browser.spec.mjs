import {test,expect} from '@playwright/test';
import {report} from './fixtures/report.mjs';
// Actual App, local fixture only. Prepared/syntax checked, not executed browser acceptance.
const key='bauguard.local-demo-session.v1';
for(const viewport of [{width:1280,height:900},{width:390,height:844}])test.describe(`${viewport.width}px demo persistence`,()=>{
 test.use({viewport});
 test('failed durable close hides report/profile, warns, explicit retry prevents legacy resurrection',async({page})=>{
  await page.addInitScript(()=>{const set=Storage.prototype.setItem;window.dropDemoSession=false;Storage.prototype.setItem=function(k,v){if(k==='bauguard.local-demo-session.v1'&&window.dropDemoSession)return;return set.call(this,k,v);};});
  await page.goto(process.env.BAUGUARD_UI_URL||'http://127.0.0.1:4175');await page.evaluate(report=>{localStorage.removeItem('bauguard.local-demo-session.v1');localStorage.setItem('userSession',JSON.stringify({sessionKind:'local-demo',email:'fixture@example.test',companyName:'Fixture',companyType:'Baumeister',subscriptionPlan:'Free'}));localStorage.setItem('bauAnalyseHistory',JSON.stringify([report]));},report);await page.reload();
  await page.getByRole('button',{name:viewport.width<1000?'Verlauf':'Mein Verlauf',exact:true}).click();await expect(page.getByRole('heading',{name:'Dein Verlauf',exact:true})).toBeVisible();await page.evaluate(()=>window.dropDemoSession=true);await page.getByRole('button',{name:'Abmelden',exact:true}).filter({visible:true}).click();await expect(page.getByRole('heading',{name:'Dein Verlauf',exact:true})).toHaveCount(0);await expect(page.getByRole('alert')).toContainText('dauerhaftes Schließen aber nicht bestätigt');expect(await page.evaluate(key=>localStorage.getItem(key),key)).toBeNull();
  await page.evaluate(()=>window.dropDemoSession=false);await page.getByRole('button',{name:'Lokales Profil erneut schließen',exact:true}).click();expect(await page.evaluate(key=>localStorage.getItem(key),key)).toBe('null');await page.reload();await expect(page.getByRole('button',{name:'Abmelden',exact:true})).toHaveCount(0);expect(await page.evaluate(()=>JSON.parse(localStorage.getItem('userSession')).sessionKind)).toBe('local-demo');expect(await page.evaluate(()=>JSON.parse(localStorage.getItem('bauAnalyseHistory')).length)).toBe(1);
 });
});
