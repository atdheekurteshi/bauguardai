import {test,expect} from '@playwright/test';import {report} from './fixtures/report.mjs';
for(const viewport of [{width:1280,height:900},{width:390,height:844}])test.describe(`${viewport.width}px`,()=>{test.use({viewport});test('pending copy → exit → reopen blocks second physical write → settle → explicit retry',async({page})=>{
 await page.addInitScript(({report})=>{localStorage.setItem('bauguard.local-demo-session.v1',JSON.stringify({version:1,sessionKind:'local-demo',profile:{email:'fixture@example.test',companyName:'Fixture',companyType:'Baumeister',subscriptionPlan:'Free'}}));localStorage.setItem('bauAnalyseHistory',JSON.stringify([report]));window.copyFixture={calls:0,release:null,pending:true};Object.defineProperty(navigator,'clipboard',{configurable:true,value:{writeText(){window.copyFixture.calls++;return window.copyFixture.pending?new Promise(r=>window.copyFixture.release=r):Promise.resolve();}}});},{report});await page.route('**/api/**',r=>r.abort());await page.goto(process.env.BAUGUARD_UI_URL||'http://127.0.0.1:4173');const open=()=>page.getByRole('button',{name:'Bericht öffnen: Prüfung.pdf',exact:true}).click();await page.getByRole('button',{name:viewport.width<1000?'Verlauf':'Mein Verlauf',exact:true}).click();await open();const copy=page.getByRole('button',{name:'Text in Zwischenablage kopieren',exact:true});await copy.click();await expect(copy).toBeDisabled();await page.getByRole('button',{name:/Zurück/}).click();await open();await copy.click();await expect(page.getByRole('alert')).toContainText('läuft noch');expect(await page.evaluate(()=>window.copyFixture.calls)).toBe(1);await page.evaluate(()=>{window.copyFixture.pending=false;window.copyFixture.release();});await expect(copy).not.toHaveText('Kopiert!');await copy.click();await expect(copy).toHaveText('Kopiert!');expect(await page.evaluate(()=>window.copyFixture.calls)).toBe(2);
});});


for (const viewport of [{width:1280,height:900},{width:390,height:844}]) {
 test.describe(`clipboard recovery at ${viewport.width}px`, () => {
  test.use({viewport});
  test('a stalled copy offers TXT export, then permits explicit copy after the old write settles', async ({page}) => {
   await page.addInitScript(savedReport => {
    localStorage.setItem('bauguard.local-demo-session.v1',JSON.stringify({
     version:1,sessionKind:'local-demo',
     profile:{email:'fixture@example.test',companyName:'Fixture',companyType:'Baumeister',subscriptionPlan:'Free'},
    }));
    localStorage.setItem('bauAnalyseHistory',JSON.stringify([savedReport]));
    window.copyFixture = {calls:0,release:null};
    Object.defineProperty(navigator,'clipboard',{configurable:true,value:{writeText() {
     if (++window.copyFixture.calls === 1) return new Promise(resolve => { window.copyFixture.release = resolve; });
     return Promise.resolve();
    }}});
   }, report);
   await page.route('**/api/**',route=>route.abort());
   await page.goto(process.env.BAUGUARD_UI_URL || 'http://127.0.0.1:4173');
   await page.getByRole('button',{name:viewport.width<1000?'Verlauf':'Mein Verlauf',exact:true}).click();await page.getByRole('button',{name:'Bericht öffnen: Prüfung.pdf',exact:true}).click();
   const copy = page.getByRole('button',{name:'Text in Zwischenablage kopieren',exact:true});
   await copy.press('Enter');
   await expect(copy).toBeDisabled();
   await expect(page.getByRole('alert')).toContainText('Bericht als TXT sichern',{timeout:12000});
   await expect(copy).toBeEnabled();
   const [download] = await Promise.all([
    page.waitForEvent('download'),
    page.getByRole('button',{name:'TXT herunterladen',exact:true}).click(),
   ]);
   expect(download.suggestedFilename()).toBe('Pr_fung_pdf_bericht.txt');
   await copy.click();
   expect(await page.evaluate(()=>window.copyFixture.calls)).toBe(1);
   await page.evaluate(()=>window.copyFixture.release());
   await expect(copy).not.toHaveText('Kopiert!');
   await copy.click();
   await expect(copy).toHaveText('Kopiert!');
   expect(await page.evaluate(()=>window.copyFixture.calls)).toBe(2);
  });
 });
}
