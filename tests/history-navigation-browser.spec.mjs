import {test,expect} from '@playwright/test';import {report} from './fixtures/report.mjs';
for(const viewport of [{width:1280,height:900},{width:390,height:844}])test.describe(`${viewport.width}px`,()=>{test.use({viewport});test.beforeEach(async({page})=>{await page.addInitScript(({report})=>{localStorage.setItem('userSession',JSON.stringify({sessionKind:'local-demo',email:'fixture@example.test',companyName:'Fixture',companyType:'Baumeister',subscriptionPlan:'Free'}));localStorage.setItem('bauAnalyseHistory',JSON.stringify([report,{...report,id:'two',documentName:'Second.pdf'}]));},{report});await page.route('**/api/**',r=>r.abort());});
test('keyboard opens saved report with Enter/Space and Back returns focus to history origin',async({page})=>{await page.goto(process.env.BAUGUARD_UI_URL||'http://127.0.0.1:4173');await page.getByRole('button',{name:viewport.width<1000?'Verlauf':'Mein Verlauf',exact:true}).click();for(const key of ['Enter','Space']){const open=page.getByRole('button',{name:'Bericht öffnen: Prüfung.pdf',exact:true});await open.focus();await open.press(key);await expect(page.getByRole('heading',{name:'Prüfung.pdf',exact:true})).toBeVisible();await page.getByRole('button',{name:'Zurück',exact:true}).click();await expect(page.getByRole('heading',{name:'Dein Verlauf',exact:true})).toBeVisible();await expect(page.getByRole('button',{name:'Bericht öffnen: Prüfung.pdf',exact:true})).toBeFocused();}});
test('delete is a separate keyboard action; other report remains and deleted report does not open',async({page})=>{await page.goto(process.env.BAUGUARD_UI_URL||'http://127.0.0.1:4173');await page.getByRole('button',{name:viewport.width<1000?'Verlauf':'Mein Verlauf',exact:true}).click();const remove=page.getByRole('button',{name:'Bericht löschen: Prüfung.pdf',exact:true});await remove.focus();page.once('dialog',dialog=>dialog.accept());await remove.press('Enter');await expect(page.getByRole('button',{name:'Bericht öffnen: Prüfung.pdf',exact:true})).toHaveCount(0);await expect(page.getByRole('button',{name:'Bericht öffnen: Second.pdf',exact:true})).toBeVisible();await expect(page.getByRole('heading',{name:'Dein Verlauf',exact:true})).toBeVisible();const rows=await page.evaluate(()=>JSON.parse(localStorage.getItem('bauAnalyseHistory')));expect(rows.map(x=>x.id)).toEqual(['two']);});});

for (const viewport of [{width:1280,height:900},{width:390,height:844}]) {
 test.describe(`Focus after history deletion at ${viewport.width}px`, () => {
  test.use({viewport});
  test('cancellation retains the delete button and confirmed removal focuses the next row or empty heading',async ({page})=>{
   await page.addInitScript(({report})=>{
    localStorage.setItem('userSession',JSON.stringify({
     sessionKind:'local-demo',email:'fixture@example.test',companyName:'Fixture',
     companyType:'Baumeister',subscriptionPlan:'Free',
    }));
    localStorage.setItem('bauAnalyseHistory',JSON.stringify([report,{...report,id:'two',documentName:'Second.pdf'}]));
   },{report});
   await page.route('**/api/**',route=>route.abort());
   await page.goto(process.env.BAUGUARD_UI_URL||'http://127.0.0.1:4173');
   const button=name=>page.getByRole('button',{name,exact:true});
   await button(viewport.width<1000?'Verlauf':'Mein Verlauf').click();
   const first=button('Bericht löschen: Prüfung.pdf');
   await first.focus();
   page.once('dialog',dialog=>dialog.dismiss());
   await first.press('Enter');
   await expect(first).toBeFocused();
   await expect(button('Bericht öffnen: Prüfung.pdf')).toBeVisible();

   page.once('dialog',dialog=>dialog.accept());
   await first.press('Enter');
   await expect(first).toHaveCount(0);
   await expect(button('Bericht öffnen: Second.pdf')).toBeFocused();
   const last=button('Bericht löschen: Second.pdf');
   await last.focus();
   page.once('dialog',dialog=>dialog.accept());
   await last.press('Space');
   await expect(page.getByRole('heading',{name:'Dein Verlauf',exact:true})).toBeFocused();
   await expect(page.getByRole('heading',{name:'Hier ist es noch leer',exact:true})).toBeVisible();
   const saved=await page.evaluate(()=>JSON.parse(localStorage.getItem('bauAnalyseHistory')));
   expect(saved).toEqual([]);
  });
 });
}
