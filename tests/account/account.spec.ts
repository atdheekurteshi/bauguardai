import {expect, test, type Page} from '@playwright/test';

const auth = 'http://127.0.0.1:9099', project = 'demo-bauguard', password = 'ein-langes-passwort';
const visible = (page: Page, name: string) => page.getByRole('button', {name, exact: true}).filter({visible: true}).first();

async function register(page: Page, email: string) {
  await page.goto('/');
  await visible(page, 'Kostenlos testen').click();
  await page.getByRole('button', {name: 'Neues Konto erstellen'}).click();
  await page.getByLabel('Firmenname').fill('Prüf Bau GmbH');
  await page.getByLabel('E-Mail-Adresse').fill(email);
  await page.getByLabel(/^Passwort/).fill(password);
  await page.getByRole('checkbox').check();
  await page.getByRole('button', {name: 'Konto erstellen', exact: true}).click();
  await expect(page.getByRole('heading', {name: 'E-Mail-Adresse bestätigen'})).toBeVisible();
}
async function confirmEmail(email: string) {
  const {oobCodes} = await (await fetch(`${auth}/emulator/v1/projects/${project}/oobCodes`)).json();
  const code = oobCodes.findLast((entry: {email: string; requestType: string}) => entry.email === email && entry.requestType === 'VERIFY_EMAIL');
  expect((await fetch(code.oobLink)).ok).toBe(true);
}
async function analyze(page: Page) {
  await page.getByRole('button', {name: /Text.*einfügen/i}).click();
  await page.getByRole('textbox', {name: 'Dokumenttext'}).fill('Synthetischer Testvertrag.');
  await page.getByRole('button', {name: 'Risiken jetzt finden'}).click();
}

test('register, confirm, analyse, reach the daily limit, switch account and delete the account', async ({page, request}) => {
  const problems: string[] = [];
  page.on('console', message => { if (message.type() === 'error' && /Content Security Policy/i.test(message.text())) problems.push(message.text()); });
  const first = `eins-${Date.now()}@example.test`, second = `zwei-${Date.now()}@example.test`;

  await register(page, first);
  await expect(page.getByRole('note')).toHaveCount(0);
  await page.getByRole('button', {name: 'Ich habe bestätigt'}).click();
  await expect(page.getByRole('status')).toContainText('noch nicht bestätigt');

  // The server refuses an unconfirmed account even when the interface is bypassed.
  const signIn = await request.post(`${auth}/identitytoolkit.googleapis.com/v1/accounts:signInWithPassword?key=demo-key`, {data: {email: first, password, returnSecureToken: true}});
  const refused = await request.post('/api/analyze', {headers: {Authorization: `Bearer ${(await signIn.json()).idToken}`}, data: {documentText: 'Test'}});
  expect(refused.status()).toBe(401);

  await confirmEmail(first);
  await page.getByRole('button', {name: 'Ich habe bestätigt'}).click();
  await expect(page.getByRole('heading', {name: 'Lass uns ein Dokument prüfen.'})).toBeVisible();

  await analyze(page);
  await expect(page.getByRole('heading', {name: 'Gefundene Risiken'})).toBeVisible();
  await page.reload();
  await visible(page, 'Mein Verlauf').click();
  await expect(page.getByRole('button', {name: /^Bericht öffnen:/})).toHaveCount(1);

  await visible(page, 'Dokument prüfen').click();
  await analyze(page);
  await expect(page.getByRole('heading', {name: 'Gefundene Risiken'})).toBeVisible();
  await page.reload();
  await analyze(page);
  await expect(page.getByRole('alert')).toContainText('tägliche KI-Limit');
  await expect(page.getByRole('textbox', {name: 'Dokumenttext'})).toHaveValue('Synthetischer Testvertrag.');

  // A second person on the same browser starts with an empty history and their own limit.
  await visible(page, 'Abmelden').click();
  await register(page, second);
  await confirmEmail(second);
  await page.getByRole('button', {name: 'Ich habe bestätigt'}).click();
  await visible(page, 'Mein Verlauf').click();
  await expect(page.getByRole('heading', {name: 'Hier ist es noch leer'})).toBeVisible();
  await visible(page, 'Dokument prüfen').click();
  await analyze(page);
  await expect(page.getByRole('heading', {name: 'Gefundene Risiken'})).toBeVisible();

  await page.getByRole('button', {name: 'Konto löschen'}).click();
  await page.getByLabel('Passwort zur Bestätigung').fill('falsch-falsch');
  await page.getByRole('button', {name: 'Konto endgültig löschen'}).click();
  await expect(page.getByRole('alert')).toContainText('falsch');
  await page.getByLabel('Passwort zur Bestätigung').fill(password);
  await page.getByRole('button', {name: 'Konto endgültig löschen'}).click();
  await expect(visible(page, 'Kostenlos testen')).toBeVisible();
  expect(await page.evaluate(() => Object.keys(localStorage).filter(key => key.startsWith('bauAnalyseHistory.account.')).length)).toBe(1);

  await visible(page, 'Kostenlos testen').click();
  await page.getByLabel('E-Mail-Adresse').fill(second);
  await page.getByLabel('Passwort').fill(password);
  await page.getByRole('button', {name: 'Anmelden', exact: true}).click();
  await expect(page.getByRole('alert')).toContainText('falsch');
  await page.getByLabel('E-Mail-Adresse').fill(first);
  await page.getByLabel('Passwort').fill(password);
  await page.getByRole('button', {name: 'Anmelden', exact: true}).click();
  await visible(page, 'Mein Verlauf').click();
  await expect(page.getByRole('button', {name: /^Bericht öffnen:/})).toHaveCount(2);
  expect(problems).toEqual([]);
});

test('browsers cannot read or change usage counters directly', async ({request}) => {
  const url = `http://127.0.0.1:8085/v1/projects/${project}/databases/(default)/documents/bauguard_ai_usage`;
  expect((await request.get(url)).status()).toBe(403);
  expect((await request.post(url, {data: {fields: {}}})).status()).toBe(403);
});
