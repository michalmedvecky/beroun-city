import AxeBuilder from '@axe-core/playwright';
import { expect, test, type Page } from '@playwright/test';
import { apiPerson } from './api-person';
import { seedCityContent } from './city-content';
import { enterWithLink, expectNoHorizontalScroll } from './helpers';
import { TASKS } from '../src/features/cityweb/tasks';

test.describe.configure({ mode: 'serial' });
test.describe('web města', () => {
  test.setTimeout(90_000);
  test.beforeAll(async ({ baseURL }) => {
    await seedCityContent(baseURL as string);
  });

  /** Types into the search box and returns how long the panel needed after the last key. */
  async function typeAndMeasure(page: Page, text: string): Promise<number> {
    const input = page.getByTestId('search-input');
    await input.fill('');
    await page.evaluate(() => {
      const w = window as unknown as { __last: { input: number; panel: number } };
      w.__last = { input: 0, panel: 0 };
      const el = document.querySelector<HTMLInputElement>('[data-testid="search-input"]')!;
      el.addEventListener('input', () => (w.__last.input = performance.now()));
      new MutationObserver(() => (w.__last.panel = performance.now())).observe(document.body, {
        childList: true,
        subtree: true,
        characterData: true,
      });
    });
    await input.pressSequentially(text, { delay: 30 });
    await expect(page.getByTestId('search-panel')).toBeVisible();
    await page.waitForTimeout(400);
    return page.evaluate(() => {
      const w = window as unknown as { __last: { input: number; panel: number } };
      return w.__last.panel - w.__last.input;
    });
  }

  test('úvod: potřeby, aktuality, akce, označení a převzato z', async ({ page }) => {
    await enterWithLink(page, '/');
    await expect(page.getByRole('heading', { name: 'Beroun', level: 1 })).toBeVisible();
    await expect(page.getByTestId('demo-disclaimer')).toContainText('Neoficiální demo');
    const needs = page.getByRole('navigation', { name: 'Co potřebuješ' });
    for (const name of ['Potřebuju vyřídit', 'Co se děje', 'Chci se zeptat', 'Jsem tu na výletě']) {
      await expect(needs.getByRole('link', { name })).toBeVisible();
    }
    await expect(page.getByRole('heading', { name: 'Aktuality', level: 2 })).toBeVisible();
    await expect(page.getByTestId('provenance').first()).toContainText('Převzato z');
    await expect(page.getByTestId('provenance').first().getByRole('link')).toHaveAttribute(
      'href',
      /^https:\/\/example\.org\//,
    );
    await expect(page.getByTestId('event-row').first()).toBeVisible();
    await expect(page.getByTestId('weekly-card')).toBeVisible();
    await expectNoHorizontalScroll(page);
    // The turist surface is only linked.
    await expect(needs.getByRole('link', { name: 'Jsem tu na výletě' })).toHaveAttribute(
      'href',
      '/pruvodce',
    );
  });

  test('deset úkolů: každý jedním hledáním, i s překlepem, do 200 ms', async ({ page }) => {
    await enterWithLink(page, '/');
    for (const task of TASKS) {
      const delay = await typeAndMeasure(page, task.typed);
      expect(delay, `${task.id}: výsledky po dopsání`).toBeLessThan(200);
      await expect(
        page.getByTestId('search-panel').getByText(task.resultTitle, { exact: false }).first(),
        task.id,
      ).toBeVisible();
    }
  });

  test('hledání s hodně obsahem: výsledek, odkaz na Medvěda a celá stránka výsledků', async ({
    page,
  }) => {
    await enterWithLink(page, '/');
    await page.getByTestId('search-input').fill('ukazka rekonstrukce');
    const panel = page.getByTestId('search-panel');
    await expect(panel.getByRole('option').first()).toBeVisible();
    await expect(panel.getByTestId('ask-medved')).toHaveAttribute(
      'href',
      `/app/medved?q=${encodeURIComponent('ukazka rekonstrukce')}`,
    );
    await page.getByTestId('search-input').press('Enter');
    await expect(page).toHaveURL(/\/hledat\?q=/);
    await expect(page.getByTestId('search-results').locator('li').nth(5)).toBeVisible();
    await expectNoHorizontalScroll(page);
  });

  test('životní situace: návod, formulář a odkaz na originál', async ({ page }) => {
    await enterWithLink(page, '/');
    await page
      .getByRole('navigation', { name: 'Co potřebuješ' })
      .getByRole('link', { name: /Potřebuju vyřídit/ })
      .click();
    await page.getByRole('link', { name: /Poplatek za psa/ }).click();
    const guide = page.getByTestId('situation-guide');
    await expect(guide).toContainText('Co potřebuješ');
    await expect(guide).toContainText('Kolik to stojí');
    await expect(guide).toContainText('200 Kč');
    await expect(
      page.getByTestId('provenance').getByRole('link', { name: 'Otevřít originál' }),
    ).toHaveAttribute('href', /example\.org/);
  });

  test('adresář úřadu: odbor, zeptat se a rychlost odpovědí', async ({ page }) => {
    await enterWithLink(page, '/urad');
    const card = page.getByTestId('departments').locator('li', { hasText: 'Odbor dopravy' });
    await expect(card).toBeVisible();
    await expect(card.getByTestId('dept-speed')).toBeVisible();
    await expect(card.getByText('Úřední hodiny: pondělí')).toBeVisible();
    await expect(card.getByRole('link', { name: 'Zeptat se' })).toHaveAttribute(
      'href',
      /^\/app\/urad\/zeptej-se/,
    );
  });

  test('úřední deska: jen název, datum a odkaz', async ({ page }) => {
    await enterWithLink(page, '/');
    await page
      .getByRole('navigation', { name: 'Web města' })
      .getByRole('link', { name: 'Úřední deska' })
      .click();
    const row = page.getByTestId('board-row').first();
    await expect(row).toContainText('Ukázkový dokument úřední desky');
    await expect(row.getByRole('link', { name: 'Originál' })).toHaveAttribute(
      'href',
      /example\.org/,
    );
    await expect(page.locator('body')).not.toContainText('TAJNY TEXT');
  });

  test('město v číslech: u každé smlouvy zdroj s odkazem', async ({ page }) => {
    await enterWithLink(page, '/cisla');
    const rows = page.getByTestId('contract-row');
    await expect(rows).toHaveCount(2);
    for (const row of await rows.all()) {
      await expect(row.getByRole('link', { name: /Hlídač státu/ })).toHaveAttribute(
        'href',
        /^https:/,
      );
    }
    await expect(page.getByTestId('numbers-total')).toContainText('200 000 Kč');
  });

  test('akce o víkendu: dvě klepnutí z úvodu, s odkazem do aplikace', async ({ page }) => {
    await enterWithLink(page, '/');
    await page
      .getByRole('navigation', { name: 'Co potřebuješ' })
      .getByRole('link', { name: /Co se děje/ })
      .click();
    await page.getByRole('link', { name: 'Akce', exact: true }).first().click();
    await expect(page.getByText('Víkendový trh na náměstí')).toBeVisible();
    await page.getByRole('link', { name: /Víkendový trh/ }).click();
    await expect(page.getByRole('link', { name: /Jdu taky/ })).toHaveAttribute(
      'href',
      /\/app\/kalendar\/akce\//,
    );
  });

  test('krizové upozornění se ukáže nahoře na webu', async ({ page, baseURL }) => {
    const clerk = await apiPerson(baseURL as string, 'clerk');
    await clerk.create(
      'alert',
      { level: 'info', title: 'Ukázkové upozornění webu', text: 'Vymyšlená uzavírka.' },
      { actingFor: clerk.institution as string },
    );
    await enterWithLink(page, '/');
    await expect(page.getByTestId('alert-banner')).toContainText('Ukázkové upozornění webu', {
      timeout: 15_000,
    });
  });

  test('do aplikace: odkaz vede do /app a QR je vidět jen na velké obrazovce', async ({
    page,
    browser,
    baseURL,
  }) => {
    await enterWithLink(page, '/');
    await expect(page.getByTestId('app-qr')).toBeHidden();
    await page.getByTestId('app-box').getByRole('link', { name: 'Nahlásit závadu' }).click();
    await expect(page).toHaveURL(/\/app\/zavady/);

    const wide = await browser.newContext({ viewport: { width: 1920, height: 1080 }, baseURL });
    const big = await wide.newPage();
    await enterWithLink(big, '/');
    await expect(big.getByTestId('app-qr')).toBeVisible();
    await expectNoHorizontalScroll(big);
    await wide.close();
  });

  test('rentgen webu říká, co je naoko', async ({ page }) => {
    await enterWithLink(page, '/');
    await page.getByTestId('xray-button').click();
    await expect(page.getByRole('heading', { name: 'Rentgen: Web města' })).toBeVisible();
    await expect(page.getByTestId('xray-panel')).toContainText('aktuálnost');
  });

  test('přístupnost: automatická kontrola (axe) bez vážných nálezů v obou vzhledech', async ({
    page,
  }) => {
    await enterWithLink(page, '/');
    for (const theme of ['classic', 'visual']) {
      await page.evaluate((t) => document.documentElement.setAttribute('data-theme', t), theme);
      for (const path of ['/', '/urad', '/situace', '/cisla']) {
        await page.goto(path);
        await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
        await page.evaluate((t) => document.documentElement.setAttribute('data-theme', t), theme);
        const result = await new AxeBuilder({ page })
          .exclude('[data-testid="alert-banner"]')
          .analyze();
        const bad = result.violations.filter(
          (v) => v.impact === 'serious' || v.impact === 'critical',
        );
        expect(
          bad.map(
            (v) =>
              `${theme} ${path} ${v.id}: ${v.nodes
                .map((n) => n.target.join(' '))
                .slice(0, 3)
                .join(' | ')}`,
          ),
        ).toEqual([]);
      }
    }
  });
});
