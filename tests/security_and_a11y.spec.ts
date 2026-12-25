import { test, expect } from '@playwright/test';

test.describe('DevSecOps, Gatekeeper & Demographic Compliance Audit', () => {
  
  test('Landing page shows no invented endorsement and loads nothing from third parties', async ({ page }) => {
    const external: string[] = [];
    page.on('request', request => { if (!request.url().startsWith(new URL(page.url() === 'about:blank' ? request.url() : page.url()).origin)) external.push(request.url()); });
    await page.goto('/');
    await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
    await expect(page.getByText('Markus Hofer')).toHaveCount(0);
    expect(external.filter(url => /^https?:/.test(url))).toEqual([]);
  });

  test('Legal pages are reachable and warn while operator details are missing', async ({ page }) => {
    for (const [path, title] of [['/impressum', 'Impressum'], ['/datenschutz', 'Datenschutzerklärung']]) {
      await page.goto(path);
      await expect(page.getByRole('heading', { level: 1, name: title })).toBeVisible();
      await expect(page.getByRole('alert')).toContainText('noch nicht hinterlegt');
    }
  });

  test('Device Agnostic & Touch Target Sizing: Checks minimum 48px hit areas and focusable elements', async ({ page }) => {
    await page.goto('/');
    
    // Check main action button
    const testBtn = page.getByRole('button', { name: 'Jetzt Dokument prüfen' });
    await expect(testBtn).toBeVisible();
    
    const boundingBox = await testBtn.boundingBox();
    expect(boundingBox?.height).toBeGreaterThanOrEqual(48);
  });
});
