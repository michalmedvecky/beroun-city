import { mkdirSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { expect, test, type Browser, type Page } from '@playwright/test';
import { apiPerson } from './api-person';
import { enterWithLink, expectNoHorizontalScroll } from './helpers';

const port = Number(process.env.E2E_PORT ?? 4310);
const dataDir = join(tmpdir(), `beroun-e2e-${port}`);

async function switchRole(page: Page, id: string, nickname: string) {
  await page.getByTestId('role-switcher').click();
  await page.getByTestId(`role-${id}`).click();
  await expect(page.getByTestId('role-switcher')).toHaveAttribute(
    'aria-label',
    new RegExp(
      id === 'clerk'
        ? 'Úřednice'
        : id === 'tourist'
          ? 'Turista'
          : id === 'coach'
            ? 'Trenér'
            : 'Rodič',
    ),
  );
  await page.getByTestId('role-switcher').click();
  await expect(page.getByTestId('role-current')).toContainText(nickname, { timeout: 15_000 });
  await page.keyboard.press('Escape');
}

async function second(browser: Browser, baseURL: string) {
  const context = await browser.newContext({
    baseURL,
    viewport: { width: 360, height: 740 },
    isMobile: true,
    hasTouch: true,
    locale: 'cs-CZ',
    serviceWorkers: 'block',
  });
  return { context, page: await context.newPage() };
}

test.describe('každý den', () => {
  test.setTimeout(150_000);
  test('ranní přehled se liší podle ulice, má zdroje a konec', async ({ page, baseURL }) => {
    const clerk = await apiPerson(baseURL as string, 'clerk');
    const tomorrow = new Date(Date.now() + 24 * 3600_000);
    tomorrow.setUTCHours(5, 0, 0, 0);
    await clerk.create('event', {
      title: 'Svoz plastů: Plzeňská',
      startsAt: tomorrow.toISOString(),
      audience: ['ulice:Plzeňská'],
    });
    await clerk.create(
      'alert',
      {
        level: 'info',
        title: 'Ukázková uzavírka',
        text: 'Uzavřeno kvůli opravě.',
        area: 'Zahořanská',
      },
      { actingFor: clerk.institution as string },
    );
    // Open data of package 04, here a tiny synthetic sample with a source.
    mkdirSync(join(dataDir, 'open'), { recursive: true });
    const source = {
      name: 'PID, zkušební vzorek',
      url: 'https://pid.cz/o-systemu/opendata/',
      fetchedAt: new Date().toISOString(),
      license: 'CC BY 4.0',
    };
    const departures = Array.from({ length: 24 }, (_, h) => ({
      stopId: 'S1',
      routeId: 'R1',
      headsign: 'Praha',
      time: `${String(h).padStart(2, '0')}:30:00`,
      serviceId: 'all',
    }));
    writeFileSync(
      join(dataDir, 'open', 'transport.json'),
      JSON.stringify({
        fetchedAt: source.fetchedAt,
        source,
        items: [
          {
            stops: [{ id: 'S1', name: 'Beroun', lat: 49.96, lon: 14.07 }],
            routes: [{ id: 'R1', shortName: 'S7', longName: 'Praha', type: 2 }],
            departures,
            services: [
              {
                id: 'all',
                days: [true, true, true, true, true, true, true],
                start: '20200101',
                end: '20991231',
                added: [],
                removed: [],
              },
            ],
          },
        ],
      }),
    );

    await enterWithLink(page, '/app');
    await expect(page.getByTestId('today')).toBeVisible();
    await expect(page.getByRole('heading', { name: 'Dnes v Berouně', level: 1 })).toBeVisible();
    // Without a street the overview asks for one.
    await expect(page.getByTestId('waste')).toHaveCount(0);
    await page.getByRole('button', { name: 'Plzeňská' }).click();
    await expect(page.getByTestId('my-street')).toContainText('Plzeňská');
    await expect(page.getByTestId('waste')).toContainText('Svoz plastů');
    await expect(page.getByTestId('closures')).toHaveCount(0);

    await page.getByTestId('today').getByRole('button', { name: 'Změnit' }).click();
    await page.getByRole('button', { name: 'Zahořanská' }).click();
    await expect(page.getByTestId('my-street')).toContainText('Zahořanská');
    await expect(page.getByTestId('waste')).toHaveCount(0);
    await expect(page.getByTestId('closures')).toContainText('Ukázková uzavírka');

    // Transport: timetable with its source, and the honest line about the missing delay.
    await expect(page.getByTestId('transport')).toContainText('S7');
    await expect(page.getByTestId('transport')).toContainText('PID, zkušební vzorek');
    await expect(page.getByTestId('transport')).toContainText('Zpoždění teď nemáme');
    // The overview has an end, and the street stays only in the device.
    await expect(page.getByTestId('today-end')).toBeVisible();
    expect(
      await page.evaluate(() =>
        Object.keys(localStorage).some((k) => k.startsWith('today.street')),
      ),
    ).toBe(true);

    // The day switch brings the weekend card and the week card.
    await page.getByRole('button', { name: 'Pátek' }).click();
    await expect(page.getByRole('heading', { name: 'Co o víkendu' })).toBeVisible();
    await page.getByRole('button', { name: 'Neděle' }).click();
    await expect(page.getByRole('heading', { name: 'Týden v Berouně' })).toBeVisible();
    await expectNoHorizontalScroll(page);

    await page.goto('/app/dnes');
    await expect(page.getByTestId('today')).toBeVisible();
    await page.getByTestId('xray-button').click();
    await expect(page.getByTestId('xray-panel')).toContainText('Rentgen: Dnes v Berouně');
    await expect(page.getByTestId('xray-panel')).toContainText('svoz odpadu je smyšlený');
  });

  test('závada z jednoho telefonu je do pár vteřin na mapě v druhém a stav se změní živě', async ({
    page,
    browser,
    baseURL,
  }) => {
    const viewer = await second(browser, baseURL as string);
    try {
      await enterWithLink(viewer.page, '/app/zavady');
      await expect(viewer.page.getByTestId('map')).toBeVisible();

      await enterWithLink(page, '/app/zavady');
      await switchRole(page, 'tourist', 'Turistka Anna');
      await page.getByRole('button', { name: 'Nahlásit závadu' }).click();
      const text = `Nesvítí lampa u lávky ${Date.now()}`;
      await page.getByRole('button', { name: /Světlo/ }).click();
      await page.getByLabel('Popis (nepovinný)').fill(text);
      await page.getByRole('button', { name: 'Odeslat' }).click();

      await expect(viewer.page.getByTestId('defect-list')).toContainText(text, { timeout: 3000 });
      await expect(viewer.page.getByTestId('map')).toHaveAttribute('data-map-mode', /gl|plain/);
      // Tiles are not configured: the map says so and keeps the pins on a plain background.
      await expect(viewer.page.getByTestId('map-attribution')).toContainText(
        'Mapový podklad se nenačetl',
      );

      // Another person joins with "taky mi to vadí".
      await viewer.page
        .getByRole('button', { name: new RegExp(text.slice(0, 20)) })
        .first()
        .click();
      await expect(viewer.page.getByTestId('defect-state')).toHaveText('nahlášeno');
      await expect(viewer.page.getByTestId('metoo-count')).toHaveText('0×');

      // A clerk takes it over and answers publicly.
      const clerk = await second(browser, baseURL as string);
      try {
        await enterWithLink(clerk.page, '/app/zavady');
        await switchRole(clerk.page, 'clerk', 'Úřednice Marie');
        await clerk.page.getByRole('button', { name: /Pracoviště/ }).click();
        await clerk.page
          .getByTestId('workplace-list')
          .getByRole('button', { name: new RegExp(text.slice(0, 20)) })
          .click();
        await clerk.page
          .getByLabel('Veřejná odpověď (uvidí ji každý)')
          .fill('Technické služby to opraví zítra.');
        await clerk.page.getByRole('button', { name: 'Převzít' }).click();
        await expect(viewer.page.getByTestId('defect-state')).toHaveText('převzato', {
          timeout: 3000,
        });
        await expect(viewer.page.getByTestId('defect-reply')).toContainText('opraví zítra');
        await clerk.page.getByRole('button', { name: 'Vyřešeno' }).click();
        await expect(viewer.page.getByTestId('defect-state')).toHaveText('vyřešeno', {
          timeout: 3000,
        });
      } finally {
        await clerk.context.close();
      }

      await page.keyboard.press('Escape');
      await expectNoHorizontalScroll(page);
      await page.getByTestId('xray-button').click();
      await expect(page.getByTestId('xray-panel')).toContainText('city.beroun.city.defect');
    } finally {
      await viewer.context.close();
    }
  });

  test('krizové upozornění vydá jen role města a ostatní ho uvidí bez obnovení, i na displeji', async ({
    page,
    browser,
    baseURL,
  }) => {
    const reader = await second(browser, baseURL as string);
    const display = await second(browser, baseURL as string);
    try {
      await enterWithLink(reader.page, '/app');
      await enterWithLink(display.page, '/displej');
      await expect(reader.page.getByText('Povodeň na Berounce')).toHaveCount(0);

      // A club trainer has no form for it.
      await enterWithLink(page, '/app/upozorneni');
      await switchRole(page, 'coach', 'Trenér Honza');
      await expect(page.getByTestId('issue-alert')).toHaveCount(0);

      await switchRole(page, 'clerk', 'Úřednice Marie');
      await expect(page.getByTestId('issue-alert')).toBeVisible({ timeout: 15_000 });
      await page.getByRole('button', { name: 'Informace' }).click();
      await page.getByLabel('Nadpis').fill('Ukázková odstávka vody');
      await page.locator('#alert-text').fill('Voda poteče až odpoledne.');
      await page.getByRole('button', { name: '1 hodina' }).click();
      await page.getByRole('button', { name: 'Vydat upozornění' }).click();
      await expect(reader.page.getByTestId('alert-banner')).toContainText(
        'Ukázková odstávka vody',
        {
          timeout: 3000,
        },
      );

      // Danger covers the whole display. It is short-lived so that it does not block other tests.
      const clerkApi = await apiPerson(baseURL as string, 'clerk');
      await clerkApi.create(
        'alert',
        { level: 'danger', title: 'Povodeň na Berounce', text: 'Odejdi od řeky a sleduj pokyny.' },
        {
          actingFor: clerkApi.institution as string,
          expiresAt: new Date(Date.now() + 10_000).toISOString(),
        },
      );
      await expect(display.page.getByTestId('alert-takeover')).toContainText(
        'Povodeň na Berounce',
        {
          timeout: 3000,
        },
      );
      await expect(reader.page.getByTestId('alert-banner')).toContainText('Povodeň na Berounce', {
        timeout: 3000,
      });
      await expectNoHorizontalScroll(reader.page);

      await page.getByTestId('xray-button').click();
      await expect(page.getByTestId('xray-panel')).toContainText('city.beroun.city.alert');
    } finally {
      await reader.context.close();
      await display.context.close();
    }
  });

  test('peněženka: lístek se zrychleným časem sám skončí, poplatek se zaplatí', async ({
    page,
  }) => {
    await enterWithLink(page, '/app/penezenka');
    await switchRole(page, 'parent', 'Maminka Hana');
    await page.getByLabel('Zrychlit čas 60×').check();
    await page.getByLabel('SPZ').fill('1AB 2345');
    await page.getByRole('button', { name: '30 min' }).click();
    await page.getByRole('button', { name: /^Zaplatit 20 Kč$/ }).click();
    const running = page.getByTestId('running-ticket');
    await expect(running).toBeVisible();
    await expect(page.getByTestId('wallet-balance')).toContainText('980');
    await expect(page.getByTestId('ticket-countdown')).toHaveText(/\d\d:\d\d/);

    await running.getByRole('button', { name: '+ 30 min' }).click();
    await expect(page.getByTestId('wallet-balance')).toContainText('960');

    // Half an hour at 60x is half a minute; the ticket ends by itself.
    await expect(page.getByTestId('running-ticket')).toHaveCount(0, { timeout: 90_000 });
    await expect(page.getByTestId('past-tickets')).toContainText('skončil');

    await page.getByRole('button', { name: 'Poplatky' }).click();
    await page.getByRole('button', { name: 'Zaplatit: Poplatek za psa' }).click();
    await expect(page.getByTestId('fees')).toContainText('zaplaceno');
    await expect(page.getByTestId('wallet-balance')).toContainText('760');

    await page.getByRole('button', { name: 'Průkazky' }).click();
    await page.getByRole('button', { name: 'Přidat průkazku do knihovny' }).click();
    await page.getByRole('button', { name: 'Ukázat kód' }).click();
    await expect(page.getByTestId('qr')).toBeVisible();
    await page.keyboard.press('Escape');
    await expectNoHorizontalScroll(page);

    await page.getByTestId('xray-button').click();
    await expect(page.getByTestId('xray-panel')).toContainText('city.beroun.wallet.parkingTicket');
  });

  test('návštěvník platí parkování, ale poplatky ne; průvodce ukazuje kroky', async ({ page }) => {
    await enterWithLink(page, '/app/penezenka');
    await switchRole(page, 'tourist', 'Turistka Anna');
    await page.getByRole('button', { name: 'Poplatky' }).click();
    await expect(page.getByText('jsou pro ty, kdo bydlí v Berouně')).toBeVisible();

    await page.goto('/app/vitej');
    await expect(page.getByTestId('welcome-step-verify')).toContainText('hotovo');
    await expect(page.getByTestId('welcome-step-doctor')).toContainText('zatím v demu není');
    await page.getByTestId('xray-button').click();
    await expect(page.getByTestId('xray-panel')).toContainText('Rentgen: Vítej v Berouně');
  });
});
