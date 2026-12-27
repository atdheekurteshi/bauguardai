import {test, expect, type Page} from '@playwright/test';
import {report} from './fixtures/report.mjs';

const longName = 'Ausschreibung_Wohnhausanlage_Favoriten_Bauteil_B_2026_final.pdf';
const saved = {
  ...report, documentName: longName,
  contractualRisks: [
    {riskType: 'Unbegrenzte Vertragsstrafe bei Bauzeitüberschreitung', severity: 'High', description: 'Fixture', contractualImpact: 'Fixture'},
    {riskType: 'Zahlungsziel', severity: 'Low', description: 'Fixture', contractualImpact: 'Fixture'},
  ],
};

async function openWorkspace(page: Page) {
  await page.addInitScript(item => {
    localStorage.setItem('bauguard.local-demo-session.v1', JSON.stringify({version: 1, sessionKind: 'local-demo', profile: {email: 'fixture@example.test', companyName: 'Fixture', companyType: 'Baumeister', subscriptionPlan: 'Free'}}));
    localStorage.setItem('bauAnalyseHistory', JSON.stringify([item]));
  }, saved);
  await page.goto('/');
}
const tab = (page: Page, name: string) => page.getByRole('navigation', {name: 'Bereiche'}).getByRole('button', {name, exact: true});

/** Nothing may be cut off at the right edge, too small to tap, or make iOS zoom in. */
async function expectPhoneReady(page: Page, screen: string) {
  await expect.poll(() => page.evaluate(() => {
    const width = document.documentElement.clientWidth;
    const shown = [...document.querySelectorAll<HTMLElement>('body *')].filter(e => e.getClientRects().length && !e.closest('.sr-only, .max-sm\\:sr-only'));
    const label = (e: HTMLElement) => `${e.tagName} ${(e.ariaLabel || e.textContent || '').trim().slice(0, 40)}`;
    return [
      ...shown.filter(e => e.getBoundingClientRect().right > width + 1).map(e => `cut off: ${label(e)}`),
      ...shown.filter(e => e.matches('button, select, summary') && e.getBoundingClientRect().height < 43.5).map(e => `too small: ${label(e)}`),
      ...shown.filter(e => e.matches('input, select, textarea') && parseFloat(getComputedStyle(e).fontSize) < 16).map(e => `zooms: ${label(e)}`),
    ];
  }), {message: screen}).toEqual([]);
}

for (const viewport of [{width: 320, height: 640}, {width: 390, height: 844}]) {
  test.describe(`Phone ${viewport.width}px`, () => {
    test.use({viewport, isMobile: true, hasTouch: true});

    test('public screens fit the phone', async ({page}) => {
      await page.goto('/');
      await expectPhoneReady(page, 'landing');
      await page.getByRole('button', {name: 'Preise ansehen'}).click();
      await expectPhoneReady(page, 'pricing');
      await page.getByRole('button', {name: 'Zurück', exact: true}).click();
      await page.getByRole('button', {name: 'Jetzt Dokument prüfen'}).click();
      await expect(page.getByRole('heading', {name: 'Lokales Demoprofil'})).toBeVisible();
      await expectPhoneReady(page, 'login');
    });

    test('workspace and report fit the phone, also with a long file name', async ({page}) => {
      await openWorkspace(page);
      await expectPhoneReady(page, 'Prüfen');
      for (const [name, heading] of [['Klausel AI', 'AI Klausel-Optimierer'], ['Richtpreise', 'AI Richtpreis-Baukasten'], ['Assistent', 'Frag RiskBau.'], ['Verlauf', 'Dein Verlauf']]) {
        await tab(page, name).click();
        await expect(tab(page, name)).toHaveAttribute('aria-current', 'page');
        await expect(page.getByRole('heading', {name: heading})).toBeVisible();
        await expectPhoneReady(page, name);
      }
      await expect(page.getByRole('button', {name: /^Bericht löschen:/})).toBeInViewport({ratio: 1});
      await page.getByRole('button', {name: /^Bericht öffnen:/}).click();
      await expect(page.getByRole('heading', {name: longName})).toBeInViewport();
      await expectPhoneReady(page, 'report');
      await expect(page.getByText('Geringes Risiko', {exact: true})).toBeVisible();

      await page.getByRole('link', {name: /Versteckte Kosten/}).click();
      await expect(page.getByRole('heading', {name: /Versteckte Kosten/})).toBeInViewport();
      await expect(page.getByRole('button', {name: 'TXT herunterladen', exact: true})).toBeInViewport();
    });
  });
}

