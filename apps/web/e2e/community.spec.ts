import { expect, test, type Browser, type Page } from '@playwright/test';
import { enterWithLink, expectNoHorizontalScroll } from './helpers';

/** A second phone: its own browser context with its own device key. */
async function newPhone(browser: Browser, baseURL: string | undefined): Promise<Page> {
  const context = await browser.newContext({
    baseURL,
    viewport: { width: 360, height: 740 },
    isMobile: true,
    hasTouch: true,
    locale: 'cs-CZ',
    serviceWorkers: 'block',
    acceptDownloads: true,
  });
  return context.newPage();
}

async function verifyByBank(page: Page, tier: 'občan' | 'návštěvník' = 'občan') {
  await page.goto('/app/identita/overeni/banka');
  await page.getByRole('button', { name: /Pokračovat do/ }).click();
  await page.getByRole('button', { name: 'Přihlásit se (naoko)' }).click();
  await page.getByRole('button', { name: /Souhlasím a vracím se/ }).click();
  await page.getByRole('radio', { name: new RegExp(tier) }).check();
  await page.getByRole('button', { name: 'Dokončit ověření' }).click();
  await expect(page.getByTestId('verify-done')).toContainText(tier);
}

async function switchRole(page: Page, id: string) {
  await page.getByTestId('role-switcher').click();
  await page.getByTestId(`role-${id}`).click();
}

const LABELS: Record<string, string> = {
  coach: 'Trenér',
  teenager: 'Teenager',
  parent: 'Rodič',
  senior: 'Senior',
};

/** Switches to a character, waits until the server knows its tier, then opens `path`. */
async function asRole(page: Page, id: string, _name: string, path: string) {
  await page.goto('/app/identita');
  await switchRole(page, id);
  await expect(page.getByTestId('role-switcher')).toHaveAttribute(
    'aria-label',
    new RegExp(LABELS[id] ?? id),
    { timeout: 15_000 },
  );
  await expect(page.getByTestId('my-tier')).toContainText('občan', { timeout: 20_000 });
  await page.goto(path);
}

