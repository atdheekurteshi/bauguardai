// Prepared actual UI journeys; syntax checked only in delivery environment.
import {test,expect} from '@playwright/test';import {report} from './fixtures/report.mjs';
// Normal mounted profile-close companion; retained/reentrant callbacks are local App probes only.
for(const viewport of [{width:1280,height:900},{width:390,height:844}])test.describe(`profile close ${viewport.width}px`,()=>{test.use({viewport});test('current deliberate profile close survives reload and preserves shared history',async({page})=>{
 await page.goto(process.env.BAUGUARD_UI_URL||'http://127.0.0.1:4173');await page.evaluate(report=>{localStorage.setItem('bauguard.local-demo-session.v1',JSON.stringify({version:1,sessionKind:'local-demo',profile:{email:'fixture@example.test',companyName:'Fixture',companyType:'Baumeister',subscriptionPlan:'Free'}}));localStorage.setItem('bauAnalyseHistory',JSON.stringify([report]));},report);await page.reload();const before=await page.evaluate(()=>localStorage.getItem('bauAnalyseHistory'));const close=page.getByRole('button',{name:'Abmelden',exact:true}).filter({visible:true}).first();await close.focus();await page.keyboard.press('Enter');await expect(page.getByRole('button',{name:'Kostenlos testen',exact:true})).toBeVisible();expect(await page.evaluate(()=>JSON.parse(localStorage.getItem('bauguard.local-demo-session.v1')))).toBe(null);expect(await page.evaluate(()=>localStorage.getItem('bauAnalyseHistory'))).toBe(before);await page.reload();await expect(page.getByRole('button',{name:'Kostenlos testen',exact:true})).toBeVisible();expect(await page.evaluate(()=>localStorage.getItem('bauAnalyseHistory'))).toBe(before);
});});
for(const viewport of [{width:1280,height:900},{width:390,height:844}])test.describe(`${viewport.width}px report recovery`,()=>{test.use({viewport});
 test('failed history save → retained report/TXT → reload/save-only → page reopen → deliberate clear',async({page})=>{
  await page.addInitScript(()=>{const set=Storage.prototype.setItem;window.dropReports=false;Storage.prototype.setItem=function(k,v){if(k==='bauAnalyseHistory'&&window.dropReports)return;return set.call(this,k,v);};});
  await page.goto(process.env.BAUGUARD_UI_URL||'http://127.0.0.1:4173');await page.evaluate(report=>{localStorage.setItem('bauguard.local-demo-session.v1',JSON.stringify({version:1,sessionKind:'local-demo',profile:{email:'fixture@example.test',companyName:'Fixture',companyType:'Baumeister',subscriptionPlan:'Free'}}));localStorage.setItem('bauAnalyseHistory',JSON.stringify([report]));},report);await page.reload();
  let calls=0;await page.route('**/api/analyze',async route=>{calls++;await route.fulfill({json:report});});
  await page.getByRole('button',{name:/Text.*einfügen/i}).click();await page.getByRole('textbox',{name:'Dokumenttext',exact:true}).fill('Fixture document text only.');await page.evaluate(()=>window.dropReports=true);await page.getByRole('button',{name:'Risiken jetzt finden',exact:true}).click();
  const recovery=page.getByRole('region',{name:'Ungespeicherter Bericht',exact:true});await expect(recovery).toBeVisible();await expect(recovery.getByRole('button',{name:'Offenen Bericht speichern',exact:true})).toBeDisabled();const download=page.waitForEvent('download');await page.getByRole('button',{name:'TXT herunterladen',exact:true}).click();expect((await download).suggestedFilename()).toMatch(/\.txt$/);
  await page.evaluate(()=>window.dropReports=false);await recovery.getByRole('button',{name:'Verlauf prüfen',exact:true}).click();await recovery.getByRole('button',{name:'Offenen Bericht speichern',exact:true}).click();await expect(recovery).toHaveCount(0);expect(calls).toBe(1);await page.reload();
  await page.getByRole('button',{name:viewport.width<1000?'Verlauf':'Mein Verlauf',exact:true}).click();expect(await page.evaluate(()=>JSON.parse(localStorage.getItem('bauAnalyseHistory')).length)).toBe(2);page.once('dialog',dialog=>dialog.dismiss());await page.getByRole('button',{name:'Alle Einträge löschen',exact:true}).click();expect(await page.evaluate(()=>JSON.parse(localStorage.getItem('bauAnalyseHistory')).length)).toBe(2);
  page.once('dialog',dialog=>dialog.accept());await page.getByRole('button',{name:'Alle Einträge löschen',exact:true}).click();await page.reload();expect(await page.evaluate(()=>JSON.parse(localStorage.getItem('bauAnalyseHistory')))).toEqual([]);expect(calls).toBe(1);
 });
});

