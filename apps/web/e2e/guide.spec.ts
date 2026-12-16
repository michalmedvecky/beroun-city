import { expect, test } from '@playwright/test';
import { enterWithLink, expectNoHorizontalScroll } from './helpers';

// The photos live on a host this test does not reach; the guide must cope with that.
test.beforeEach(async ({ page }) => {
  await page.route('https://upload.wikimedia.org/**', (route) => route.abort());
});

test('volba skupiny přeskládá úvod a nabídne jiné výlety, bez registrace', async ({ page }) => {
  await enterWithLink(page, '/pruvodce');
  await expect(page.getByRole('heading', { name: 'Kam na Berounsko?', level: 1 })).toBeVisible();
  await expectNoHorizontalScroll(page);

  await page.getByTestId('group-families').click();
  await expect(page.getByTestId('guide-hero')).toContainText('Rodiny s dětmi');
  const familyTrips = await page.getByTestId('trip-list').innerText();
  expect(familyTrips).toContain('Jeskyně a kopec u Koněprus');
  expect(familyTrips).toContain('Den v Berouně s dětmi');

  await page.getByTestId('group-train').click();
  await expect(page.getByTestId('guide-hero')).toContainText('Vlakem z Prahy');
  const trainTrips = await page.getByTestId('trip-list').innerText();
  expect(trainTrips).toContain('Karlštejn z Prahy za půl dne');
  expect(trainTrips).not.toContain('Jeskyně a kopec u Koněprus');

  // Nobody asks for an account.
  await expect(page.getByLabel(/e-?mail|heslo|password/i)).toHaveCount(0);
  await expect(page.getByText(/registr|přihlásit se|sign up/i)).toHaveCount(0);
});

test('všech 45 míst je v seznamu i na mapě a mapa se vrátí k prázdnému pozadí', async ({
  page,
}) => {
  await enterWithLink(page, '/pruvodce/mista');
  await expect(page.getByTestId('place-card')).toHaveCount(45);
  await page.getByRole('searchbox').fill('karlstejn');
  await expect(page.getByTestId('place-card').first()).toContainText('Hrad Karlštejn');

  await page.goto('/pruvodce/mapa');
  await expect(page.getByTestId('guide-map')).toHaveAttribute('data-pins', '45');
  await expect(page.getByTestId('map')).toBeVisible();
  await expect(page.getByTestId('map-list').getByTestId('place-card')).toHaveCount(45);
  // Layers: switching one off removes its pins.
  await page.getByTestId('layer-transport').click();
  const left = Number(await page.getByTestId('guide-map').getAttribute('data-pins'));
  expect(left).toBeLessThan(45);
  await expectNoHorizontalScroll(page);
});

test('detail místa: autor a licence u fotky, ilustrace bez fotky, poblíž, medvěd', async ({
  page,
}) => {
  await enterWithLink(page, '/pruvodce/misto/karlstejn-hrad');
  await expect(page.getByTestId('place-title')).toHaveText('Hrad Karlštejn');
  const credit = page.getByTestId('photo-credit').first();
  await expect(credit).toContainText('Foto:');
  await expect(credit).toContainText('CC');
  await expect(credit.getByRole('link', { name: 'Wikimedia Commons' })).toHaveAttribute(
    'href',
    /^https:\/\/commons\.wikimedia\.org\/wiki\/File:/,
  );
  await expect(page.getByTestId('get-there')).toContainText('Karlštejn');
  // Without imported timetables: a link to a connection search, no crash.
  await expect(page.getByRole('link', { name: /Vyhledat spojení/ })).toBeVisible();
  await page.getByRole('button', { name: /Zeptej se Medvěda/ }).click();
  await expect(page.getByText('Medvěd tu ještě není')).toBeVisible();

  await page.goto('/pruvodce/misto/aquapark-laguna');
  await expect(page.getByTestId('place-photos').getByTestId('place-illustration')).toBeVisible();
  await expect(page.getByTestId('photo-credit')).toHaveCount(0);
});

test('přepnutí jazyka na angličtinu a zpět', async ({ page }) => {
  await enterWithLink(page, '/pruvodce');
  await page.getByRole('button', { name: 'EN', exact: true }).click();
  await expect(
    page.getByRole('heading', { name: 'Where to in the Beroun district?', level: 1 }),
  ).toBeVisible();
  await expect(page.locator('html')).toHaveAttribute('lang', 'en');
  await expect(page.getByRole('button', { name: 'DE', exact: true })).toBeDisabled();
  await page.goto('/pruvodce/misto/karlstejn-hrad');
  await expect(page.getByTestId('place-title')).toHaveText('Karlštejn Castle');
  await page.getByRole('button', { name: 'CS', exact: true }).click();
  await expect(page.getByTestId('place-title')).toHaveText('Hrad Karlštejn');
});

test.describe('offline', () => {
  test.use({ serviceWorkers: 'allow' });

  test('uložený výlet jde otevřít bez signálu', async ({ page, context }) => {
    await enterWithLink(page, '/pruvodce/vylet/vlak-karlstejn');
    await expect(page.getByTestId('trip-title')).toHaveText('Karlštejn z Prahy za půl dne');
    await page.evaluate(async () => {
      await navigator.serviceWorker.ready;
    });
    await page.reload();
    await page.getByTestId('save-button').click();
    await expect(page.getByTestId('save-button')).toHaveAttribute('aria-pressed', 'true');

    await context.setOffline(true);
    await page.goto('/pruvodce/ulozene');
    await expect(page.getByTestId('saved-trips')).toContainText('Karlštejn z Prahy za půl dne');
    await page.getByTestId('trip-card').click();
    await expect(page.getByTestId('trip-title')).toHaveText('Karlštejn z Prahy za půl dne');
    await expect(page.getByTestId('trip-stops')).toContainText('Hrad Karlštejn');
    await expect(page.getByTestId('trip-transport')).toContainText('S7');

    // A direct reload of the trip address works without a signal as well.
    await page.reload();
    await expect(page.getByTestId('trip-stops')).toContainText('Nádraží Karlštejn');
    await context.setOffline(false);
  });
});
