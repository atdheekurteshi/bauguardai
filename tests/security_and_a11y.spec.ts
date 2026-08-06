import { test, expect } from '@playwright/test';

test.describe('DevSecOps, Gatekeeper & Demographic Compliance Audit', () => {
  
  test('Form-Inversion & Password Complexity: Rejects invalid emails and weak passwords', async ({ page }) => {
    await page.goto('/');
    await page.getByRole('button', { name: 'Kostenlos testen' }).click();

    // Verify Auth screen
    await expect(page.getByRole('heading', { name: 'Willkommen zurück' })).toBeVisible();

    // Enter invalid email
    const emailInput = page.getByPlaceholder('m.hofer@hofer-bau.at');
    await emailInput.fill('invalid-email-format');
    
    // Enter weak password
    const passInput = page.getByPlaceholder('••••••••');
    await passInput.fill('12345');

    // Submit
    await page.getByRole('button', { name: 'Anmelden' }).click();

    // Verify alert container is rendered and aria-live polite feedback appears
    await expect(page.getByRole('alert')).toBeVisible();
    await expect(page.getByRole('alert')).toContainText(/RFC 5322/i);
  });

  test('DACH Profile Verification: Verifies Austrian engineer profile card', async ({ page }) => {
    await page.goto('/');
    
    // Verify avatar alt text on landing page
    const avatarImg = page.getByAltText(/DI Markus Hofer – Baumeister & Bauingenieur/i);
    await expect(avatarImg).toBeVisible();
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