for(const viewport of [{width:1280,height:900},{width:390,height:844}])test.describe(`recovery ownership ${viewport.width}px`,()=>{test.use({viewport});test('cancel discard retains report, explicit discard then new report save-only recovery',async({page})=>{
 await page.addInitScript(()=>{const set=Storage.prototype.setItem;window.dropReports=false;Storage.prototype.setItem=function(k,v){if(k==='bauAnalyseHistory'&&window.dropReports)return;return set.call(this,k,v);};});await page.goto(process.env.BAUGUARD_UI_URL||'http://127.0.0.1:4173');await page.evaluate(report=>{localStorage.setItem('bauguard.local-demo-session.v1',JSON.stringify({version:1,sessionKind:'local-demo',profile:{email:'fixture@example.test',companyName:'Fixture',companyType:'Baumeister',subscriptionPlan:'Free'}}));localStorage.setItem('bauAnalyseHistory',JSON.stringify([report]));},report);await page.reload();let calls=0;await page.route('**/api/analyze',route=>{calls++;return route.fulfill({json:report});});
 const analyze=async()=>{const text=page.getByRole('textbox',{name:'Dokumenttext',exact:true}),paste=page.getByRole('button',{name:/Text.*einfügen/i});await expect(text.or(paste)).toBeVisible();/* The draft survives a discarded report, so the text area may already be open. */if(await paste.isVisible())await paste.click();await text.fill('Synthetic recovery document.');await page.getByRole('button',{name:'Risiken jetzt finden',exact:true}).click();};
 const recovery=page.getByRole('region',{name:'Ungespeicherter Bericht',exact:true});await page.evaluate(()=>window.dropReports=true);await analyze();await expect(recovery).toBeVisible();page.once('dialog',d=>d.dismiss());await recovery.getByRole('button',{name:'Ungespeicherte Ansicht verwerfen',exact:true}).click();await expect(recovery).toBeVisible();page.once('dialog',d=>d.accept());await recovery.getByRole('button',{name:'Ungespeicherte Ansicht verwerfen',exact:true}).click();await expect(recovery).toHaveCount(0);await page.getByRole('button',{name:'Verlauf neu laden',exact:true}).click();await analyze();await expect(recovery).toBeVisible();await page.evaluate(()=>window.dropReports=false);await recovery.getByRole('button',{name:'Verlauf prüfen',exact:true}).click();await recovery.getByRole('button',{name:'Offenen Bericht speichern',exact:true}).click();await expect(recovery).toHaveCount(0);await expect(page.getByRole('button',{name:'TXT herunterladen',exact:true})).toBeVisible();await expect(page.getByRole('button',{name:'Zurück',exact:true})).toBeVisible();expect(calls).toBe(2);await page.reload();expect(await page.evaluate(()=>JSON.parse(localStorage.getItem('bauAnalyseHistory')).length)).toBe(2);
 });});