test.describe('Phone behaviour', () => {
  test.use({viewport: {width: 390, height: 844}, isMobile: true, hasTouch: true});

  test('a failed request reports its error next to the button', async ({page}) => {
    await page.route('**/api/**', route => route.fulfill({status: 503, json: {}}));
    await openWorkspace(page);
    await tab(page, 'Richtpreise').click();
    await page.getByLabel('Leistungsposition eingeben:').fill('Erdaushub');
    await page.getByRole('button', {name: 'Wiener Richtpreis berechnen'}).click();
    await expect(page.getByRole('alert')).toBeInViewport();
    await tab(page, 'Verlauf').click();
    await page.getByRole('button', {name: /^Bericht öffnen:/}).click();
    await page.getByLabel('Frage zum Bericht').fill('Frage');
    await page.getByRole('button', {name: 'Senden', exact: true}).click();
    await expect(page.getByRole('alert')).toBeInViewport();
  });

  test('camera button opens the camera and a photo is ready to analyse', async ({page}) => {
    await openWorkspace(page);
    await expect(page.locator('input[type=file]')).toBeAttached();
    // Record what the phone is asked for at the moment the picker opens.
    await page.evaluate(() => document.querySelector('input[type=file]')!.addEventListener('click', event => {
      const input = event.currentTarget as HTMLInputElement;
      input.dataset.asked = `${input.accept}|${input.getAttribute('capture')}`;
    }));
    const chooser = page.waitForEvent('filechooser');
    await page.getByRole('button', {name: 'Seite fotografieren'}).click();
    await expect(page.locator('input[type=file]')).toHaveAttribute('data-asked', 'image/jpeg|environment');
    await expect(page.locator('input[type=file]')).not.toHaveAttribute('capture');
    await (await chooser).setFiles({name: 'image.jpg', mimeType: 'image/jpeg', buffer: Buffer.from([255, 216, 255, 224, 0])});
    await expect(page.getByRole('heading', {name: 'image.jpg'})).toBeVisible();
    await expect(page.getByRole('button', {name: 'Risiken jetzt finden'})).toBeEnabled();
    await expect(page.getByText('Bitte lade zuerst ein Dokument hoch.')).toHaveCount(0);
  });

  test('app can be installed on the home screen', async ({page, request}) => {
    await page.goto('/');
    const manifest = await (await request.get((await page.locator('link[rel=manifest]').getAttribute('href'))!)).json();
    expect(manifest.display).toBe('standalone');
    for (const src of [...manifest.icons.map((icon: {src: string}) => icon.src), await page.locator('link[rel=apple-touch-icon]').getAttribute('href')]) {
      const icon = await request.get(src);
      expect(icon.headers()['content-type'], src).toBe('image/png');
    }
  });
});

test('dropping a file on the upload area loads it', async ({page}) => {
  await openWorkspace(page);
  const data = await page.evaluateHandle(() => {
    const transfer = new DataTransfer();
    transfer.items.add(new File(['Synthetischer Vertrag'], 'vertrag.txt', {type: 'text/plain'}));
    return transfer;
  });
  await page.getByRole('button', {name: 'Dokument auswählen', exact: true}).dispatchEvent('drop', {dataTransfer: data});
  await expect(page.getByRole('heading', {name: 'vertrag.txt'})).toBeVisible();
});
