import { expect, test } from '@playwright/test';
import { enterWithLink } from './helpers';

test.use({ serviceWorkers: 'allow' });

test('po návštěvě se skořápka aplikace otevře i bez připojení', async ({ page, context }) => {
  await enterWithLink(page, '/app');
  await page.evaluate(async () => {
    await navigator.serviceWorker.ready;
  });
  // The first load is not controlled yet; reload once so the worker serves the page.
  await page.reload();
  await expect(page.getByRole('heading', { name: 'Co tu najdeš' })).toBeVisible();

  await context.setOffline(true);
  await page.reload();
  await expect(page.getByTestId('demo-banner')).toBeVisible();
  await expect(page.getByRole('heading', { name: 'Co tu najdeš' })).toBeVisible();
  await context.setOffline(false);
});