// Prepared navigation and fresh destructive controls only; retained callback races are local handler checks.
for(const viewport of [{width:1280,height:900},{width:390,height:844}])test.describe(`history deletion ownership ${viewport.width}px`,()=>{test.use({viewport});test('report round-trip, cancel delete, fresh delete and cold empty reopen',async({page})=>{
 await page.goto(process.env.BAUGUARD_UI_URL||'http://127.0.0.1:4173');await page.evaluate(report=>{localStorage.setItem('bauguard.local-demo-session.v1',JSON.stringify({version:1,sessionKind:'local-demo',profile:{email:'fixture@example.test',companyName:'Fixture',companyType:'Baumeister',subscriptionPlan:'Free'}}));localStorage.setItem('bauAnalyseHistory',JSON.stringify([report]));},report);await page.reload();await page.getByRole('button',{name:viewport.width<1000?'Verlauf':'Mein Verlauf',exact:true}).click();
 await page.getByRole('button',{name:`Bericht öffnen: ${report.documentName.slice(0,160)}`,exact:true}).click();await page.getByRole('button',{name:'Zurück',exact:true}).click();
 page.once('dialog',d=>d.dismiss());await page.getByRole('button',{name:`Bericht löschen: ${report.documentName.slice(0,160)}`,exact:true}).click();expect(await page.evaluate(()=>JSON.parse(localStorage.getItem('bauAnalyseHistory')).length)).toBe(1);
 page.once('dialog',d=>d.accept());await page.getByRole('button',{name:`Bericht löschen: ${report.documentName.slice(0,160)}`,exact:true}).click();await page.reload();expect(await page.evaluate(()=>JSON.parse(localStorage.getItem('bauAnalyseHistory')))).toEqual([]);
});});
for(const viewport of [{width:1280,height:900},{width:390,height:844}])test.describe(`current report navigation ${viewport.width}px`,()=>{test.use({viewport});test('open first → Back → explicitly open second → reload keeps both saved reports',async({page})=>{
 await page.route('**/api/**',r=>r.abort());await page.goto(process.env.BAUGUARD_UI_URL||'http://127.0.0.1:4173');await page.evaluate(report=>{localStorage.setItem('bauguard.local-demo-session.v1',JSON.stringify({version:1,sessionKind:'local-demo',profile:{email:'fixture@example.test',companyName:'Fixture',companyType:'Baumeister',subscriptionPlan:'Free'}}));localStorage.setItem('bauAnalyseHistory',JSON.stringify([report,{...report,id:'second',documentName:'Second saved report'}]));},report);await page.reload();await page.getByRole('button',{name:viewport.width<1000?'Verlauf':'Mein Verlauf',exact:true}).click();await page.getByRole('button',{name:'Bericht öffnen: Prüfung.pdf',exact:true}).click();await expect(page.getByRole('heading',{name:'Prüfung.pdf',exact:true})).toBeVisible();await page.getByRole('button',{name:'Zurück',exact:true}).click();await page.getByRole('button',{name:'Bericht öffnen: Second saved report',exact:true}).click();await expect(page.getByRole('heading',{name:'Second saved report',exact:true})).toBeVisible();await page.reload();expect(await page.evaluate(()=>JSON.parse(localStorage.getItem('bauAnalyseHistory')).map(r=>r.id))).toEqual([report.id,'second']);
});});

for(const viewport of [{width:1280,height:900},{width:390,height:844}])test.describe(`local entry navigation ${viewport.width}px`,()=>{test.use({viewport});
 test('close demo → entry Back → pricing Back → current profile entry/reload preserves shared saved reports',async({page})=>{
  const calls=[];await page.route('**/api/**',r=>{calls.push(r.request().url());return r.abort();});await page.goto(process.env.BAUGUARD_UI_URL||'http://127.0.0.1:4173');await page.evaluate(report=>{localStorage.setItem('bauguard.local-demo-session.v1',JSON.stringify({version:1,sessionKind:'local-demo',profile:{email:'fixture@example.test',companyName:'Fixture',companyType:'Baumeister',subscriptionPlan:'Free'}}));localStorage.setItem('bauAnalyseHistory',JSON.stringify([report]));},report);await page.reload();const history=await page.evaluate(()=>localStorage.getItem('bauAnalyseHistory'));await page.getByRole('button',{name:'Abmelden',exact:true}).filter({visible:true}).first().click();await page.getByRole('button',{name:'Kostenlos testen',exact:true}).click();await page.getByRole('textbox',{name:'Lokaler Anzeigename',exact:true}).fill('Unsaved draft');await page.getByRole('button',{name:'Zurück zur Startseite',exact:true}).click();expect(await page.evaluate(()=>JSON.parse(localStorage.getItem('bauguard.local-demo-session.v1')))).toBe(null);await page.getByRole('button',{name:'Preise ansehen',exact:true}).click();await page.getByRole('button',{name:'Zurück',exact:true}).click();await page.getByRole('button',{name:'Kostenlos testen',exact:true}).click();await page.getByRole('textbox',{name:'Lokaler Anzeigename',exact:true}).fill('Current reviewed profile');await page.getByRole('button',{name:'Lokalen Demo-Arbeitsbereich öffnen',exact:true}).focus();await page.keyboard.press('Enter');await expect(page.getByRole('button',{name:'Abmelden',exact:true}).filter({visible:true}).first()).toBeVisible();await page.reload();expect((await page.evaluate(()=>JSON.parse(localStorage.getItem('bauguard.local-demo-session.v1')))).profile.companyName).toBe('Current reviewed profile');expect(await page.evaluate(()=>localStorage.getItem('bauAnalyseHistory'))).toBe(history);expect(calls).toEqual([]);
 });
});


