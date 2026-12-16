/**
 * Package 14: the display in the meeting room, the presenter's controls, the
 * reset of the whole demo with phones connected, the operator's delegation.
 * Runs against a server of its own (project "presentation"), because it resets.
 */
import { expect, test, type Browser, type Page } from '@playwright/test';
import { E2E_PRESENTER_CODE } from '../playwright.config';
import { apiPerson } from './api-person';
import { enterWithLink, expectNoHorizontalScroll } from './helpers';

test.describe.configure({ mode: 'serial' });

async function presenterPage(browser: Browser): Promise<Page> {
  const context = await browser.newContext();
  const page = await context.newPage();
  page.on('dialog', (dialog) => void dialog.accept());
  await enterWithLink(page, '/displej/ovladani');
  await page.getByLabel('Kód přednášejícího').fill(E2E_PRESENTER_CODE);
  await page.getByRole('button', { name: 'Odemknout ovládání' }).click();
  await expect(page.getByTestId('presenter')).toBeVisible();
  return page;
}

async function resetDemo(presenter: Page) {
  await presenter.getByRole('button', { name: 'Resetovat demo' }).click();
  await expect(presenter.getByText('Demo je zpátky na začátku.')).toBeVisible({ timeout: 30_000 });
}

test('deset telefonů dělá akce, displej je ukáže a reset je vrátí na začátek', async ({
  browser,
  baseURL,
}) => {
  test.setTimeout(180_000);
  const presenter = await presenterPage(browser);
  await resetDemo(presenter);
  await presenter.getByRole('button', { name: /Místnost/ }).click();

  // The display in the presenter's browser: QR with the access code.
  const display = await presenter.context().newPage();
  await display.goto('/displej');
  await expect(display.getByTestId('display')).toHaveAttribute('data-scene', 'room');
  await expect(display.getByTestId('join-qr')).toHaveAttribute('data-with-code', 'true');

  // Ten phones come in at once. Every one gets its own identity, half pick a character.
  const phones: Page[] = [];
  await Promise.all(
    Array.from({ length: 10 }, async (_, i) => {
      const context = await browser.newContext();
      const page = await context.newPage();
      phones.push(page);
      await enterWithLink(page, '/app');
      await expect(page.getByRole('heading', { name: 'Co tu najdeš' })).toBeVisible();
      if (i % 2 === 0) {
        await page.getByTestId('role-switcher').click();
        await page.getByRole('button', { name: /Senior/ }).click();
        await expect(page.getByTestId('role-switcher')).toHaveAccessibleName(/Role: Senior/);
      }
    }),
  );
  await expect(display.getByTestId('inside-count')).toContainText(/\b(10|11)\b/, {
    timeout: 20_000,
  });
  const events = display.getByTestId('live-events');
  await expect(events).toContainText('je tu nově', { timeout: 10_000 });
  // Characters get friends from the fictional world: two people became friends.
  await expect(events).toContainText('jsou kámoši', { timeout: 15_000 });

  // A private message: the display knows only that it was sent.
  const secret = 'Tajný vzkaz pro souseda 4711';
  const a = await apiPerson(baseURL as string, 'parent');
  const b = await apiPerson(baseURL as string, 'senior');
  // The helper signs with any envelope options; a private message needs an addressee.
  const privately = { visibility: 'private', audience: [b.identity] } as Parameters<
    typeof a.sign
  >[2];
  await a.post(
    await a.sign(
      'messageEnvelope',
      { conversation: 'c-e2e', encoding: 'plain', payload: secret },
      privately,
    ),
  );
  await expect(events).toContainText('soukromou zprávu', { timeout: 10_000 });
  await expect(display.locator('body')).not.toContainText(secret);
  // A defect reported from a phone shows on the display.
  await a.create('defect', {
    kind: 'light',
    text: 'Nesvítí lampa u lávky.',
    location: { lat: 49_964_000, lon: 14_071_000 },
  });
  await expect(events).toContainText('nesvítící lampu', { timeout: 10_000 });

  // Reset in the middle: every phone returns to the start by itself.
  await resetDemo(presenter);
  await Promise.all(
    phones.map(async (page) => {
      await expect(page.getByTestId('reset-notice')).toBeVisible({ timeout: 20_000 });
      await expect(page.getByTestId('role-switcher')).toHaveAccessibleName(/Role: Já/);
    }),
  );
  await expect(display.getByTestId('live-events')).not.toContainText('nesvítící lampu', {
    timeout: 20_000,
  });
  for (const page of phones) await page.context().close();
});

test('odebrání pověření zastaví zápisy, nové je obnoví', async ({ browser, baseURL }) => {
  const presenter = await presenterPage(browser);
  const writer = await apiPerson(baseURL as string, 'senior');
  await presenter.goto('/app/kdo-to-drzi');
  await expect(presenter.getByTestId('operator-status')).toHaveAttribute('data-active', 'true');
  await expectNoHorizontalScroll(presenter);
  await presenter.getByRole('button', { name: 'Odebrat pověření provozovateli' }).click();
  await expect(presenter.getByTestId('operator-status')).toHaveAttribute('data-active', 'false');
  await expect(writer.create('post', { text: 'Teď to nejde' })).rejects.toThrow(/503/);
  // Reading goes on.
  const read = await presenter.request.get('/api/records?type=city.beroun.feed.post&limit=1');
  expect(read.ok()).toBe(true);
  await presenter.getByRole('button', { name: 'Vydat nové pověření' }).click();
  await expect(presenter.getByTestId('operator-status')).toHaveAttribute('data-active', 'true');
  await writer.create('post', { text: 'Zase to jde' });
});

test('krizové upozornění přebije displej a přehled rentgenu nemá prázdné místo', async ({
  browser,
}) => {
  const presenter = await presenterPage(browser);
  const display = await presenter.context().newPage();
  await display.goto('/displej');
  await presenter.getByRole('button', { name: 'Vydat upozornění na 30 minut' }).click();
  await expect(display.getByTestId('alert-takeover')).toContainText('velká voda', {
    timeout: 10_000,
  });
  await presenter.getByRole('button', { name: 'Odvolat upozornění' }).click();
  await expect(display.getByTestId('alert-takeover')).toHaveCount(0, { timeout: 15_000 });

  const phone = await (await browser.newContext()).newPage();
  await enterWithLink(phone, '/app/rentgen');
  await expect(phone.getByTestId('xray-broken')).toHaveText('Každý popis má skutečné i naoko.');
  await expect(phone.getByTestId('xray-overview').getByRole('article')).not.toHaveCount(0);
  await expectNoHorizontalScroll(phone);
  await phone.goto('/app/federace');
  await expect(phone.getByTestId('federation-panel')).toContainText('Králův Dvůr');
  await expect(phone.getByTestId('federation-panel')).toContainText('Uznává');
  await expectNoHorizontalScroll(phone);
  // Narrow system fonts must not widen the page (CI uses other fonts than this machine).
  await phone.addStyleTag({ content: '*{font-family:"DejaVu Sans" !important}' });
  for (const path of ['/app', '/app/kdo-to-drzi', '/displej']) {
    await phone.goto(path);
    await phone.addStyleTag({ content: '*{font-family:"DejaVu Sans" !important}' });
    await phone.waitForTimeout(500);
    expect(await phone.evaluate(() => window.innerWidth)).toBe(360);
    await expectNoHorizontalScroll(phone);
  }
});