test.describe('odznaky', () => {
  test('anonymní identita sbírá odznaky, starý a podvržený kód neprojde, po ověření odznaky zůstanou', async ({
    page,
  }) => {
    await enterWithLink(page, '/app/odznaky/skenovat');
    await expect(page.getByRole('heading', { name: 'Odznaky a výzvy', level: 1 })).toBeVisible();

    await page.getByTestId('sim-badge-old').click();
    await expect(page.getByTestId('error')).toContainText('vypršela', { timeout: 15_000 });

    await page.getByTestId('sim-badge-forged').click();
    await expect(page.getByTestId('error')).toContainText('podvržený', { timeout: 15_000 });

    await page.getByTestId('sim-badge-ok').click();
    await expect(page.getByTestId('badge-got')).toContainText('Byl jsem u toho', {
      timeout: 15_000,
    });
    await expectNoHorizontalScroll(page);

    await page.goto('/app/odznaky');
    await expect(page.getByTestId('badge-list')).toContainText('Byl jsem u toho');
    await page.getByRole('button', { name: /Ukázat na profilu/ }).click();
    await expect(page.getByTestId('badge-list')).toContainText('veřejný', { timeout: 10_000 });

    // The identity stays the same when it gets verified, so the badges stay.
    await verifyByBank(page);
    await page.goto('/app/odznaky');
    await expect(page.getByTestId('badge-list')).toContainText('Byl jsem u toho');
    await expect(page.getByTestId('badge-list').locator('li')).toHaveCount(1);

    await page.getByTestId('xray-button').click();
    await expect(page.getByTestId('xray-panel')).toContainText('Moje odznaky');
    await expect(
      page.getByTestId('xray-panel').getByRole('heading', { name: 'Naoko', exact: true }),
    ).toBeVisible();
  });

  test('kód z obrazovky pořadatele ve druhém okně: čerstvý projde, půlminutový ne', async ({
    page,
    browser,
  }, testInfo) => {
    test.setTimeout(120_000);
    const guest = await newPhone(browser, testInfo.project.use.baseURL);
    try {
      await enterWithLink(page, '/app');
      await asRole(page, 'coach', 'Trenér Honza', '/app/odznaky/poradatel');
      await expect(page.getByTestId('organizer-code')).not.toHaveValue('', { timeout: 15_000 });
      const first = await page.getByTestId('organizer-code').inputValue();

      await enterWithLink(guest, '/app/odznaky/skenovat');
      await guest.getByTestId('badge-code-input').fill(first);
      await guest.getByRole('button', { name: 'Získat odznak' }).click();
      await expect(guest.getByTestId('badge-got')).toContainText('Byl jsem u toho', {
        timeout: 15_000,
      });

      // The same code later: the app says why it is refused.
      await guest.getByTestId('badge-code-input').fill(first);
      await page.waitForTimeout(40_000);
      await guest.getByRole('button', { name: 'Získat odznak' }).click();
      await expect(guest.getByTestId('error')).toContainText('vypršela', { timeout: 10_000 });
      // The screen made a new code in the meantime.
      expect(await page.getByTestId('organizer-code').inputValue()).not.toBe(first);
    } finally {
      await guest.context().close();
    }
  });

  test('berounské hodiny: kredit vznikne až po potvrzení pořadatelem, pak výměna za kartu', async ({
    page,
  }) => {
    test.setTimeout(120_000);
    await enterWithLink(page, '/app');
    await asRole(page, 'coach', 'Trenér Honza', '/app/odznaky/hodiny');
    await page.getByTestId('shift-title').fill('Úklid břehu Berounky');
    await page.getByTestId('shift-create').click();
    await expect(page.getByTestId('shift-list')).toContainText('Úklid břehu Berounky', {
      timeout: 10_000,
    });

    await asRole(page, 'senior', 'Pan Karel', '/app/odznaky/hodiny');
    await expect(page.getByTestId('credit')).toContainText('0 h', { timeout: 10_000 });
    await expect(page.getByTestId('reward-muzeum')).toBeDisabled();
    await page.getByRole('button', { name: 'Hlásím se: Úklid břehu Berounky' }).click();
    await expect(page.getByTestId('shift-list')).toContainText('přihlášený', { timeout: 10_000 });
    // Signing up is not credit.
    await expect(page.getByTestId('credit')).toContainText('0 h');

    await asRole(page, 'coach', 'Trenér Honza', '/app/odznaky/hodiny');
    await page.getByRole('button', { name: /^Potvrdit 3 h/ }).click();
    await expect(page.getByTestId('organizing')).toContainText('potvrzeno', { timeout: 10_000 });

    await asRole(page, 'senior', 'Pan Karel', '/app/odznaky/hodiny');
    await expect(page.getByTestId('credit')).toContainText('3 h', { timeout: 10_000 });
    await page.getByTestId('reward-muzeum').click();
    await expect(page.getByTestId('reward-card')).toContainText(/BH-[A-Z0-9]{4}-[A-Z0-9]{4}/);
    await expect(page.getByTestId('credit')).toContainText('0 h', { timeout: 10_000 });
    await expectNoHorizontalScroll(page);
  });
});

test.describe('kalendář', () => {
  test('„jdu taky“ jednoho kámoše se druhému ukáže bez obnovení stránky', async ({
    page,
    browser,
  }, testInfo) => {
    test.setTimeout(90_000);
    const other = await newPhone(browser, testInfo.project.use.baseURL);
    try {
      await enterWithLink(page, '/app/identita');
      await enterWithLink(other, '/app/identita');
      await verifyByBank(page);
      await verifyByBank(other);

      // Friends: one shows a code, the other scans it, the first confirms.
      await page.goto('/app/identita/kamosi');
      await other.goto('/app/identita/kamosi');
      const code = await page.getByTestId('friend-code').inputValue();
      await other.getByTestId('friend-code-input').fill(code);
      await other.getByRole('button', { name: 'Přidat kámoše' }).click();
      await expect(page.getByTestId('friends-incoming')).toBeVisible({ timeout: 10_000 });
      await page.getByTestId('friends-incoming').getByRole('button', { name: 'Potvrdit' }).click();
      await expect(other.getByTestId('friends-list')).toContainText('Host', { timeout: 10_000 });

      // An event of the first person.
      const title = `Trhy ${Date.now()}`;
      await page.goto('/app/kalendar/nova');
      await page.getByTestId('event-title').fill(title);
      await page.getByTestId('event-create').click();
      await expect(page.getByRole('heading', { name: title })).toBeVisible({ timeout: 10_000 });
      await expect(page.getByTestId('event-source')).toContainText('Zdroj');

      // The second person looks at it and waits.
      await other.goto('/app/kalendar');
      await other.getByRole('link', { name: new RegExp(title) }).click();
      await expect(other.getByTestId('going-panel')).toContainText('Zatím nejde nikdo', {
        timeout: 10_000,
      });

      // The first one taps "Jdu taky".
      await page.getByTestId('going-toggle').click();
      await expect(page.getByTestId('going-toggle')).toHaveText('Už nejdu', { timeout: 10_000 });
      // No reload on the other side: the name appears over the live stream.
      await expect(other.getByTestId('going-friends')).toContainText('Host', { timeout: 10_000 });

      // The calendar file for the phone.
      const download = page.waitForEvent('download');
      await page.getByTestId('ics-download').click();
      expect((await download).suggestedFilename()).toMatch(/\.ics$/);
      await expectNoHorizontalScroll(other);
    } finally {
      await other.context().close();
    }
  });
});