for (const viewport of [{width:1280,height:900},{width:390,height:844}]) {
 test.describe(`Document after report Back at ${viewport.width}px`,()=>{
  test.use({viewport});
  test('report Back restores the in-memory document and a cold reopen clears it',async({page})=>{
   await page.route('**/api/**',route=>route.abort());
   await page.goto(process.env.BAUGUARD_UI_URL||'http://127.0.0.1:4175');
   await page.evaluate(report=>{
    localStorage.setItem('bauguard.local-demo-session.v1',JSON.stringify({
     version:1,sessionKind:'local-demo',
     profile:{email:'fixture@example.test',companyName:'Fixture',companyType:'Baumeister',subscriptionPlan:'Free'},
    }));
    localStorage.setItem('bauAnalyseHistory',JSON.stringify([report]));
   },report);
   await page.reload();
   const button=name=>page.getByRole('button',{name,exact:true});
   const paste=button('Oder Text kopieren & einfügen anstatt hochzuladen');
   const text=page.getByRole('textbox',{name:'Dokumenttext',exact:true});
   const check=button(viewport.width<768?'Prüfen':'Dokument prüfen');
   await paste.click();
   await text.fill('Synthetic unsigned document');
   await button(viewport.width<768?'Verlauf':'Mein Verlauf').click();
   await button(`Bericht öffnen: ${report.documentName}`).press('Enter');
   await expect(button('TXT herunterladen')).toBeVisible();
   await button('Zurück').click();
   await check.click();
   await expect(text).toHaveValue('Synthetic unsigned document');
   expect(await page.evaluate(()=>JSON.parse(localStorage.getItem('bauAnalyseHistory')))).toEqual([report]);
   await page.reload();
   await paste.click();
   await expect(text).toHaveValue('');
  });
 });
}

for (const viewport of [{width:1280,height:900}, {width:390,height:844}]) {
 test.describe(`Unavailable history at ${viewport.width}px`, () => {
  test.use({viewport});
  test('failed history read shows a retry, then restores report actions without changing storage', async ({page}) => {
   await page.route('**/api/**', route => route.abort());
   await page.addInitScript(report => {
    const historyKey = 'bauAnalyseHistory';
    const read = Storage.prototype.getItem;
    localStorage.setItem('bauguard.local-demo-session.v1', JSON.stringify({
     version:1, sessionKind:'local-demo',
     profile:{email:'fixture@example.test',companyName:'Fixture',companyType:'Baumeister',subscriptionPlan:'Free'},
    }));
    localStorage.setItem(historyKey, JSON.stringify([report]));
    window.denyReportHistory = true;
    Storage.prototype.getItem = function(key) {
     if (window.denyReportHistory && key === historyKey) throw new Error('Fixture read denied');
     return read.call(this, key);
    };
   }, report);
   await page.goto(process.env.BAUGUARD_UI_URL || 'http://127.0.0.1:4175');
   const button = name => page.getByRole('button', {name,exact:true});
   await button(viewport.width<768?'Verlauf':'Mein Verlauf').click();
   await expect(page.getByText(/Verlauf gerade nicht verfügbar/)).toBeVisible();
   await expect(page.getByText('Hier ist es noch leer')).toHaveCount(0);
   const open = button('Bericht öffnen: '+report.documentName);
   await expect(open).toHaveCount(0);
   await expect(button('Alle Einträge löschen')).toHaveCount(0);
   await page.evaluate(() => { window.denyReportHistory = false; });
   await button('Verlauf prüfen').press('Enter');
   await expect(open).toBeVisible();
   await expect(page.getByText(/Verlauf gerade nicht verfügbar/)).toHaveCount(0);

   await page.evaluate(() => { window.denyReportHistory = true; });
   await button('Verlauf prüfen').press('Enter');
   await expect(open).toHaveCount(0);
   await page.evaluate(() => { window.denyReportHistory = false; });
   await button('Verlauf prüfen').press('Enter');
   await open.press('Enter');
   await expect(button('TXT herunterladen')).toBeVisible();
   expect(await page.evaluate(() => JSON.parse(localStorage.getItem('bauAnalyseHistory')))).toEqual([report]);
  });
 });
}
