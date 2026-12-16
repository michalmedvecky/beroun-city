import { expect, test, type Browser, type Page } from '@playwright/test';
import { enterWithLink, expectNoHorizontalScroll } from './helpers';

/** A 2 x 2 pixel PNG, enough for an upload. */
const PNG = Buffer.from(
  'iVBORw0KGgoAAAANSUhEUgAAAAIAAAACCAYAAABytg0kAAAAFElEQVR4nGP8z8Dwn4GBgYGJAQoAHhgCAh6X4CYAAAAASUVORK5CYII=',
  'base64',
);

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

async function switchRole(page: Page, id: string) {
  await page.getByTestId('role-switcher').click();
  await page.getByTestId(`role-${id}`).click();
}

/** Opens the feed as a character of the switcher, ready to write. */
async function feedAs(page: Page, role: string) {
  await enterWithLink(page, '/app/deni');
  await switchRole(page, role);
  await expect(page.getByTestId('new-post')).toBeEnabled({ timeout: 20_000 });
}

async function writePost(
  page: Page,
  text: string,
  options: { place?: string; story?: boolean; file?: boolean } = {},
) {
  await page.getByTestId('new-post').click();
  const composer = page.getByTestId('composer');
  if (options.story) await composer.getByLabel('Příběh na 24 hodin').check();
  await composer.getByTestId('composer-text').fill(text);
  if (options.place) {
    await composer.getByTestId('composer-place').selectOption({ label: options.place });
  }
  if (options.file) {
    await composer
      .getByTestId('composer-file')
      .setInputFiles({ name: 'foto.png', mimeType: 'image/png', buffer: PNG });
  }
  return composer;
}

const CLUB = 'SK Pokusný Beroun';

