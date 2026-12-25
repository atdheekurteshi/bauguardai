import { test, expect } from '@playwright/test';
import { report } from './fixtures/report.mjs';

test.describe('Dashboard Feature Simplification', () => {
  test.beforeEach(async ({ page }) => {
    // Go to the app
    await page.goto('/');

    // We need to bypass the landing page and auth to get to the dashboard.
    // Flow: Landing -> Click "Jetzt Dokument prüfen" -> Local demo profile -> Dashboard

    // 1. Landing Page: Click CTA
    await page.getByRole('button', { name: 'Jetzt Dokument prüfen' }).click();

    // 2. Local demo profile: only a display name is needed (no password, no real account)
    await page.getByLabel('Lokaler Anzeigename').fill('Test Bau GmbH');
    await page.getByRole('button', { name: 'Lokalen Demo-Arbeitsbereich öffnen' }).click();

    // Wait for Dashboard to load (checking for the welcome message)
    await expect(page.getByRole('heading', { name: 'Lass uns ein Dokument prüfen.' })).toBeVisible();
  });

  test('Happy Path: Should successfully switch to paste text and submit', async ({ page }) => {
    // Check if the "Oder Text kopieren & einfügen" button exists and click it
    const pasteButton = page.getByRole('button', { name: 'Oder Text kopieren & einfügen anstatt hochzuladen' });
    await expect(pasteButton).toBeVisible();
    await pasteButton.click();

    // Textarea should appear
    const textarea = page.getByPlaceholder('Kopiere deinen Vertragstext hier hinein...');
    await expect(textarea).toBeVisible();

    // The submit button should be disabled initially
    const submitBtn = page.getByRole('button', { name: 'Risiken jetzt finden' });
    await expect(submitBtn).toBeDisabled();

    // Fill the text
    await textarea.fill('Dies ist ein Testvertrag mit einer Vertragsstrafe von 10% bei Verzug.');

    // The submit button should now be enabled
    await expect(submitBtn).toBeEnabled();

    // The demo has no AI access, so answer with a fixture. Hold it briefly to observe the loading state.
    await page.route('**/api/analyze', async (route) => {
      await new Promise((resolve) => setTimeout(resolve, 1000));
      await route.fulfill({ json: report });
    });

    // Click submit
    await submitBtn.click();

    // Should show loading state (button text changes)
    await expect(page.getByText('Analyse angefordert. Bitte warten…')).toBeVisible();

    // Eventually it should load the report screen
    await expect(page.getByRole('heading', { name: 'Gefundene Risiken' })).toBeVisible({ timeout: 10000 });
  });

  test('Error Path: Form should prevent empty submissions', async ({ page }) => {
    // The submit button should be disabled initially when no document is uploaded
    const submitBtn = page.getByRole('button', { name: 'Risiken jetzt finden' });
    await expect(submitBtn).toBeDisabled();

    // Ensure the helper text explaining *why* it's disabled is visible
    await expect(page.getByText('Bitte lade zuerst ein Dokument hoch.')).toBeVisible();
  });

  test('Progressive Disclosure: Should hide text area by default and allow canceling', async ({ page }) => {
    // Textarea should not be visible initially
    await expect(page.getByPlaceholder('Kopiere deinen Vertragstext hier hinein...')).toBeHidden();

    // Click to reveal
    await page.getByRole('button', { name: 'Oder Text kopieren & einfügen anstatt hochzuladen' }).click();
    await expect(page.getByPlaceholder('Kopiere deinen Vertragstext hier hinein...')).toBeVisible();

    // Click cancel
    await page.getByRole('button', { name: 'Abbrechen' }).click();
    
    // Textarea should be hidden again
    await expect(page.getByPlaceholder('Kopiere deinen Vertragstext hier hinein...')).toBeHidden();
  });

  test('Empty State: History tab should show friendly empty state', async ({ page }) => {
    // Navigate to History tab
    await page.getByRole('button', { name: 'Verlauf' }).click(); // Mobile or Desktop nav

    // Check for friendly empty state
    await expect(page.getByRole('heading', { name: 'Hier ist es noch leer' })).toBeVisible();
    await expect(page.getByText('Sobald du dein erstes Dokument geprüft hast, erscheint das Ergebnis hier.')).toBeVisible();

    // Click the CTA in the empty state to go back to checking
    await page.getByRole('button', { name: 'Jetzt erstes Dokument prüfen' }).click();

    // Should be back on the check tab
    await expect(page.getByRole('heading', { name: 'Lass uns ein Dokument prüfen.' })).toBeVisible();
  });

  test('Sample Document: Should allow 1-click loading of Austrian construction templates', async ({ page }) => {
    // Check for sample template button
    const sampleBtn = page.getByRole('button', { name: /Ausschreibung Baumeisterarbeit/i }).first();
    await expect(sampleBtn).toBeVisible();
    await sampleBtn.click();

    // Verify submit button is now enabled
    const submitBtn = page.getByRole('button', { name: 'Risiken jetzt finden' });
    await expect(submitBtn).toBeEnabled();
  });

  test('Analysis & Report AI Assistant: Runs analysis on sample document and tests report AI Q&A', async ({ page }) => {
    await page.route('**/api/analyze', (route) => route.fulfill({ json: report }));
    await page.route('**/api/voice-chat', (route) => route.fulfill({ json: { replyText: 'Fixture answer: ÖNORM B 2110' } }));

    // Select sample document
    const sampleBtn = page.getByRole('button', { name: /Ausschreibung Baumeisterarbeit/i }).first();
    await sampleBtn.click();

    // Click submit analysis button
    const submitBtn = page.getByRole('button', { name: 'Risiken jetzt finden' });
    await submitBtn.click();

    // Verify report title and summary appear
    await expect(page.getByRole('heading', { name: 'Zusammenfassung' })).toBeVisible({ timeout: 10000 });

    // Verify AI Assistant card in report
    await expect(page.getByRole('heading', { name: 'RiskBau AI Assistent zum Prüfbericht' })).toBeVisible();

    // Click sample AI report query
    const sampleAiQ = page.getByRole('button', { name: '"Wie wehre ich unberechtigte Pönalen ab?"' });
    await sampleAiQ.click();

    // Verify AI answer appears in report
    await expect(page.getByText('Fixture answer: ÖNORM B 2110')).toBeVisible();
  });
});
