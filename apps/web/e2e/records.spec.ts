import { expect, test } from '@playwright/test';
import { enterWithLink } from './helpers';

test.describe('záznamy', () => {
  test('záznam z jednoho okna se do dvou vteřin objeví ve druhém', async ({
    page,
    browser,
  }, testInfo) => {
    const other = await browser.newContext({
      baseURL: testInfo.project.use.baseURL,
      viewport: { width: 360, height: 740 },
      isMobile: true,
      hasTouch: true,
      locale: 'cs-CZ',
      serviceWorkers: 'block',
    });
    const second = await other.newPage();
    try {
      const streamOpen = second.waitForResponse((res) => res.url().includes('/api/records/stream'));
      await enterWithLink(second, '/app/ukazka');
      await streamOpen;

      await enterWithLink(page, '/app/ukazka');
      const text = `Ahoj z prvního okna ${Date.now()}`;
      await page.getByLabel('Text ukázky').fill(text);
      const created = page.waitForResponse(
        (res) =>
          res.url().endsWith('/api/records') &&
          res.request().method() === 'POST' &&
          res.status() === 201,
      );
      await page.getByRole('button', { name: 'Vytvořit ukázkový záznam' }).click();
      await created;

      await expect(second.getByTestId('live-notes')).toContainText(text, { timeout: 2000 });
      await expect(page.getByTestId('live-notes')).toContainText(text);

      // The record is really signed: the x-ray shows the signature and the device key.
      await page.getByTestId('xray-button').click();
      const panel = page.getByTestId('xray-panel');
      await panel.getByText('Surová data', { exact: true }).click();
      await expect(panel.getByTestId('xray-raw')).toContainText('"sig":');
      await expect(panel.getByTestId('xray-raw')).toContainText('"deviceKey": "did:key:z6Mk');
    } finally {
      await other.close();
    }
  });

  test('server odmítne záznam, který se po podpisu změnil', async ({ page }) => {
    await enterWithLink(page, '/app/ukazka');
    // Change the body of the signed record on its way to the server.
    await page.route('**/api/records', async (route) => {
      const request = route.request();
      if (request.method() !== 'POST') return route.continue();
      const record = JSON.parse(request.postData() ?? '{}') as {
        $type: string;
        body: { text: string };
      };
      if (record.$type !== 'city.beroun.demo.note') return route.continue();
      record.body.text = 'podvržený text';
      await route.continue({ postData: JSON.stringify(record) });
    });
    const original = `Pravý text ${Date.now()}`;
    await page.getByLabel('Text ukázky').fill(original);
    await page.getByRole('button', { name: 'Vytvořit ukázkový záznam' }).click();
    await expect(
      page.getByRole('status').filter({ hasText: 'Podpis záznamu nesedí' }),
    ).toBeVisible();
    await expect(page.getByText('podvržený text')).toHaveCount(0);
    await expect(page.getByText(original)).toHaveCount(0);
  });
});