test.describe('Dění', () => {
  test('příspěvek s fotkou a expirací, konec feedu, rentgen a smazání', async ({ page }) => {
    const text = `Fotka z mostu ${Date.now()}`;
    await feedAs(page, 'senior');
    const composer = await writePost(page, text, { file: true });
    await composer.getByLabel('Popis pro lidi, kteří nevidí').fill('Maličký čtverec');
    await composer.getByTestId('composer-expiry').selectOption({ label: 'za týden' });
    await expect(composer.getByTestId('friends-only-note')).toContainText('filtr, ne soukromí');
    await composer.getByTestId('composer-submit').click();

    const post = page.getByTestId('post').filter({ hasText: text });
    await expect(post).toBeVisible({ timeout: 10_000 });
    await expect(post.getByTestId('expiry')).toContainText('Zmizí za 7 dní');
    const image = post.getByRole('img', { name: 'Maličký čtverec' });
    await expect(image).toBeVisible();
    await expect.poll(() => image.evaluate((el: HTMLImageElement) => el.naturalWidth)).toBe(2);
    await expect(post.getByTestId('why')).toHaveCount(0);
    await post.getByRole('button', { name: 'Proč to vidím' }).click();
    await expect(post.getByTestId('why')).toContainText('Je to tvůj příspěvek');
    await expect(page.getByTestId('feed-end')).toContainText('To je všechno');

    await page.getByTestId('xray-button').click();
    const panel = page.getByTestId('xray-panel');
    await expect(panel).toContainText('city.beroun.feed.post');
    await expect(panel.getByRole('heading', { name: 'Naoko', exact: true })).toBeVisible();
    await page.keyboard.press('Escape');

    await expectNoHorizontalScroll(page);
    await post.getByRole('button', { name: 'Smazat' }).click();
    await expect(page.getByTestId('post').filter({ hasText: text })).toHaveCount(0, {
      timeout: 10_000,
    });
  });

  test('anonymní identita čte, ale nepíše, a rozhraní řekne proč', async ({ page }) => {
    await enterWithLink(page, '/app/deni');
    await expect(page.getByTestId('anon-note')).toContainText('číst, ale ne psát', {
      timeout: 15_000,
    });
    await expect(page.getByTestId('new-post')).toBeDisabled();
    await expect(page.getByTestId('feed-screen')).toBeVisible();
  });

  test('příspěvek z jednoho telefonu se do dvou vteřin objeví na druhém', async ({
    page,
    browser,
    baseURL,
  }) => {
    const reader = await newPhone(browser, baseURL);
    try {
      await enterWithLink(reader, '/app/deni');
      await expect(reader.getByTestId('feed-screen')).toBeVisible();
      await feedAs(page, 'coach');
      const text = `Trénink ve čtvrtek ${Date.now()}`;
      const composer = await writePost(page, text, { place: CLUB });
      await composer.getByTestId('composer-submit').click();
      await expect(page.getByTestId('post').filter({ hasText: text })).toBeVisible();
      await expect(reader.getByTestId('post').filter({ hasText: text })).toBeVisible({
        timeout: 2_000,
      });
    } finally {
      await reader.context().close();
    }
  });

  test('vypnutí zdroje hned změní feed i příběhy a „proč to vidím“ mu odpovídá', async ({
    page,
    browser,
    baseURL,
  }) => {
    const reader = await newPhone(browser, baseURL);
    try {
      await feedAs(page, 'coach');
      const text = `Nábor nových dětí ${Date.now()}`;
      let composer = await writePost(page, text, { place: CLUB });
      await composer.getByTestId('composer-submit').click();
      await expect(page.getByTestId('post').filter({ hasText: text })).toBeVisible();
      const storyText = `Příběh z hřiště ${Date.now()}`;
      composer = await writePost(page, storyText, { place: CLUB, story: true });
      await composer.getByTestId('composer-submit').click();

      await enterWithLink(reader, '/app/deni');
      const post = reader.getByTestId('post').filter({ hasText: text });
      await expect(post).toBeVisible({ timeout: 15_000 });
      await post.getByRole('button', { name: 'Proč to vidím' }).click();
      await expect(post.getByTestId('why')).toContainText('spolky');
      await expect(post.getByTestId('why')).toContainText(CLUB);
      await expect(reader.getByTestId('story-circle').filter({ hasText: CLUB })).toBeVisible();

      await reader.getByTestId('open-sources').click();
      await reader.getByRole('switch', { name: /Spolky a oddíly/ }).click();
      await reader.keyboard.press('Escape');
      await expect(post).toHaveCount(0);
      await expect(reader.getByTestId('story-circle').filter({ hasText: CLUB })).toHaveCount(0);

      // The recipe is a public record: another reload of the same phone keeps it.
      await expect
        .poll(
          async () => {
            const res = await reader.request.get('/api/records?type=city.beroun.feed.recipe');
            return ((await res.json()) as { items: unknown[] }).items.length;
          },
          { timeout: 10_000 },
        )
        .toBeGreaterThan(0);
      await reader.reload();
      await expect(reader.getByTestId('feed-screen')).toBeVisible();
      await expect(reader.getByTestId('post').filter({ hasText: text })).toHaveCount(0);
      await reader.getByTestId('open-sources').click();
      await expect(reader.getByRole('switch', { name: /Spolky a oddíly/ })).toHaveAttribute(
        'aria-checked',
        'false',
      );
    } finally {
      await reader.context().close();
    }
  });

  test('řazení: co končí nejdřív', async ({ page }) => {
    await feedAs(page, 'senior');
    const late = `Pozdní ${Date.now()}`;
    const soon = `Brzy ${Date.now()}`;
    let composer = await writePost(page, late);
    await composer.getByTestId('composer-expiry').selectOption({ label: 'za rok' });
    await composer.getByTestId('composer-submit').click();
    await expect(page.getByTestId('post').filter({ hasText: late })).toBeVisible();
    composer = await writePost(page, soon);
    await composer.getByTestId('composer-expiry').selectOption({ label: 'za 1 den' });
    await composer.getByTestId('composer-submit').click();
    await expect(page.getByTestId('post').filter({ hasText: soon })).toBeVisible();

    const order = async () => {
      const texts = await page.getByTestId('post').allInnerTexts();
      return [texts.findIndex((t) => t.includes(late)), texts.findIndex((t) => t.includes(soon))];
    };
    const [lateNewest, soonNewest] = await order();
    expect(soonNewest).toBeLessThan(lateNewest as number);
    await page.getByTestId('open-sources').click();
    await page.getByLabel('Co končí nejdřív').check();
    await page.keyboard.press('Escape');
    await expect.poll(async () => (await order()).join()).toBe((await order()).join());
    const [lateEnd, soonEnd] = await order();
    expect(soonEnd).toBeLessThan(lateEnd as number);
  });

  test('označený příspěvek je schovaný za upozornění, jde rozbalit a autor se odvolá', async ({
    page,
    browser,
    baseURL,
  }) => {
    const reader = await newPhone(browser, baseURL);
    try {
      await feedAs(page, 'coach');
      const text = `Ten rozhodčí je debil ${Date.now()}`;
      const composer = await writePost(page, text, { place: CLUB });
      await composer.getByTestId('composer-submit').click();

      await enterWithLink(reader, '/app/deni');
      const notice = reader
        .getByTestId('post')
        .filter({ has: reader.getByText('Tenhle příspěvek má upozornění: urážka.') });
      await expect(notice.first()).toBeVisible({ timeout: 15_000 });
      await expect(reader.getByText(text)).toHaveCount(0);
      await expect(notice.first()).toContainText('Důvod:');
      await notice.first().getByRole('button', { name: 'Přesto zobrazit' }).click();
      await expect(reader.getByText(text)).toBeVisible();

      // The author sees the label and can appeal; nothing was deleted.
      const mine = page.getByTestId('post').filter({ hasText: text });
      await expect(mine.getByText('Tvůj příspěvek má štítek: urážka.')).toBeVisible({
        timeout: 15_000,
      });
      await mine.getByRole('button', { name: 'Odvolat se' }).click();
      await mine.getByLabel('Proč je štítek podle tebe omyl?').fill('Byl to žert mezi kluky.');
      await mine.getByRole('button', { name: 'Odeslat odvolání' }).click();
      await expect(mine.getByText('Odvolání je odeslané')).toBeVisible({ timeout: 10_000 });
    } finally {
      await reader.context().close();
    }
  });

  test('příběhy: kolečka, celá obrazovka, samy se přepínají', async ({
    page,
    browser,
    baseURL,
  }) => {
    const reader = await newPhone(browser, baseURL);
    try {
      await feedAs(page, 'coach');
      const first = `První ${Date.now()}`;
      const second = `Druhý ${Date.now()}`;
      for (const text of [first, second]) {
        const composer = await writePost(page, text, { place: CLUB, story: true });
        await composer.getByTestId('composer-submit').click();
        await expect(page.getByRole('status').filter({ hasText: 'Příběh je venku' })).toBeVisible();
        await page.waitForTimeout(150);
      }
      await enterWithLink(reader, '/app/deni');
      const circle = reader.getByTestId('story-circle').filter({ hasText: CLUB });
      await expect(circle).toBeVisible({ timeout: 15_000 });
      await circle.click();
      const slide = reader.getByTestId('story-slide');
      await expect(slide).toBeVisible();
      await expectNoHorizontalScroll(reader);
      // It moves on by itself after a few seconds (the counter goes from 1 to 2).
      await expect(slide).toContainText('1 z ');
      await expect(slide).toContainText('2 z ', { timeout: 9_000 });
      // Tapping through all of them shows both of ours and then closes the viewer.
      const seen = new Set<string>();
      for (let i = 0; i < 60 && (await reader.getByTestId('story-viewer').count()); i++) {
        seen.add(await slide.innerText().catch(() => ''));
        if (!(await reader.getByTestId('story-next').count())) break;
        await reader.getByTestId('story-next').click();
        await reader.waitForTimeout(50);
      }
      const all = [...seen].join('\n');
      expect(all).toContain(first);
      expect(all).toContain(second);
      await expect(reader.getByTestId('story-viewer')).toHaveCount(0);
    } finally {
      await reader.context().close();
    }
  });

  test('propojit účet naoko a převzít příspěvek s #brana s uvedením původu', async ({ page }) => {
    await feedAs(page, 'senior');
    await page.getByTestId('open-connect').click();
    await expect(page.getByTestId('connect')).toContainText('Je to naoko');
    await page.getByTestId('connect-go').click();
    await expect(page.getByTestId('connect-state')).toContainText('naoko');
    await page.getByTestId('connect-take').click();
    const post = page.getByTestId('post').filter({ hasText: '#brana' }).first();
    await expect(post).toBeVisible({ timeout: 10_000 });
    await expect(post).toContainText('Původ:');
    await expect(post).toContainText('Instagram');
  });

  test('dětský účet: recept zamkl rodič a označené příspěvky se mu nezobrazí', async ({ page }) => {
    await enterWithLink(page, '/app/identita/overeni/rodic');
    await page.getByRole('button', { name: 'Potvrdit jako rodič' }).click();
    await expect(page.getByTestId('verify-done')).toContainText('dětský účet', { timeout: 15_000 });
    await switchRole(page, 'parent');
    await page.goto('/app/identita/deti');
    const card = page.getByTestId('child-card');
    await expect(card).toBeVisible({ timeout: 15_000 });
    await card.getByTestId('save-recipe').click();
    await expect(page.getByRole('status').filter({ hasText: 'Recept je podepsaný' })).toBeVisible();

    await switchRole(page, 'coach');
    await page.goto('/app/deni');
    await expect(page.getByTestId('new-post')).toBeEnabled({ timeout: 20_000 });
    const clean = `Nábor ${Date.now()}`;
    const rude = `Nebudu ti nic říkat, idiote ${Date.now()}`;
    for (const text of [clean, rude]) {
      const composer = await writePost(page, text, { place: CLUB });
      await composer.getByTestId('composer-submit').click();
      await expect(page.getByTestId('post').filter({ hasText: text })).toBeVisible();
    }
    await expect(
      page.getByTestId('post').filter({ hasText: rude }).getByText('Tvůj příspěvek má štítek'),
    ).toBeVisible({ timeout: 15_000 });

    await switchRole(page, 'own');
    await page.goto('/app/deni');
    await expect(page.getByTestId('post').filter({ hasText: clean })).toBeVisible({
      timeout: 20_000,
    });
    await expect(page.getByText(rude)).toHaveCount(0);
    await expect(page.getByText('Tenhle příspěvek má upozornění')).toHaveCount(0);

    await page.getByTestId('open-sources').click();
    const sources = page.getByTestId('sources');
    await expect(sources.getByTestId('recipe-locked')).toContainText('zamkl rodič');
    await expect(sources.getByRole('switch', { name: /Spolky a oddíly/ })).toBeDisabled();
    await expect(sources.getByRole('switch', { name: /Podniky/ })).toBeDisabled();
    await expect(sources.getByRole('switch', { name: /Podniky/ })).toHaveAttribute(
      'aria-checked',
      'false',
    );
  });

  test('oba vzhledy fungují na 360 px', async ({ page }) => {
    await feedAs(page, 'senior');
    const text = `Vzhledy ${Date.now()}`;
    const composer = await writePost(page, text, { file: true });
    await composer.getByTestId('composer-submit').click();
    await expect(page.getByTestId('post').filter({ hasText: text })).toBeVisible();
    for (const theme of ['classic', 'visual']) {
      await page.evaluate((t) => localStorage.setItem('beroun.theme', t), theme);
      await page.reload();
      await expect(page.getByTestId('post').filter({ hasText: text })).toBeVisible({
        timeout: 15_000,
      });
      await expect(page.locator('html')).toHaveAttribute('data-theme', theme);
      await expectNoHorizontalScroll(page);
    }
  });
});