test.describe('spolky', () => {
  test('přihláška dítěte rodičem, přijetí, tréninky, docházka a omluvenka', async ({ page }) => {
    test.setTimeout(120_000);
    await enterWithLink(page, '/app');
    // The child exists first, then the parent (who is its guardian), then the coach.
    await asRole(page, 'teenager', 'Vojta', '/app/spolky');
    await asRole(page, 'coach', 'Trenér Honza', '/app/spolky');
    await page.getByTestId('club-link').filter({ hasText: 'SK Pokusný Beroun' }).click();
    await expect(page.getByRole('heading', { name: 'SK Pokusný Beroun', level: 1 })).toBeVisible();
    await page.getByTestId('training-create').click();
    await expect(page.getByTestId('training-list')).toContainText('Trénink', { timeout: 10_000 });

    await asRole(page, 'parent', 'Maminka Hana', '/app/spolky');
    await page.getByTestId('club-link').filter({ hasText: 'SK Pokusný Beroun' }).click();
    await page
      .getByRole('button', { name: /^Přihlásit:/ })
      .first()
      .click();
    await expect(page.getByTestId('enrollment-state').first()).toContainText('čeká na spolek', {
      timeout: 10_000,
    });
    await expectNoHorizontalScroll(page);

    await asRole(page, 'coach', 'Trenér Honza', '/app/spolky');
    await page.getByTestId('club-link').filter({ hasText: 'SK Pokusný Beroun' }).click();
    await page.getByRole('button', { name: /^Přijmout:/ }).click();
    await expect(page.getByTestId('request-list').locator('li')).toHaveCount(0, {
      timeout: 10_000,
    });
    await page.getByRole('button', { name: 'Docházka' }).first().click();
    await page.getByRole('button', { name: /^Přítomen:/ }).click();
    await expect(page.getByTestId('attendance-state').first()).toContainText('přítomen', {
      timeout: 10_000,
    });

    await asRole(page, 'parent', 'Maminka Hana', '/app/spolky');
    await page.getByTestId('club-link').filter({ hasText: 'SK Pokusný Beroun' }).click();
    await expect(page.getByTestId('enrollment-state').first()).toContainText('přijato', {
      timeout: 10_000,
    });
    await page.getByRole('button', { name: 'Omluvit' }).first().click();
    await page.getByRole('button', { name: /^Omluvit:/ }).click();
    await expect(page.getByTestId('attendance-state').first()).toContainText('omluven', {
      timeout: 10_000,
    });

    // A stranger sees neither the application nor the attendance of the child.
    await asRole(page, 'senior', 'Pan Karel', '/app/spolky');
    await page.getByTestId('club-link').filter({ hasText: 'SK Pokusný Beroun' }).click();
    await page.getByRole('button', { name: 'Omluvit' }).first().click();
    await expect(page.getByTestId('attendance-list')).toHaveCount(0);
    await expect(page.getByTestId('request-list')).toHaveCount(0);
    await page.getByTestId('xray-button').click();
    await expect(page.getByTestId('xray-panel')).toContainText('Prostor spolku');
  });
});
