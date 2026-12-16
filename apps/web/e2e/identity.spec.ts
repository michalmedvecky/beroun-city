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
  });
  return context.newPage();
}

/** The fast way to a verified identity: bank, then the tier that came out. */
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

async function ownIdentityNumber(page: Page): Promise<string> {
  await page.goto('/app/identita');
  const text = await page.locator('p', { hasText: 'Číslo identity:' }).first().innerText();
  return text.replace('Číslo identity:', '').trim();
}

test.describe('identita', () => {
  test('první otevření: hned jsi někým, anonymním, bez formuláře', async ({ page }) => {
    await enterWithLink(page, '/app/identita');
    await expect(page.getByRole('heading', { name: 'Já a ověření', level: 1 })).toBeVisible();
    await expect(page.getByTestId('my-tier')).toContainText('anonymní', { timeout: 10_000 });
    await expect(page.getByText(/did:demo:[0-9a-f]{32}/)).toBeVisible({ timeout: 10_000 });
    await expectNoHorizontalScroll(page);
    // Every screen of the identity feature has an x-ray that says what is naoko.
    await page.getByTestId('xray-button').click();
    await expect(page.getByTestId('xray-panel')).toContainText('Rentgen: Já a ověření');
    await expect(
      page.getByTestId('xray-panel').getByRole('heading', { name: 'Naoko', exact: true }),
    ).toBeVisible();
  });

  test('přepínač rolí přepne identitu a vlastní se neztratí', async ({ page }) => {
    await enterWithLink(page, '/app/identita');
    await expect(page.getByTestId('my-tier')).toContainText('anonymní', { timeout: 10_000 });
    const own = await ownIdentityNumber(page);

    await switchRole(page, 'clerk');
    await expect(page.getByTestId('role-switcher')).toHaveAttribute('aria-label', /Úřednice/);
    await expect(page.getByTestId('my-tier')).toContainText('občan', { timeout: 15_000 });
    await expect(page.getByRole('heading', { name: 'Úřednice Marie' })).toBeVisible();
    const clerk = await ownIdentityNumber(page);
    expect(clerk).not.toBe(own);

    await switchRole(page, 'own');
    await expect(page.getByTestId('my-tier')).toContainText('anonymní', { timeout: 15_000 });
    expect(await ownIdentityNumber(page)).toBe(own);

    await switchRole(page, 'teenager');
    await expect(page.getByRole('heading', { name: 'Vojta ze skateparku' })).toBeVisible({
      timeout: 15_000,
    });
    await expect(page.getByTestId('my-tier')).toContainText('občan');
    await expect(page.getByText('Máš dětský účet')).toBeVisible();
  });

  test('všechny postavy z přepínače jsou skutečné identity se svým stupněm', async ({ page }) => {
    await enterWithLink(page, '/app/identita');
    const expected: [string, string, string][] = [
      ['teenager', 'Vojta ze skateparku', 'občan'],
      ['parent', 'Maminka Hana', 'občan'],
      ['senior', 'Pan Karel z Plzeňky', 'občan'],
      ['tourist', 'Turistka Anna', 'návštěvník'],
      ['clerk', 'Úřednice Marie', 'občan'],
      ['coach', 'Trenér Honza', 'občan'],
      ['business', 'Pekař Tomáš', 'bydlí v Berouně'],
    ];
    for (const [id, nickname, tier] of expected) {
      await switchRole(page, id);
      await expect(page.getByRole('heading', { name: nickname })).toBeVisible({ timeout: 15_000 });
      await expect(page.getByTestId('my-tier')).toContainText(tier);
    }
  });

  test('ověření bankou otevře psaní a každý krok má rentgen', async ({ page }) => {
    await enterWithLink(page, '/app/identita/kamosi');
    await expect(page.getByTestId('my-tier')).toHaveCount(0);
    await expect(page.getByText('Jako anonymní identita kámoše přidat nemůžeš')).toBeVisible();
    // The server refuses a friend from an anonymous identity and says why.
    await page.getByTestId('sim-scan').click();
    await expect(page.getByTestId('error')).toContainText('potřebuješ stupeň', { timeout: 10_000 });

    await verifyByBank(page, 'návštěvník');
    await page.getByTestId('xray-button').click();
    await expect(page.getByTestId('xray-panel')).toContainText(
      'Ověření bankou nebo státní identitou',
    );
    await expect(page.getByTestId('xray-panel')).toContainText(
      'banka a státní identita jsou kulisy',
    );
    await page.getByRole('button', { name: 'Zavřít rentgen' }).click();

    await page.goto('/app/identita/kamosi');
    await page.getByTestId('sim-persona').selectOption('senior');
    await page.getByTestId('sim-scan').click();
    await expect(page.getByTestId('friends-list')).toContainText('Pan Karel z Plzeňky', {
      timeout: 15_000,
    });
  });

  test('ověření na úřadě: kód z přepážky potvrdí úřednice z odboru', async ({ page }) => {
    await enterWithLink(page, '/app/identita/overeni/urad');
    const code = await page.getByTestId('office-code').inputValue();
    expect(code.split('.')).toHaveLength(3);

    // A stranger without a seat in the office cannot confirm.
    await switchRole(page, 'tourist');
    await page.goto('/app/identita/potvrdit');
    await page.getByTestId('confirm-code-input').fill(code);
    await page.getByRole('button', { name: 'Ukázat, o co jde' }).click();
    await page.getByLabel(/Zkontroloval/).check();
    await page.getByTestId('confirm-office').click();
    await expect(page.getByTestId('error')).toContainText('člen úřadu', { timeout: 10_000 });

    // The clerk of the Transport Department can.
    await switchRole(page, 'clerk');
    await page.goto('/app/identita/potvrdit');
    await page.getByTestId('confirm-code-input').fill(code);
    await page.getByRole('button', { name: 'Ukázat, o co jde' }).click();
    await page.getByLabel(/Zkontroloval/).check();
    await page.getByTestId('confirm-office').click();
    await expect(page.getByTestId('confirm-done')).toContainText('je potvrzený', {
      timeout: 10_000,
    });

    await switchRole(page, 'own');
    await page.goto('/app/identita');
    await expect(page.getByTestId('my-tier')).toContainText('bydlí v Berouně', { timeout: 15_000 });
  });

  test('dítě s rodičem: rodič potvrdí dítě a nastaví, co smí', async ({ page }) => {
    await enterWithLink(page, '/app/identita/overeni/rodic');
    await page.getByRole('button', { name: 'Potvrdit jako rodič' }).click();
    await expect(page.getByTestId('verify-done')).toContainText('dětský účet', { timeout: 15_000 });

    await switchRole(page, 'parent');
    await page.goto('/app/identita/deti');
    const card = page.getByTestId('child-card');
    await expect(card).toBeVisible({ timeout: 15_000 });
    await card.getByLabel('Dítě smí reagovat na nabídky').check();
    await card.getByTestId('save-settings').click();
    await expect(
      page.getByRole('status').filter({ hasText: 'Nastavení je uložené' }),
    ).toBeVisible();
    await card.getByTestId('save-recipe').click();
    await expect(page.getByRole('status').filter({ hasText: 'Recept je podepsaný' })).toBeVisible();

    await switchRole(page, 'own');
    await page.goto('/app/identita/deti');
    const mine = page.getByTestId('my-guardian-settings');
    await expect(mine).toContainText('Reakce na nabídky: smíš', { timeout: 15_000 });
  });

  test('kámoši ve dvou oknech: sken kódu, potvrzení, podvržený a prošlý kód', async ({
    page,
    browser,
  }, testInfo) => {
    const other = await newPhone(browser, testInfo.project.use.baseURL);
    try {
      await enterWithLink(page, '/app/identita');
      await enterWithLink(other, '/app/identita');
      await verifyByBank(page);
      await verifyByBank(other);

      await page.goto('/app/identita/kamosi');
      await other.goto('/app/identita/kamosi');
      const code = await page.getByTestId('friend-code').inputValue();

      // A tampered code: the signature no longer fits.
      const [payload, signature, key] = code.split('.');
      const tampered = `${payload}.${(signature ?? '').replace(/^./, (c) => (c === 'A' ? 'B' : 'A'))}.${key}`;
      await other.getByTestId('friend-code-input').fill(tampered);
      await other.getByRole('button', { name: 'Přidat kámoše' }).click();
      await expect(other.getByTestId('error')).toContainText('Podpis kódu nesedí');

      // A forged code made for a stranger's identity and signed with the forger's own key.
      await other.getByTestId('sim-forged').click();
      await expect(other.getByTestId('error')).toContainText('podvržený');
      await other.getByTestId('sim-expired').click();
      await expect(other.getByTestId('error')).toContainText('vypršela');

      // The real code works, and the friendship is complete once both wrote it.
      await other.getByTestId('friend-code-input').fill(code);
      await other.getByRole('button', { name: 'Přidat kámoše' }).click();
      await expect(other.getByTestId('friends-outgoing')).toBeVisible({ timeout: 10_000 });
      await expect(page.getByTestId('friends-incoming')).toBeVisible({ timeout: 5_000 });
      await page.getByTestId('friends-incoming').getByRole('button', { name: 'Potvrdit' }).click();
      await expect(page.getByTestId('friends-list')).toContainText('Host', { timeout: 10_000 });
      await expect(other.getByTestId('friends-list')).toContainText('Host', { timeout: 10_000 });
      await expectNoHorizontalScroll(page);
    } finally {
      await other.context().close();
    }
  });

  test('revokace: zamčený klíč nové záznamy neprojdou, staré zůstanou', async ({ page }) => {
    await enterWithLink(page, '/app/identita/profil');
    await verifyByBank(page);
    await page.goto('/app/identita/profil');
    await page.getByLabel('Přezdívka').fill('Liška před zamčením');
    await page.getByRole('button', { name: 'Uložit profil' }).click();
    await expect(page.getByRole('status').filter({ hasText: 'Profil je uložený' })).toBeVisible();

    const identityId = await ownIdentityNumber(page);
    await page.goto('/app/identita/zarizeni');
    await page.getByTestId('link-simulate').click();
    await expect(page.getByTestId('key-list').locator('li')).toHaveCount(2, { timeout: 10_000 });
    const mine = page.getByTestId('key-list').locator('li', { hasText: 'toto zařízení' });
    await mine.getByRole('button', { name: 'Zamknout' }).click();
    await mine.getByRole('button', { name: 'Opravdu zamknout' }).click();
    await expect(mine).toContainText('zamčený', { timeout: 10_000 });

    // The next record signed by the locked key is refused with a readable reason.
    await page.goto('/app/identita/profil');
    await page.getByLabel('Přezdívka').fill('Po zamčení');
    await page.getByRole('button', { name: 'Uložit profil' }).click();
    await expect(page.getByTestId('error')).toContainText('zamčený', { timeout: 10_000 });

    // What the key signed before the lock is still shown.
    const old = await page.request.get(
      `/api/records?type=city.beroun.actor.identity&author=${encodeURIComponent(identityId)}`,
    );
    const nicknames = (
      (await old.json()) as { items: { record: { body: { nickname: string } } }[] }
    ).items.map((item) => item.record.body.nickname);
    expect(nicknames).toContain('Liška před zamčením');
    expect(nicknames).not.toContain('Po zamčení');
  });

  test('ztráta mobilu: obnova přes banku vrátí identitu a starý klíč dostane revokaci', async ({
    page,
  }) => {
    await enterWithLink(page, '/app/identita/profil');
    await verifyByBank(page);
    await page.goto('/app/identita/profil');
    const nickname = `Obnova ${Date.now()}`;
    await page.getByLabel('Přezdívka').fill(nickname);
    await page.getByRole('button', { name: 'Uložit profil' }).click();
    await expect(page.getByRole('status').filter({ hasText: 'Profil je uložený' })).toBeVisible();
    const before = await ownIdentityNumber(page);

    await page.goto('/app/identita/obnova');
    await page.getByTestId('recovery-nickname').fill(nickname);
    await page.getByRole('button', { name: 'Najít' }).click();
    await page.getByTestId('recovery-candidates').getByRole('button').first().click();
    await page.getByRole('radio', { name: /Přes banku/ }).check();
    await page.getByTestId('recovery-start').click();
    await page.getByRole('button', { name: /Pokračovat do/ }).click();
    await page.getByRole('button', { name: 'Přihlásit se (naoko)' }).click();
    await page.getByRole('button', { name: /Souhlasím a vracím se/ }).click();
    await expect(page.getByTestId('recovery-done')).toBeVisible({ timeout: 15_000 });

    expect(await ownIdentityNumber(page)).toBe(before);
    await page.goto('/app/identita/zarizeni');
    await expect(page.getByTestId('key-list').locator('li')).toHaveCount(2, { timeout: 10_000 });
    await expect(page.getByTestId('key-list').locator('li', { hasText: 'zamčený' })).toHaveCount(1);
    await expect(
      page.getByTestId('key-list').locator('li', { hasText: 'toto zařízení' }),
    ).not.toContainText('zamčený');
    // The new key works.
    await page.goto('/app/identita/profil');
    await page.getByRole('button', { name: 'Uložit profil' }).click();
    await expect(page.getByRole('status').filter({ hasText: 'Profil je uložený' })).toBeVisible();
  });

  test('ztráta mobilu: tři kámoši, čekací lhůta a její přeskočení', async ({ page }) => {
    await enterWithLink(page, '/app/identita/profil');
    await verifyByBank(page, 'návštěvník');
    await page.goto('/app/identita/profil');
    const nickname = `Kámošská obnova ${Date.now()}`;
    await page.getByLabel('Přezdívka').fill(nickname);
    await page.getByRole('button', { name: 'Uložit profil' }).click();
    await expect(page.getByRole('status').filter({ hasText: 'Profil je uložený' })).toBeVisible();

    await page.goto('/app/identita/kamosi');
    for (const persona of ['senior', 'tourist', 'coach']) {
      await page.getByTestId('sim-persona').selectOption(persona);
      await page.getByTestId('sim-scan').click();
      await expect(page.getByTestId('friends-list')).toContainText(
        persona === 'senior' ? 'Pan Karel' : persona === 'tourist' ? 'Turistka' : 'Trenér',
        { timeout: 15_000 },
      );
    }

    await page.goto('/app/identita/obnova');
    await page.getByTestId('recovery-nickname').fill(nickname);
    await page.getByRole('button', { name: 'Najít' }).click();
    await page.getByTestId('recovery-candidates').getByRole('button').first().click();
    await page.getByRole('radio', { name: /tři kámoše/ }).check();
    await page.getByTestId('recovery-start').click();
    await expect(page.getByTestId('recovery-status')).toContainText('Potvrdili 0 z 3');
    await page.getByTestId('recovery-sim-friends').click();
    await expect(page.getByTestId('recovery-status')).toContainText('Čekací lhůta', {
      timeout: 10_000,
    });
    await page.getByTestId('recovery-skip').click();
    await expect(page.getByTestId('recovery-done')).toBeVisible({ timeout: 15_000 });
  });

  test('instituce: správce přidá člena a odebraný člen o členství přijde', async ({ page }) => {
    await enterWithLink(page, '/app/identita/instituce');
    await verifyByBank(page);
    await page.goto('/app/identita/instituce');
    await page.getByLabel('Název').fill('Spolek zahrádkářů (ukázka)');
    await page.getByTestId('institution-create').click();
    const detail = page.getByTestId('institution-detail');
    await expect(detail).toContainText('Spolek zahrádkářů', { timeout: 10_000 });
    await expect(detail).toContainText('správce');

    await detail.getByTestId('member-sim').selectOption('tourist');
    await detail.getByTestId('member-sim-add').click();
    await expect(detail.getByTestId('member-list')).toContainText('Turistka Anna', {
      timeout: 10_000,
    });

    await switchRole(page, 'tourist');
    await page.goto('/app/identita/instituce');
    await page
      .getByTestId('institution-list')
      .getByRole('button', { name: /Spolek zahrádkářů/ })
      .click();
    await expect(page.getByTestId('institution-detail')).toContainText('Moje role: člen', {
      timeout: 10_000,
    });

    await switchRole(page, 'own');
    await page.goto('/app/identita/instituce');
    await page
      .getByTestId('institution-list')
      .getByRole('button', { name: /Spolek zahrádkářů/ })
      .click();
    const again = page.getByTestId('institution-detail');
    await again
      .getByRole('listitem')
      .filter({ hasText: 'Turistka Anna' })
      .getByRole('button', { name: 'Odebrat' })
      .click();
    await expect(again.getByTestId('member-list')).not.toContainText('Turistka Anna', {
      timeout: 10_000,
    });

    await switchRole(page, 'tourist');
    await page.goto('/app/identita/instituce');
    await page
      .getByTestId('institution-list')
      .getByRole('button', { name: /Spolek zahrádkářů/ })
      .click();
    await expect(page.getByTestId('institution-detail')).toContainText('nejsem člen', {
      timeout: 10_000,
    });
  });

  test('federace: občan Berouna je v Králově Dvoře návštěvník', async ({ page }) => {
    await enterWithLink(page, '/app/identita/overeni/banka');
    await verifyByBank(page);
    await page.goto('/app/identita');
    await expect(page.getByTestId('my-tier')).toContainText('občan');
    await page.getByTestId('instance-switcher').click();
    await page.getByRole('button', { name: /Králův Dvůr/ }).click();
    await expect(page.getByTestId('my-tier')).toContainText('návštěvník', { timeout: 10_000 });
    await expect(page.getByTestId('recognition-note')).toContainText('uznané město');
  });
});
