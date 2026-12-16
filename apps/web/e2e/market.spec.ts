import { expect, test, type Browser, type BrowserContext, type Page } from '@playwright/test';
import { CODE, enterWithLink, expectNoHorizontalScroll } from './helpers';

/** A phone: its own browser context (own device key) with a spoofable position. */
async function newPhone(
  browser: Browser,
  baseURL: string | undefined,
  geolocation?: { latitude: number; longitude: number },
): Promise<{ page: Page; context: BrowserContext }> {
  const context = await browser.newContext({
    baseURL,
    viewport: { width: 360, height: 740 },
    isMobile: true,
    hasTouch: true,
    locale: 'cs-CZ',
    serviceWorkers: 'block',
    ...(geolocation ? { geolocation, permissions: ['geolocation'] } : {}),
  });
  return { context, page: await context.newPage() };
}

async function switchRole(page: Page, id: string) {
  await page.getByTestId('role-switcher').click();
  await page.getByTestId(`role-${id}`).click();
}

/** Enters the demo and becomes a character (they have a tier without a bank round trip). */
async function asRole(page: Page, id: string, tier: string) {
  await enterWithLink(page, '/app/identita');
  await switchRole(page, id);
  await expect(page.getByTestId('my-tier')).toContainText(tier, { timeout: 15_000 });
}

async function open(page: Page, path: string) {
  await page.goto(path);
  await expect(page.getByTestId('demo-banner')).toBeVisible();
}

async function choosePlace(page: Page, id: 'beroun' | 'nadrazi' | 'kralovy-dvur') {
  await page.getByTestId('place-select').selectOption(id);
}

async function createOffer(
  page: Page,
  options: {
    kind?: string;
    title: string;
    place?: 'beroun' | 'nadrazi' | 'kralovy-dvur';
    sharedCharger?: boolean;
    extra?: (page: Page) => Promise<void>;
  },
) {
  await open(page, '/app/sousede/nova');
  if (options.kind) await page.getByTestId(`kind-${options.kind}`).click();
  await page.getByLabel('Co to je').fill(options.title);
  if (options.sharedCharger) {
    await page.getByRole('switch', { name: /Sdílená nabíječka/ }).click();
  }
  if (options.place) await choosePlace(page, options.place);
  await options.extra?.(page);
  await page.getByTestId('offer-submit').click();
  await expect(page.getByTestId('offer-title')).toContainText(options.title, { timeout: 15_000 });
  return page.url().split('/').pop() as string;
}

