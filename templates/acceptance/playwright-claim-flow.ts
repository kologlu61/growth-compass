// growth-compass kabul testi deseni: akış iddiası uçtan uca doğrulanır.
// Örnek iddia: "Kayıttan sonra ilk ekranda ilk siteyi yayınlama adımı görünür."
import { expect, test } from '@playwright/test';

test('vitrin vaadi ilk ekranda sürüyor', async ({ page }) => {
  await page.goto('/');
  const hero = await page.getByRole('heading', { level: 1 }).innerText();
  await page.getByRole('link', { name: /ücretsiz|başla|dene|sign up|start/i }).first().click();
  // … kayıt adımları (test hesabı fixture'dan)
  await expect(page.getByRole('main')).toContainText(/ilk|first/i); // ilk değer adımı
  test.info().annotations.push({ type: 'claim', description: hero });
});
