import { expect, test, type Browser, type Page } from '@playwright/test';
import { apiPerson } from './api-person';
import { enterWithLink, expectNoHorizontalScroll } from './helpers';

/**
 * Medvěd (package 12). The e2e server runs without an OpenAI key, so Medvěd
 * answers from stored answers and the moderator uses the word list. That is
 * exactly the demo without a key.
 */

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

test.describe('Medvěd', () => {
  test('bez klíče odpoví uloženou odpovědí se zdrojem a rentgen to řekne', async ({ page }) => {
    await enterWithLink(page, '/app/medved');
    await expect(page.getByTestId('medved-status')).toContainText('jen připravené odpovědi');
    await page.getByTestId('medved-input').fill('Jak se dostanu z Prahy vlakem na Karlštejn?');
    await page.getByTestId('medved-send').click();
    const answer = page.getByTestId('medved-answer').last();
    await expect(answer).toHaveAttribute('data-mode', 'stored', { timeout: 15_000 });
    await expect(answer).toContainText('S7');
    await expect(answer).toContainText('připravená odpověď');
    await expect(answer.getByTestId('medved-sources').getByRole('link')).toHaveAttribute(
      'href',
      /pid\.cz/,
    );
    await expectNoHorizontalScroll(page);

    await page.getByTestId('xray-button').first().click();
    const xray = page.getByTestId('xray-panel');
    await expect(xray).toContainText('připravená (uložená) odpověď');
    await expect(xray).toContainText('nic, AI se nevolala');
  });

  test('když neví, předá dotaz radnici předvyplněný; vstup z jiné plochy přes ?q=', async ({
    page,
  }) => {
    const question = 'Kolik stojí letenka do Tokia?';
    await enterWithLink(page, `/app/medved?q=${encodeURIComponent(question)}`);
    const answer = page.getByTestId('medved-answer').last();
    await expect(answer).toHaveAttribute('data-mode', 'unknown', { timeout: 15_000 });
    await answer.getByTestId('medved-handoff').click();
    await expect(page).toHaveURL(/\/app\/urad\/zeptej-se/);
    await expect(page.getByTestId('question-title')).toHaveValue(question);
  });

  test('skrytý příspěvek jde zobrazit, má důvod, a odvolání projde až k rozhodnutí člověka', async ({
    page,
    browser,
    baseURL,
  }) => {
    const reader = await newPhone(browser, baseURL);
    const clerk = await newPhone(browser, baseURL);
    try {
      const text = `Ten rozhodčí je debil ${Date.now()}`;
      await enterWithLink(page, '/app/deni');
      await switchRole(page, 'coach');
      await expect(page.getByTestId('new-post')).toBeEnabled({ timeout: 20_000 });
      await page.getByTestId('new-post').click();
      const composer = page.getByTestId('composer');
      await composer.getByTestId('composer-text').fill(text);
      // Posted for the club, so that a stranger's feed shows it (club source).
      await composer.getByTestId('composer-place').selectOption({ label: 'SK Pokusný Beroun' });
      await composer.getByTestId('composer-submit').click();

      // The reader sees it hidden behind a notice with the reason, and can open it.
      await enterWithLink(reader, '/app/deni');
      const card = reader
        .getByTestId('post')
        .filter({ hasText: 'Tenhle příspěvek má upozornění' })
        .filter({
          hasText: 'seznam slov',
        });
      await expect(card.first()).toBeVisible({ timeout: 15_000 });
      await expect(reader.getByText(text)).toHaveCount(0);
      await card.first().getByRole('button', { name: 'Přesto zobrazit' }).click();
      await expect(reader.getByText(text)).toBeVisible();

      // The author appeals.
      const mine = page.getByTestId('post').filter({ hasText: text });
      await mine.getByRole('button', { name: 'Odvolat se' }).click({ timeout: 15_000 });
      await mine
        .getByLabel('Proč je štítek podle tebe omyl?')
        .fill('Citoval jsem fanouška, ne já.');
      await mine.getByRole('button', { name: 'Odeslat odvolání' }).click();
      await expect(mine.getByText('Odvolání je odeslané')).toBeVisible({ timeout: 10_000 });

      // A person with the moderator role (the clerk, member of a department) cancels the label.
      await enterWithLink(clerk, '/app/moderace');
      await switchRole(clerk, 'clerk');
      const appeal = clerk.getByTestId('appeal').filter({ hasText: text });
      await expect(appeal).toBeVisible({ timeout: 20_000 });
      await expect(appeal).toContainText('Citoval jsem fanouška');
      await appeal.getByRole('button', { name: 'Zrušit štítek' }).click({ timeout: 20_000 });
      await expect(clerk.getByTestId('appeal-decided').filter({ hasText: text })).toContainText(
        'Štítek zrušen',
        { timeout: 15_000 },
      );
      await expectNoHorizontalScroll(clerk);

      // The reader now sees the post without the notice.
      await reader.reload();
      await expect(reader.getByText(text)).toBeVisible({ timeout: 15_000 });
    } finally {
      await reader.context().close();
      await clerk.context().close();
    }
  });

  test('pozvaný do konverzace odpoví, když ho někdo osloví', async ({ page, baseURL }) => {
    const other = await apiPerson(baseURL as string, 'coach');
    await enterWithLink(page, '/app/zpravy');
    await switchRole(page, 'parent');
    await page.goto(`/app/zpravy/k/${other.identity}`);
    await expect(page.getByTestId('thread-title')).toBeVisible({ timeout: 15_000 });
    await page.getByTestId('composer').fill('Ahoj, pojedeme v sobotu na výlet?');
    await page.getByTestId('send').click();
    await expect(page.getByTestId('message').last()).toContainText('výlet', { timeout: 10_000 });
    await page.getByTestId('invite-medved').click();
    await page.getByTestId('medved-confirm').click();
    await expect(page.getByTestId('medved-note')).toContainText('Medvěde', { timeout: 10_000 });
    await page.getByTestId('composer').fill('Medvěde, jak se dostanu z Prahy vlakem na Karlštejn?');
    await page.getByTestId('send').click();
    await expect(page.getByTestId('message').last()).toContainText('S7', { timeout: 20_000 });
    await expect(page.getByTestId('message').last()).toContainText('Připravená odpověď');
  });
});
