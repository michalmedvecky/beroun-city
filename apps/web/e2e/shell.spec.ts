import { expect, test } from '@playwright/test';
import { enterWithLink, expectNoHorizontalScroll } from './helpers';

test.describe('kostra', () => {
  test('čtyři plochy jdou přepínat a všude je lišta neoficiálního dema', async ({ page }) => {
    await enterWithLink(page, '/');
    const surfaces = page.getByRole('navigation', { name: 'Plochy dema' });

    await expect(page.getByRole('heading', { name: 'Beroun', level: 1 })).toBeVisible();
    await expectNoHorizontalScroll(page);

    await surfaces.getByRole('link', { name: 'Aplikace' }).click();
    await expect(page).toHaveURL(/\/app$/);
    await expect(page.getByRole('heading', { name: 'Co tu najdeš' })).toBeVisible();
    await expect(page.getByTestId('demo-banner')).toContainText('Neoficiální demo');
    await expectNoHorizontalScroll(page);

    await surfaces.getByRole('link', { name: 'Průvodce okresem' }).click();
    await expect(page).toHaveURL(/\/pruvodce$/);
    await expect(page.getByRole('heading', { name: 'Kam na Berounsko?' })).toBeVisible();
    await expect(page.getByTestId('demo-banner')).toContainText('Neoficiální demo');
    await expectNoHorizontalScroll(page);

    await surfaces.getByRole('link', { name: 'Displej' }).click();
    await expect(page).toHaveURL(/\/displej$/);
    await expect(page.getByText('Tady poběží živé dění z místnosti.')).toBeVisible();
    await expect(page.getByTestId('demo-banner')).toContainText('Neoficiální demo');
    await expectNoHorizontalScroll(page);

    await surfaces.getByRole('link', { name: 'Web města' }).click();
    await expect(page).toHaveURL(/\/$/);
  });

  test('vzhled se přepne jedním atributem a vydrží načtení', async ({ page }) => {
    await enterWithLink(page, '/app');
    const html = page.locator('html');
    await expect(html).toHaveAttribute('data-theme', 'classic');
    const classicBg = await page.evaluate(() => getComputedStyle(document.body).backgroundColor);

    await page.getByTestId('theme-toggle').click();
    await expect(html).toHaveAttribute('data-theme', 'visual');
    const visualBg = await page.evaluate(() => getComputedStyle(document.body).backgroundColor);
    expect(visualBg).not.toBe(classicBg);

    await page.reload();
    await expect(html).toHaveAttribute('data-theme', 'visual');
    await page
      .getByRole('navigation', { name: 'Plochy dema' })
      .getByRole('link', { name: 'Displej' })
      .click();
    await expect(html).toHaveAttribute('data-theme', 'visual');
  });

  test('instance se přepne na Králův Dvůr', async ({ page }) => {
    await enterWithLink(page, '/app');
    await expect(page.getByTestId('instance-switcher')).toContainText('Beroun');
    await page.getByTestId('instance-switcher').click();
    await page.getByRole('button', { name: /Králův Dvůr/ }).click();
    await expect(page.getByTestId('instance-switcher')).toContainText('Králův Dvůr');
    await page
      .getByRole('navigation', { name: 'Plochy dema' })
      .getByRole('link', { name: 'Displej' })
      .click();
    await expect(page.getByRole('heading', { name: 'Králův Dvůr' })).toBeVisible();
  });

  test('role se přepne', async ({ page }) => {
    await enterWithLink(page, '/app');
    await page.getByTestId('role-switcher').click();
    await page.getByRole('button', { name: /Senior/ }).click();
    await expect(page.getByTestId('role-switcher')).toHaveAccessibleName(/Role: Senior/);
  });

  test('ukázková funkce je v navigaci a má funkční rentgen', async ({ page }) => {
    await enterWithLink(page, '/app');
    await page
      .getByRole('navigation', { name: 'Hlavní navigace' })
      .getByRole('link', { name: 'Ukázka' })
      .click();
    await expect(page).toHaveURL(/\/app\/ukazka$/);
    await expect(page.getByRole('heading', { name: 'Ukázka', level: 1 })).toBeVisible();
    await expectNoHorizontalScroll(page);

    await page.getByRole('button', { name: 'Vytvořit ukázkový záznam' }).click();
    await page.getByTestId('xray-button').click();
    const panel = page.getByTestId('xray-panel');
    await expect(panel).toBeVisible();
    await expect(panel.getByRole('heading', { name: 'Rentgen: Ukázka' })).toBeVisible();
    await expect(panel.getByText('Jaký záznam vzniká nebo se čte')).toBeVisible();
    await expect(panel.getByText('Kdo ho podepsal')).toBeVisible();
    await expect(panel.getByText('Kde by ležel a kdo ho uvidí')).toBeVisible();
    await expect(panel.getByText('Co je v demu skutečné a co naoko')).toBeVisible();
    await expect(panel.getByText('Ahoj, Berouně!', { exact: true })).toBeVisible();

    await panel.getByText('Surová data', { exact: true }).click();
    await expect(panel.getByTestId('xray-raw')).toContainText('"$type": "city.beroun.demo.note"');

    await page.keyboard.press('Escape');
    await expect(panel).toBeHidden();
  });

  test('rentgen je na každé ploše i na vstupu', async ({ page }) => {
    await page.goto('/displej');
    await page.getByTestId('xray-button').click();
    await expect(page.getByRole('heading', { name: 'Rentgen: Vstup do dema' })).toBeVisible();
    await page.getByRole('button', { name: 'Zavřít rentgen' }).click();

    await enterWithLink(page, '/');
    for (const [path, title] of [
      ['/', 'Web města'],
      ['/app', 'Aplikace'],
      ['/pruvodce', 'Průvodce okresem'],
      ['/displej', 'Displej'],
    ] as const) {
      await page.goto(path);
      await page.getByTestId('xray-button').click();
      await expect(page.getByRole('heading', { name: `Rentgen: ${title}` })).toBeVisible();
      await expect(
        page.getByTestId('xray-panel').getByRole('heading', { name: 'Naoko', exact: true }),
      ).toBeVisible();
      await page.getByRole('button', { name: 'Zavřít rentgen' }).click();
    }
  });

  test('základní komponenty fungují v obou vzhledech', async ({ page }) => {
    await enterWithLink(page, '/app/ukazka');
    for (const theme of ['classic', 'visual']) {
      if ((await page.locator('html').getAttribute('data-theme')) !== theme) {
        await page.getByTestId('theme-toggle').click();
      }
      await expect(page.locator('html')).toHaveAttribute('data-theme', theme);
      const toggle = page.getByRole('switch', { name: 'Velkými písmeny' });
      await toggle.click();
      await expect(toggle).toHaveAttribute('aria-checked', 'true');
      await toggle.click();
      await expect(toggle).toHaveAttribute('aria-checked', 'false');

      await page.getByRole('button', { name: 'Otevřít spodní list' }).click();
      await expect(page.getByRole('dialog', { name: 'Spodní list' })).toBeVisible();
      await page.getByRole('button', { name: 'Rozumím' }).click();
      await expect(page.getByRole('dialog', { name: 'Spodní list' })).toBeHidden();

      await page.getByRole('button', { name: 'Ukázat oznámení' }).click();
      await expect(
        page.getByRole('status').filter({ hasText: 'Tohle je oznámení.' }),
      ).toBeVisible();
      await page.screenshot({ path: `test-results/components-${theme}.png`, fullPage: true });
    }
  });
});