function localInput(offsetHours: number): string {
  const d = new Date(Date.now() + offsetHours * 3_600_000);
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

const unique = () => Math.random().toString(36).slice(2, 7);

test.describe('sousedé', () => {
  test('nabídka z Králova Dvora se v Berouně zařadí podle vzdálenosti a je u ní vidět instance', async ({
    browser,
  }, testInfo) => {
    const baseURL = testInfo.project.use.baseURL;
    const tag = unique();
    const author = await newPhone(browser, baseURL);
    const reader = await newPhone(browser, baseURL, { latitude: 49.9648, longitude: 14.0731 });
    try {
      await asRole(author.page, 'parent', 'občan');
      await createOffer(author.page, {
        kind: 'lend',
        title: `Vrtačka ${tag}`,
        place: 'beroun',
      });
      // The same author writes in Králův Dvůr, where a citizen of Beroun is a visitor.
      await author.page.getByTestId('instance-switcher').click();
      await author.page.getByRole('button', { name: /Králův Dvůr/ }).click();
      await expect(author.page.getByTestId('instance-switcher')).toContainText('Králův Dvůr');
      await createOffer(author.page, {
        kind: 'lend',
        title: `Přívěs ${tag}`,
        place: 'kralovy-dvur',
      });
      await expect(author.page.getByTestId('offer-instance')).toContainText('Králův Dvůr');

      await asRole(reader.page, 'senior', 'občan');
      await open(reader.page, '/app/sousede');
      await reader.page.getByRole('button', { name: 'Použít polohu telefonu' }).click();
      await expect(reader.page.getByTestId('location-note')).toContainText('Tvoje poloha');
      const cards = reader.page.getByTestId('offer-card').filter({ hasText: tag });
      await expect(cards).toHaveCount(2, { timeout: 15_000 });
      await expect(cards.nth(0)).toContainText(`Vrtačka ${tag}`);
      await expect(cards.nth(1)).toContainText(`Přívěs ${tag}`);
      await expect(cards.nth(1)).toHaveAttribute('data-instance', 'kralovy-dvur');
      await expect(cards.nth(1)).toContainText('Králův Dvůr');
      await expectNoHorizontalScroll(reader.page);

      // The reader moves: a spoofed position, and the order flips.
      await reader.context.setGeolocation({ latitude: 49.952, longitude: 14.027 });
      await reader.page.getByRole('button', { name: 'Použít polohu telefonu' }).click();
      await expect(cards.nth(0)).toContainText(`Přívěs ${tag}`, { timeout: 10_000 });
      await expect(cards.nth(1)).toContainText(`Vrtačka ${tag}`);

      // The filter by kind and the map.
      await reader.page.getByTestId('filter-parking').click();
      await expect(cards).toHaveCount(0);
      await reader.page.getByTestId('filter-parking').click();
      await reader.page.getByRole('switch', { name: /Mapa/ }).click();
      await expect(reader.page.getByTestId('offer-map')).toBeVisible();
      await expect(
        reader.page.getByRole('button', { name: new RegExp(`Přívěs ${tag}`) }),
      ).toBeVisible();

      // Every screen has an x-ray that says what is naoko.
      await reader.page.getByTestId('xray-button').click();
      await expect(reader.page.getByTestId('xray-panel')).toContainText('Naoko');
    } finally {
      await author.context.close();
      await reader.context.close();
    }
  });

  test('server nikdy nedostane přesnou polohu čtenáře ani přesné místo autora', async ({
    browser,
  }, testInfo) => {
    const baseURL = testInfo.project.use.baseURL;
    const tag = unique();
    // Odd numbers that do not occur anywhere else.
    const exactReader = { latitude: 49.96123, longitude: 14.07456 };
    const sent: { url: string; body: string }[] = [];
    const watch = (page: Page) =>
      page.on('request', (request) =>
        sent.push({ url: request.url(), body: request.postData() ?? '' }),
      );

    const author = await newPhone(browser, baseURL, { latitude: 49.96789, longitude: 14.07321 });
    const reader = await newPhone(browser, baseURL, exactReader);
    try {
      watch(author.page);
      watch(reader.page);
      await asRole(author.page, 'parent', 'občan');
      await open(author.page, '/app/sousede/nova');
      await author.page.getByLabel('Co to je').fill(`Žebřík ${tag}`);
      await author.page.getByRole('button', { name: 'Použít polohu telefonu' }).click();
      await expect(author.page.getByText('Tvoje poloha z telefonu')).toBeVisible();
      const posted = author.page.waitForRequest(
        (r) =>
          r.url().endsWith('/api/records') &&
          r.method() === 'POST' &&
          r.postData()!.includes('Žebřík'),
      );
      await author.page.getByTestId('offer-submit').click();
      const request = await posted;
      const record = JSON.parse(request.postData() as string) as {
        body: { area: { lat: number; lon: number }; exactLocation?: unknown };
      };
      // A coarse square of about 300 m, and no exact place at all.
      expect(record.body.exactLocation).toBeUndefined();
      expect(record.body.area.lat).not.toBe(49_967_890);
      expect(request.postData()).not.toContain('49967890');
      expect(request.postData()).not.toContain('14073210');
      await expect(author.page.getByTestId('offer-title')).toBeVisible({ timeout: 15_000 });

      await asRole(reader.page, 'senior', 'občan');
      await open(reader.page, '/app/sousede');
      await reader.page.getByRole('button', { name: 'Použít polohu telefonu' }).click();
      await expect(reader.page.getByTestId('location-note')).toContainText('Tvoje poloha');
      const card = reader.page.getByTestId('offer-card').filter({ hasText: `Žebřík ${tag}` });
      await expect(card).toBeVisible({ timeout: 15_000 });
      await expect(card).toContainText(/do 300 m|asi/);
      await card.click();
      await expect(reader.page.getByTestId('offer-distance')).toContainText(/asi|do 300 m/);

      // Nothing the reader's phone sent carries the position, in any form.
      const forbidden = ['49.96123', '14.07456', '49961230', '14074560', '49,96123', '14,07456'];
      for (const entry of sent) {
        for (const value of forbidden) {
          expect(entry.url, `url ${entry.url}`).not.toContain(value);
          expect(entry.body, `body of ${entry.url}`).not.toContain(value);
        }
      }
      // Reading offers asks for whole instances, never for an area around the reader.
      expect(sent.some((e) => e.url.includes('/api/records?') && e.url.includes('bbox'))).toBe(
        false,
      );
    } finally {
      await author.context.close();
      await reader.context.close();
    }
  });

  test('výměna ve dvou oknech: oba potvrdí, vzroste počítadlo a jde poslat díky', async ({
    browser,
  }, testInfo) => {
    const baseURL = testInfo.project.use.baseURL;
    const tag = unique();
    const owner = await newPhone(browser, baseURL);
    const neighbour = await newPhone(browser, baseURL);
    try {
      await asRole(owner.page, 'parent', 'občan');
      const hash = await createOffer(owner.page, {
        kind: 'give',
        title: `Židle ${tag}`,
        place: 'beroun',
      });

      await asRole(neighbour.page, 'senior', 'občan');
      await open(neighbour.page, `/app/sousede/nabidka/${hash}`);
      await expect(neighbour.page.getByTestId('trust-line').first()).toContainText('občan');
      await expect(neighbour.page.getByTestId('trust-line').first()).toContainText('0 výměn');
      await neighbour.page.getByTestId('exchange-confirm').click();
      await expect(neighbour.page.getByTestId('exchange-waiting')).toBeVisible();

      // The owner sees who confirmed, and confirms too.
      await open(owner.page, `/app/sousede/nabidka/${hash}`);
      const row = owner.page.getByTestId('participant');
      await expect(row).toBeVisible({ timeout: 15_000 });
      await expect(row.getByTestId('trust-line')).toContainText('občan');
      await owner.page.getByTestId('confirm-exchange').click();
      await expect(owner.page.getByText('Proběhlo, potvrzeno oběma.')).toBeVisible();

      // Both see the counter grow; the neighbour thanks.
      await neighbour.page.reload();
      await expect(neighbour.page.getByTestId('exchange-done')).toBeVisible({ timeout: 15_000 });
      await expect(neighbour.page.getByTestId('trust-line').first()).toContainText('1 výměna');
      await neighbour.page.getByRole('button', { name: 'Poslat díky' }).click();
      await expect(neighbour.page.getByText('Díky jsi poslal(a).')).toBeVisible({
        timeout: 10_000,
      });
      await owner.page.reload();
      await expect(owner.page.getByTestId('participant').getByTestId('trust-line')).toContainText(
        '1 výměna',
        { timeout: 15_000 },
      );
      await open(owner.page, '/app/sousede/moje');
      await expect(owner.page.getByTestId('trust-line')).toContainText('1× díky', {
        timeout: 10_000,
      });
    } finally {
      await owner.context.close();
      await neighbour.context.close();
    }
  });

  test('návštěvník smí reagovat na parkování, ne na bazar; bez ověření nejde psát', async ({
    browser,
  }, testInfo) => {
    const baseURL = testInfo.project.use.baseURL;
    const tag = unique();
    const owner = await newPhone(browser, baseURL);
    const tourist = await newPhone(browser, baseURL);
    try {
      await asRole(owner.page, 'parent', 'občan');
      const drill = await createOffer(owner.page, {
        kind: 'lend',
        title: `Pila ${tag}`,
        place: 'beroun',
      });
      const parking = await createOffer(owner.page, {
        kind: 'parking',
        title: `Stání ${tag}`,
        place: 'beroun',
      });

      await asRole(tourist.page, 'tourist', 'návštěvník');
      await open(tourist.page, `/app/sousede/nabidka/${drill}`);
      await expect(tourist.page.getByTestId('write-button')).toBeDisabled();
      await expect(tourist.page.getByText(/jen na parkování a nabíjení/).first()).toBeVisible();
      await expect(tourist.page.getByTestId('exchange-confirm')).toHaveCount(0);

      await open(tourist.page, `/app/sousede/nabidka/${parking}`);
      await expect(tourist.page.getByTestId('write-button')).toBeEnabled();
      await tourist.page.getByTestId('reserve-submit').click();
      await expect(tourist.page.getByTestId('my-reservation')).toBeVisible({ timeout: 10_000 });
    } finally {
      await owner.context.close();
      await tourist.context.close();
    }
  });

  test('parkování: podepsaný kód otevře nabídku, podvržený a upravený se odmítnou', async ({
    browser,
  }, testInfo) => {
    const baseURL = testInfo.project.use.baseURL;
    const tag = unique();
    const owner = await newPhone(browser, baseURL);
    const scanner = await newPhone(browser, baseURL);
    try {
      await asRole(owner.page, 'parent', 'občan');
      await createOffer(owner.page, { kind: 'parking', title: `Garáž ${tag}`, place: 'nadrazi' });
      await expect(owner.page.getByTestId('parking-sign')).toBeVisible({ timeout: 10_000 });
      const link = await owner.page.getByTestId('parking-code-text').inputValue();
      expect(link).toContain('/app/sousede/kod?c=');
      const url = new URL(link);

      await asRole(scanner.page, 'senior', 'občan');
      await open(scanner.page, `${url.pathname}${url.search}`);
      await expect(scanner.page.getByTestId('code-verified')).toBeVisible({ timeout: 15_000 });
      await expect(scanner.page.getByTestId('offer-title')).toContainText(`Garáž ${tag}`);

      // A made-up sticker.
      await open(scanner.page, '/app/sousede/kod');
      await scanner.page.getByTestId('scan-forge').click();
      await expect(scanner.page.getByTestId('error')).toContainText(/podvržený|nezná/);

      // The same code with a changed payload.
      const code = url.searchParams.get('c') as string;
      const [payload, signature, key] = code.split('.');
      const tampered = `${payload}.${signature!.slice(0, -3)}AAA.${key}`;
      await scanner.page.getByTestId('scan-code-input').fill(tampered);
      await scanner.page.getByRole('button', { name: 'Ověřit kód' }).click();
      await expect(scanner.page.getByTestId('error')).toContainText(/Podpis kódu nesedí/);
      await expect(scanner.page.getByTestId('code-verified')).toHaveCount(0);
    } finally {
      await owner.context.close();
      await scanner.context.close();
    }
  });

  test('sdílená nabíječka: rezervace, povolenka, ověření, nabíjení, platba, blokace a podvrh', async ({
    browser,
  }, testInfo) => {
    test.setTimeout(120_000);
    const baseURL = testInfo.project.use.baseURL;
    const tag = unique();
    const owner = await newPhone(browser, baseURL);
    const driver = await newPhone(browser, baseURL);
    try {
      await asRole(owner.page, 'parent', 'občan');
      const hash = await createOffer(owner.page, {
        kind: 'charging',
        title: `Wallbox ${tag}`,
        place: 'beroun',
        sharedCharger: true,
      });
      await expect(owner.page.getByText('sdílená nabíječka').first()).toBeVisible();
      // The owner's phone stays on a market screen and confirms reservations by the rules.
      await open(owner.page, '/app/sousede/moje');

      await asRole(driver.page, 'senior', 'občan');
      await open(driver.page, `/app/sousede/nabidka/${hash}`);
      await driver.page.getByTestId('reserve-submit').click();
      await expect(driver.page.getByTestId('my-reservation')).toBeVisible({ timeout: 10_000 });
      await expect(driver.page.getByTestId('my-permit')).toBeVisible({ timeout: 20_000 });
      const code = await driver.page.getByTestId('permit-code').inputValue();

      // The charger screen (the owner's second screen): a forged code first.
      const charger = await owner.context.newPage();
      await open(charger, `/app/sousede/nabijecka/${hash}`);
      await expect(charger.getByTestId('charger-screen')).toBeVisible({ timeout: 15_000 });
      await charger.getByTestId('charger-forge').click();
      await expect(charger.getByTestId('charger-refused')).toContainText('podvržený', {
        timeout: 10_000,
      });

      // The real permit goes through.
      await charger.getByTestId('charger-code-input').fill(code);
      await charger.getByRole('button', { name: 'Ověřit povolenku' }).click();
      await expect(charger.getByTestId('charger-accepted')).toBeVisible({ timeout: 15_000 });
      await charger.getByTestId('charger-start').click();
      await expect(charger.getByTestId('charger-state')).toContainText('Nabíjí se');
      await expect(driver.page.getByTestId('usage-state')).toContainText('Nabíjí se', {
        timeout: 15_000,
      });
      await charger.waitForTimeout(3000);
      await charger.getByTestId('charger-stop').click();
      await expect(charger.getByTestId('charger-ended')).toBeVisible({ timeout: 10_000 });

      // The driver sees the consumption and a QR payment.
      await expect(driver.page.getByTestId('payment-qr')).toBeVisible({ timeout: 15_000 });
      await expect(driver.page.getByTestId('usage-state')).toContainText('kWh');

      // The same permit cannot be used twice.
      await charger.reload();
      await charger.getByTestId('charger-code-input').fill(code);
      await charger.getByRole('button', { name: 'Ověřit povolenku' }).click();
      await expect(charger.getByTestId('charger-refused')).toContainText('už byla použitá', {
        timeout: 10_000,
      });

      // Until the owner confirms the payment, the driver cannot reserve again.
      await driver.page.getByTestId('reserve-from').fill(localInput(3));
      await driver.page.getByTestId('reserve-to').fill(localInput(4));
      await driver.page.getByTestId('reserve-submit').click();
      await expect(driver.page.getByTestId('error')).toContainText('ještě není zaplacené', {
        timeout: 10_000,
      });

      await charger.reload();
      // The owner confirms the payment (on the offer, where the unpaid charging is listed).
      await open(owner.page, `/app/sousede/nabidka/${hash}`);
      await owner.page.getByTestId('mark-paid').click();
      await expect(owner.page.getByTestId('unpaid-usage')).toHaveCount(0, { timeout: 10_000 });

      await driver.page.getByTestId('reserve-submit').click();
      await expect(driver.page.getByTestId('my-reservation')).toHaveCount(2, { timeout: 10_000 });
      await expect(driver.page.getByTestId('my-permit')).toHaveCount(2, { timeout: 20_000 });

      // The second permit starts in three hours: the charger says it is too early.
      const second = await driver.page.getByTestId('permit-code').first().inputValue();
      await charger.getByTestId('charger-code-input').fill(second);
      await charger.getByRole('button', { name: 'Ověřit povolenku' }).click();
      await expect(charger.getByTestId('charger-refused')).toContainText(
        /ještě neplatí|už byla použitá/,
        {
          timeout: 10_000,
        },
      );
      await expectNoHorizontalScroll(charger);
    } finally {
      await owner.context.close();
      await driver.context.close();
    }
  });

  test('odběr: telefon ohlásí novou nabídku poblíž', async ({ browser }, testInfo) => {
    const baseURL = testInfo.project.use.baseURL;
    const tag = unique();
    const author = await newPhone(browser, baseURL);
    const watcher = await newPhone(browser, baseURL);
    try {
      await asRole(watcher.page, 'senior', 'občan');
      await open(watcher.page, '/app/sousede/odber');
      await watcher.page.getByTestId('sub-words').fill(`prives${tag}`);
      await watcher.page.getByTestId('sub-add').click();
      await expect(watcher.page.getByTestId('sub-list')).toContainText(`prives${tag}`);
      await watcher.page.getByRole('link', { name: /Zpátky na Sousedy/ }).click();
      await choosePlace(watcher.page, 'beroun');
      await expect(watcher.page.getByTestId('location-note')).toContainText('Beroun, Husovo');

      await asRole(author.page, 'parent', 'občan');
      await createOffer(author.page, {
        kind: 'lend',
        title: `Přívěs prives${tag}`,
        place: 'nadrazi',
      });

      await expect(watcher.page.getByTestId('subscription-matches')).toContainText(`prives${tag}`, {
        timeout: 15_000,
      });
    } finally {
      await author.context.close();
      await watcher.context.close();
    }
  });

  test('podniky: nabídka na kartu je jen v záložce Podniky, karta se ověří', async ({
    browser,
  }, testInfo) => {
    const baseURL = testInfo.project.use.baseURL;
    const tag = unique();
    const shop = await newPhone(browser, baseURL);
    const customer = await newPhone(browser, baseURL);
    try {
      await asRole(shop.page, 'business', 'bydlí');
      await open(shop.page, '/app/sousede/podniky');
      await choosePlace(shop.page, 'beroun');
      await shop.page.getByTestId('biz-title').fill(`Koláč ${tag}`);
      await shop.page.getByTestId('biz-add').click();
      await expect(
        shop.page.getByTestId('business-offer').filter({ hasText: `Koláč ${tag}` }),
      ).toBeVisible({ timeout: 15_000 });
      // Not in the neighbours' bazaar.
      await open(shop.page, '/app/sousede');
      await expect(shop.page.getByTestId('offer-list')).toBeVisible();
      await expect(
        shop.page.getByTestId('offer-card').filter({ hasText: `Koláč ${tag}` }),
      ).toHaveCount(0);

      await asRole(customer.page, 'senior', 'občan');
      await open(customer.page, '/app/sousede/karta');
      await expect(customer.page.getByTestId('my-card')).toContainText('občan');
      const cardCode = await customer.page.getByTestId('card-code').inputValue();

      await open(shop.page, '/app/sousede/podniky');
      await shop.page.getByTestId('card-code-input').fill(cardCode);
      await shop.page.getByRole('button', { name: 'Ověřit kartu' }).click();
      await expect(shop.page.getByTestId('card-verdict')).toContainText('Karta je v pořádku');
      await shop.page.getByTestId('card-code-input').fill(`${cardCode.slice(0, -3)}abc`);
      await shop.page.getByRole('button', { name: 'Ověřit kartu' }).click();
      await expect(shop.page.getByTestId('card-verdict')).not.toContainText('Karta je v pořádku');
    } finally {
      await shop.context.close();
      await customer.context.close();
    }
  });
});

void CODE;
