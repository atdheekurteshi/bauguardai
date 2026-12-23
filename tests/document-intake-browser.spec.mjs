import {test,expect} from '@playwright/test';
for(const viewport of [{width:1280,height:900},{width:390,height:844}])test.describe(`${viewport.width}px`,()=>{test.use({viewport});test('unsupported Word → strict UTF8 error → supported TXT → clear → same-file retry',async({page})=>{
 await page.addInitScript(()=>localStorage.setItem('bauguard.local-demo-session.v1',JSON.stringify({version:1,sessionKind:'local-demo',profile:{email:'fixture@example.test',companyName:'Fixture',companyType:'Baumeister',subscriptionPlan:'Free'}})));let calls=0;await page.route('**/api/**',r=>{calls++;return r.abort();});await page.goto(process.env.BAUGUARD_UI_URL||'http://127.0.0.1:4173');const picker=page.locator('input[type=file]');await picker.setInputFiles({name:'fixture.docx',mimeType:'application/vnd.openxmlformats-officedocument.wordprocessingml.document',buffer:Buffer.from('PK fixture')});await expect(page.getByText('Bitte TXT (UTF-8), PDF, PNG, JPEG oder WebP wählen. Word-Dateien werden nicht unterstützt.',{exact:true})).toBeVisible();await picker.setInputFiles({name:'bad.txt',mimeType:'text/plain',buffer:Buffer.from([255,255])});await expect(page.getByText('TXT muss gültigen UTF-8-Text enthalten.',{exact:true})).toBeVisible();await picker.setInputFiles({name:'fixture.txt',mimeType:'text/plain',buffer:Buffer.from('Është fixture text')});await expect(page.getByText('fixture.txt',{exact:true})).toBeVisible();await page.getByRole('button',{name:'Entfernen',exact:true}).click();await expect(page.getByText('fixture.txt',{exact:true})).toHaveCount(0);await picker.setInputFiles({name:'fixture.txt',mimeType:'text/plain',buffer:Buffer.from('Same file retry')});await expect(page.getByText('fixture.txt',{exact:true})).toBeVisible();expect(calls).toBe(0);
});});

for (const viewport of [{ width: 1280, height: 900 }, { width: 390, height: 844 }]) {
 test.describe(`replacement recovery at ${viewport.width}px`, () => {
  test.use({ viewport });
  test('invalid generic replacement keeps the active file and a valid generic choice replaces it', async ({ page }) => {
   await page.addInitScript(() => localStorage.setItem('bauguard.local-demo-session.v1', JSON.stringify({
    version: 1,
    sessionKind: 'local-demo',
    profile: { email: 'fixture@example.test', companyName: 'Fixture', companyType: 'Baumeister', subscriptionPlan: 'Free' }
   })));
   let providerCalls = 0;
   await page.route('**/api/**', route => {
    providerCalls++;
    return route.abort();
   });
   await page.goto(process.env.BAUGUARD_UI_URL || 'http://127.0.0.1:4175');
   await page.locator('input[type=file]').setInputFiles({
    name: 'original.txt', mimeType: 'text/plain', buffer: Buffer.from('Original fixture')
   });
   await expect(page.getByRole('heading', { name: 'original.txt' })).toBeVisible();

   const replace = page.getByRole('button', { name: 'Andere Datei auswählen' });
   const rejectedChoice = page.waitForEvent('filechooser');
   await replace.press('Enter');
   await (await rejectedChoice).setFiles({ name: 'invalid.txt', mimeType: 'application/octet-stream', buffer: Buffer.from([255]) });
   await expect(page.getByRole('alert')).toContainText('TXT muss gültigen UTF-8-Text enthalten.');
   await expect(page.getByRole('heading', { name: 'original.txt' })).toBeVisible();
   await expect(page.getByRole('button', { name: 'Risiken jetzt finden' })).toBeEnabled();

   const acceptedChoice = page.waitForEvent('filechooser');
   await replace.click();
   await (await acceptedChoice).setFiles({
    name: 'replacement.txt', mimeType: 'application/octet-stream', buffer: Buffer.from('Replacement fixture')
   });
   await expect(page.getByRole('heading', { name: 'replacement.txt' })).toBeVisible();
   await expect(page.getByRole('heading', { name: 'original.txt' })).toHaveCount(0);
   await expect(page.getByRole('alert')).toHaveCount(0);
   expect(providerCalls).toBe(0);
  });
 });
}


for(const viewport of [{width:1280,height:900},{width:390,height:844}]){
 test.describe(`stalled file read at ${viewport.width}px`,()=>{
  test.use({viewport});
  test('read deadline preserves the active document and permits a fresh selection without starting analysis',async({page})=>{
   await page.clock.install();
   await page.addInitScript(()=>{
    localStorage.setItem('bauguard.local-demo-session.v1',JSON.stringify({
     version:1,sessionKind:'local-demo',profile:{email:'fixture@example.test',companyName:'Fixture',companyType:'Baumeister',subscriptionPlan:'Free'},
    }));
    const read=FileReader.prototype.readAsArrayBuffer;
    FileReader.prototype.readAsArrayBuffer=function(file){
     if(file.name==='stalled.txt'){
      window.finishStalledDocument=()=>read.call(this,file);
      return;
     }
     return read.call(this,file);
    };
   });
   let apiRequests=0;
   await page.route('**/api/**',route=>{apiRequests++;return route.abort();});
   await page.goto(process.env.BAUGUARD_UI_URL||'http://127.0.0.1:4175');
   const makeFile=(name,text)=>({name,mimeType:'text/plain',buffer:Buffer.from(text)});
   await page.locator('input[type=file]').setInputFiles(makeFile('original.txt','Original text'));
   const original=page.getByRole('heading',{name:'original.txt',exact:true});
   await expect(original).toBeVisible();
   const replace=page.getByRole('button',{name:'Andere Datei auswählen',exact:true});
   const stalled=page.waitForEvent('filechooser');
   await replace.press('Enter');
   await (await stalled).setFiles(makeFile('stalled.txt','Late stale text'));
   const status=page.getByText('Datei wird gelesen: stalled.txt',{exact:true});
   await expect(status).toBeVisible();
   await page.clock.fastForward(15_001);
   await expect(page.getByRole('alert')).toContainText('Das Lesen der Datei hat zu lange gedauert.');
   await expect(status).toHaveCount(0);
   await expect(original).toBeVisible();
   await expect(page.getByRole('button',{name:'Risiken jetzt finden'})).toBeEnabled();

   const retry=page.waitForEvent('filechooser');
   await replace.click();
   await (await retry).setFiles(makeFile('fresh.txt','Fresh text'));
   await page.evaluate(()=>window.finishStalledDocument());
   await expect(page.getByRole('heading',{name:'fresh.txt',exact:true})).toBeVisible();
   await expect(page.getByRole('heading',{name:'stalled.txt',exact:true})).toHaveCount(0);
   expect(apiRequests).toBe(0);
  });
 });
}
