import { expect, test } from '@playwright/test';
import { apiPerson } from './api-person';
import { enterWithLink, expectNoHorizontalScroll } from './helpers';

test.describe('obrázkový vzhled', () => {
  test('přidá obrázky na úvod a do kalendáře, klasický zůstane textový', async ({
    page,
    baseURL,
  }) => {
    const clerk = await apiPerson(baseURL as string, 'clerk');
    const title = `Koncert pro obrázky ${Date.now()}`;
    await clerk.create('event', {
      title,
      startsAt: new Date(Date.now() + 2 * 86_400_000).toISOString(),
      place: { name: 'Kavárna Nanečisto' },
    });

    await enterWithLink(page, '/app/kalendar');
    const card = page.getByTestId('event-link').filter({ hasText: title });
    await expect(card).toBeVisible();
    // Classic: no pictures.
    await expect(card.getByTestId('cover')).toHaveCount(0);

    await page.getByTestId('theme-toggle').click();
    await expect(page.locator('html')).toHaveAttribute('data-theme', 'visual');
    // No photo and an unknown venue: a coloured picture with the icon of a concert.
    const cover = card.getByTestId('cover');
    await expect(cover).toBeVisible();
    await expect(cover.locator('[data-picture="fill"] [data-icon="music"]')).toBeVisible();
    await expectNoHorizontalScroll(page);

    await card.click();
    await expect(page.getByRole('heading', { name: title })).toBeVisible();
    await expect(page.getByTestId('cover')).toBeVisible();

    // Home tiles become coloured pictures.
    await page.goto('/app');
    const tile = page.getByRole('link', { name: /Dění.*Otevřít/ });
    await expect(tile).toBeVisible();
    expect(await tile.evaluate((el) => getComputedStyle(el).backgroundImage)).toContain('gradient');
    await expectNoHorizontalScroll(page);
  });
});
