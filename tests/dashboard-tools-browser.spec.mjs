import {test,expect} from '@playwright/test';
for(const viewport of [{width:1280,height:900},{width:390,height:844}])test.describe(`${viewport.width}px`,()=>{test.use({viewport});test('clause cancel retains draft; changed input cannot adopt late result; explicit retry and denied copy',async({page})=>{
 await page.addInitScript(()=>{localStorage.setItem('bauguard.local-demo-session.v1',JSON.stringify({version:1,sessionKind:'local-demo',profile:{email:'fixture@example.test',companyName:'Fixture',companyType:'Baumeister',subscriptionPlan:'Free'}}));Object.defineProperty(navigator,'clipboard',{configurable:true,value:{writeText:async()=>{throw Error('denied');}}});});let release,hold=true;await page.route('**/api/ai/optimize-clause',async route=>{if(hold)await new Promise(r=>release=r);try{await route.fulfill({json:{originalText:'Fixture',optimizedClause:'Fixture optimized',austrianNormReference:'Unreviewed fixture',financialProtectionScore:'Hoch',keyImprovements:['fixture']}});}catch{}});await page.goto(process.env.BAUGUARD_UI_URL||'http://127.0.0.1:4175');await page.getByRole('button',{name:viewport.width < 768 ? 'Klausel AI' : 'AI Klausel-Optimierer',exact:true}).click();const input=page.getByPlaceholder(/^z.B. 'Der Auftragnehmer/);await input.fill('Original fixture');await page.getByRole('button',{name:'Klausel mit AI umformulieren',exact:true}).click();await expect.poll(()=>!!release).toBe(true);await page.getByRole('button',{name:'Klauselanfrage abbrechen',exact:true}).click();await expect(input).toHaveValue('Original fixture');await input.fill('Changed fixture');release();await expect(page.getByText('Fixture optimized',{exact:true})).toHaveCount(0);hold=false;await page.getByRole('button',{name:'Klausel mit AI umformulieren',exact:true}).click();await page.getByRole('button',{name:'Optimierte Klausel kopieren',exact:true}).click();await expect(page.getByRole('alert')).toContainText('nicht bestätigt');
});});

for (const viewport of [{width:1280,height:900}, {width:390,height:844}]) {
 test.describe(`Chat retry at ${viewport.width}px`, () => {
  test.use({viewport});
  test('close pending chat, reopen the retained draft and send an explicit retry', async ({page}) => {
   await page.addInitScript(() => {
    localStorage.setItem('bauguard.local-demo-session.v1', JSON.stringify({
     version:1, sessionKind:'local-demo',
     profile:{email:'fixture@example.test',companyName:'Fixture',companyType:'Baumeister',subscriptionPlan:'Free'}
    }));
   });
   const questions = [];
   let completeFirst;
   await page.route('**/api/voice-chat', async route => {
    questions.push(route.request().postDataJSON().history[0].text);
    if (questions.length === 1) {
     await new Promise(resolve=>{completeFirst=resolve;});
     await route.fulfill({json:{replyText:'Retired fixture answer'}}).catch(()=>{});
    } else {
     await route.fulfill({json:{replyText:'Current fixture answer'}});
    }
   });
   try {
    await page.goto(process.env.BAUGUARD_UI_URL || 'http://127.0.0.1:4175');
    await page.getByRole('button', {name:viewport.width < 768 ? 'Sprache' : 'Sprachassistent',exact:true}).click();
    await page.getByRole('button', {name:'Textassistent öffnen',exact:true}).click();
    const question = page.getByPlaceholder('Frage eintippen oder einsprechen...');
    await question.fill('First fixture question');
    await question.press('Enter');
    await expect.poll(()=>questions.length).toBe(1);
    await page.getByRole('button', {name:'Textassistent schließen',exact:true}).click();
    await page.getByRole('button', {name:'Textassistent öffnen',exact:true}).click();
    await expect(question).toHaveValue('First fixture question');
    await question.fill('Reviewed retry question');
    await question.press('Enter');
    await expect(page.getByText('Current fixture answer',{exact:true})).toBeVisible();
    completeFirst();
    await expect(page.getByText('Retired fixture answer',{exact:true})).toHaveCount(0);
    expect(questions).toEqual(['First fixture question','Reviewed retry question']);
   } finally {
    completeFirst?.();
   }
  });
 });
}
