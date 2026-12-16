import { expect, test } from '@playwright/test';
import { CODE, enterWithLink, expectEntryPage } from './helpers';

test.describe('přístup na kód', () => {
  for (const path of ['/', '/app', '/app/ukazka', '/pruvodce', '/displej']) {
    test(`bez kódu je na ${path} jen vstupní stránka`, async ({ page }) => {
      await page.goto(path);
      await expectEntryPage(page);
      await expect(page.getByTestId('demo-banner')).toContainText('Neoficiální demo');
    });
  }

  test('bez kódu server nic nevydá', async ({ request }) => {
    const res = await request.get('/api/cokoli');
    expect(res.status()).toBe(401);
  });

  test('špatný kód neprojde', async ({ page }) => {
    await page.goto('/app');
    await page.getByLabel('Přístupový kód').fill('tohle-neni-kod');
    await page.getByRole('button', { name: 'Vstoupit' }).click();
    await expect(page.getByRole('alert')).toContainText('nesedí');
    await expectEntryPage(page);
  });

  test('ručně zadaný kód pustí dovnitř', async ({ page }) => {
    await page.goto('/app');
    await page.getByLabel('Přístupový kód').fill(CODE);
    await page.getByRole('button', { name: 'Vstoupit' }).click();
    await expect(page.getByRole('heading', { name: 'Co tu najdeš' })).toBeVisible();
    await page.reload();
    await expect(page.getByRole('heading', { name: 'Co tu najdeš' })).toBeVisible();
  });

  test('s kódem v odkazu jsem uvnitř bez psaní a kód zmizí z adresy', async ({ page }) => {
    await enterWithLink(page, '/app');
    await expect(page.getByRole('heading', { name: 'Co tu najdeš' })).toBeVisible();
    expect(new URL(page.url()).search).not.toContain('kod=');
  });

  test('špatný kód v odkazu ukáže vstupní stránku s vysvětlením', async ({ page }) => {
    await page.goto('/app?kod=spatne');
    await expectEntryPage(page);
    await expect(page.getByRole('alert')).toContainText('Kód z odkazu nesedí');
  });

  test('vyhledávače mají zákaz', async ({ request }) => {
    const robots = await request.get('/robots.txt');
    expect(await robots.text()).toContain('Disallow: /');
    const page = await request.get('/');
    expect(page.headers()['x-robots-tag']).toContain('noindex');
    expect(await page.text()).toContain('noindex');
  });
});
