import { expect, test, type Browser, type Page } from '@playwright/test';
import { enterWithLink, expectNoHorizontalScroll } from './helpers';

/** A phone: its own browser context with its own device key and its own identity. */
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

async function verifyByBank(page: Page) {
  await page.goto('/app/identita/overeni/banka');
  await page.getByRole('button', { name: /Pokračovat do/ }).click();
  await page.getByRole('button', { name: 'Přihlásit se (naoko)' }).click();
  await page.getByRole('button', { name: /Souhlasím a vracím se/ }).click();
  await page.getByRole('radio', { name: /občan/ }).check();
  await page.getByRole('button', { name: 'Dokončit ověření' }).click();
  await expect(page.getByTestId('verify-done')).toContainText('občan');
}

async function switchRole(page: Page, id: string) {
  await page.getByTestId('role-switcher').click();
  await page.getByTestId(`role-${id}`).click();
}

async function switchInstance(page: Page, name: RegExp) {
  await page.getByTestId('instance-switcher').click();
  await page.getByRole('button', { name }).click();
}

/** A verified voter on its own phone, standing on the voting home. */
async function verifiedVoter(browser: Browser, baseURL: string | undefined, instance?: RegExp) {
  const page = await newPhone(browser, baseURL);
  await enterWithLink(page, '/app');
  if (instance) await switchInstance(page, instance);
  await verifyByBank(page);
  return page;
}

async function clerk(browser: Browser, baseURL: string | undefined) {
  const page = await newPhone(browser, baseURL);
  await enterWithLink(page, '/app');
  await switchRole(page, 'clerk');
  await expect(page.getByTestId('role-switcher')).toHaveAttribute('aria-label', /Úřednice/);
  return page;
}

async function createPoll(
  page: Page,
  input: { title: string; question: string; kind?: string; closes?: string; respond?: string },
) {
  await page.goto('/app/rozhodovani/pracoviste');
  await expect(page.getByTestId('workplace-institution')).toContainText('Odbor dopravy', {
    timeout: 20_000,
  });
  await page.getByTestId('poll-title').fill(input.title);
  await page.getByTestId('poll-question').fill(input.question);
  if (input.kind) await page.getByTestId('poll-kind').selectOption(input.kind);
  if (input.closes) await page.getByTestId('poll-closes').selectOption(input.closes);
  if (input.respond) await page.getByTestId('poll-respond').selectOption(input.respond);
  await page.getByTestId('poll-submit').click();
  await expect(page.getByTestId('own-poll').filter({ hasText: input.title })).toBeVisible();
}

async function openPoll(page: Page, title: string) {
  await page.goto('/app/rozhodovani');
  await page.getByTestId('poll-link').filter({ hasText: title }).click();
  await expect(page.getByTestId('poll-detail')).toBeVisible();
}

/** The weekly question: its card is on the voting home, with a link to the detail. */
async function openWeekly(page: Page) {
  await page.goto('/app/rozhodovani');
  await page
    .getByTestId('weekly-card')
    .getByRole('link', { name: /Podrobnosti/ })
    .click();
  await expect(page.getByTestId('poll-detail')).toBeVisible();
}

async function vote(page: Page, optionLabel: string) {
  await page.getByRole('radio', { name: optionLabel }).check();
  await page.getByTestId('vote-submit').click();
  await expect(page.getByTestId('receipt')).toBeVisible({ timeout: 20_000 });
}

function pollHashOf(page: Page): string {
  return page.url().split('/hlasovani/')[1]?.split('?')[0] ?? '';
}

test.describe('rozhodování', () => {
  test.describe.configure({ mode: 'serial', timeout: 120_000 });

  const pollTitle = 'Lavičky na náměstí';
  let hash = '';
  const voters: Page[] = [];

  test('hlasování přes práh: výsledek je schovaný, pak ho přepočítám a najdu svůj hlas', async ({
    browser,
    baseURL,
  }) => {
    const boss = await clerk(browser, baseURL);
    await createPoll(boss, {
      title: pollTitle,
      question: 'Má mít náměstí víc laviček?',
      kind: 'weekly',
    });

    for (let i = 0; i < 3; i++) voters.push(await verifiedVoter(browser, baseURL));

    // Somebody watches the card (a screen in the room): it follows the votes live.
    const watcher = voters[2] as Page;
    await watcher.goto('/app/rozhodovani');
    await expect(watcher.getByTestId('weekly-card').getByTestId('results-hidden')).toContainText(
      'Zatím se zúčastnilo 0',
    );

    const first = voters[0] as Page;
    await openWeekly(first);
    hash = pollHashOf(first);
    await expectNoHorizontalScroll(first);
    await vote(first, 'Ano');
    await expect(first.getByTestId('receipt-hash')).toHaveText(/^[0-9a-f]{64}$/);
    await expect(watcher.getByTestId('weekly-card').getByTestId('results-hidden')).toContainText(
      'Zatím se zúčastnilo 1',
      { timeout: 5_000 },
    );

    // Under the threshold: only the number of participants, in the page and in the server's answers.
    await expect(first.getByTestId('results-hidden')).toContainText('Zatím se zúčastnilo 1');
    await expect(first.getByTestId('threshold-note')).toContainText('3 hlasů');
    const api = await first.request.get(`/api/voting/polls/${hash}`);
    const text = await api.text();
    expect(JSON.parse(text).results).toBeNull();
    expect(text).not.toMatch(/"choices"|"votes":\d/);
    const records = await first.request.get('/api/records?type=city.beroun.vote.vote');
    expect((await records.json()).items).toEqual([]);

    // Vote of the same identity once more, after the receipt is lost: no second ballot.
    await first.evaluate(() => localStorage.clear());
    await first.reload();
    await expect(first.getByTestId('vote-blocked')).toContainText('už vyzvedl');

    const second = voters[1] as Page;
    await openWeekly(second);
    await vote(second, 'Ne');
    await expect(second.getByTestId('results-hidden')).toContainText('Zatím se zúčastnilo 2');

    const third = voters[2] as Page;
    await openWeekly(third);
    await vote(third, 'Ano');

    // Over the threshold: the result and the list of votes appear.
    await expect(third.getByTestId('results')).toBeVisible({ timeout: 15_000 });
    await expect(third.getByTestId('result-o1')).toContainText('2');
    await expect(third.getByTestId('result-o2')).toContainText('1');
    await third.getByTestId('recount').click();
    await expect(third.getByTestId('recount-result')).toContainText(
      'vyšlo to stejně jako na serveru',
    );
    await third.getByTestId('votes-load').click();
    await expect(third.getByTestId('votes-list').locator('li')).toHaveCount(3);
    await expect(third.getByTestId('votes-list').locator('[data-mine="true"]')).toHaveCount(1);
    await expect(third.getByTestId('receipt-found')).toContainText('Tvůj hlas je v seznamu');

    // The x-ray says plainly what the demo server sees.
    await third.getByTestId('xray-button').click();
    const panel = third.getByTestId('xray-panel');
    await expect(panel).toContainText('Rentgen: Hlasování');
    await expect(panel).toContainText('tajnost vůči serveru je naoko');
    await expect(panel).toContainText('zaslepený podpis');
  });

  test('anonymní identita a návštěvník nehlasují a rozhraní řekne proč', async ({
    browser,
    baseURL,
  }) => {
    const anonymous = await newPhone(browser, baseURL);
    await enterWithLink(anonymous, '/app');
    await openWeekly(anonymous);
    await expect(anonymous.getByTestId('vote-blocked')).toContainText(
      'Anonymní identita nehlasuje',
      {
        timeout: 15_000,
      },
    );
    await expect(anonymous.getByTestId('vote-submit')).toHaveCount(0);

    await switchRole(anonymous, 'tourist');
    await expect(anonymous.getByTestId('vote-blocked')).toContainText('Návštěvník nehlasuje', {
      timeout: 20_000,
    });
  });

  test('návrh občanů: podpisy k prahu, lhůta, dluh a odpověď radnice', async ({
    browser,
    baseURL,
  }) => {
    const boss = await clerk(browser, baseURL);
    await boss.goto('/app/rozhodovani/navrhy');
    await boss.getByLabel('Název').fill('Pítko na Městské hoře');
    await boss.getByLabel('Co navrhuješ a proč').fill('V létě tam chybí voda.');
    await boss.getByTestId('proposal-submit').click();
    const card = boss.getByTestId('proposal').filter({ hasText: 'Pítko na Městské hoře' });
    await expect(card).toBeVisible();
    await expect(card.getByTestId('signature-count')).toContainText('0 z 3');

    const supporters: Page[] = [];
    for (let i = 0; i < 3; i++) supporters.push(await verifiedVoter(browser, baseURL));
    for (const [i, phone] of supporters.entries()) {
      await phone.goto('/app/rozhodovani/navrhy');
      const mine = phone.getByTestId('proposal').filter({ hasText: 'Pítko na Městské hoře' });
      await mine.getByTestId('sign-proposal').click();
      await expect(mine.getByTestId('signature-count')).toContainText(`${i + 1} z 3`);
      // Signing twice is not offered, and the server would refuse it too.
      await expect(mine.getByTestId('sign-proposal')).toHaveCount(0);
    }
    const last = supporters[2] as Page;
    await expect(
      last.getByTestId('proposal').filter({ hasText: 'Pítko' }).getByTestId('proposal-reached'),
    ).toBeVisible();

    // The answer period is 8 seconds in the test: soon the city owes an answer.
    await boss.goto('/app/rozhodovani/zavazky');
    await expect(boss.getByText('Dluh: odpověď měla být do')).toBeVisible({ timeout: 30_000 });
    await expect(boss.getByTestId('debt-overdue')).toBeVisible();

    await boss.goto('/app/rozhodovani/pracoviste');
    const own = boss.getByTestId('own-proposal').filter({ hasText: 'Pítko na Městské hoře' });
    await own.getByTestId('commitment-input').fill('Pítko osadíme na jaře.');
    await own.getByTestId('commitment-submit').click();
    await expect(own).toContainText('Pítko osadíme na jaře.');

    await boss.goto('/app/rozhodovani/zavazky');
    await expect(boss.getByText('Pítko osadíme na jaře.')).toBeVisible();
    await expect(boss.getByTestId('debt-overdue')).toHaveCount(0);
  });

  test('závazek po termínu: dluh u instituce se objeví a zapsáním zmizí (zrychlený čas)', async ({
    browser,
    baseURL,
  }) => {
    const boss = await clerk(browser, baseURL);
    await createPoll(boss, {
      title: 'Rychlý dluh',
      question: 'Zvládneme to včas?',
      closes: 'sec5',
      respond: 'demo',
    });
    await boss.goto('/app/rozhodovani/zavazky');
    const institution = boss.getByTestId('debt-institution').filter({ hasText: 'Rychlý dluh' });
    await expect(institution).toBeVisible();
    // Five seconds to close plus ten to answer: then the debt lights up by itself.
    await expect(institution.getByTestId('debt-overdue')).toBeVisible({ timeout: 40_000 });
    await expectNoHorizontalScroll(boss);

    await boss.goto('/app/rozhodovani/pracoviste');
    const own = boss.getByTestId('own-poll').filter({ hasText: 'Rychlý dluh' });
    await own.getByTestId('commitment-input').fill('Odpovídáme: uděláme to.');
    await own.getByTestId('commitment-submit').click();
    await expect(own).toContainText('Odpovídáme: uděláme to.');
    await boss.goto('/app/rozhodovani/zavazky');
    await expect(boss.getByTestId('debt-overdue')).toHaveCount(0, { timeout: 15_000 });
  });

  test('regionální hlasování: hlasují Beroun i Králův Dvůr, výsledek je i po městech', async ({
    browser,
    baseURL,
  }) => {
    const boss = await clerk(browser, baseURL);
    const people = [
      await verifiedVoter(browser, baseURL),
      await verifiedVoter(browser, baseURL),
      await verifiedVoter(browser, baseURL, /Králův Dvůr/),
    ];
    await createPoll(boss, {
      title: 'Společná cyklostezka',
      question: 'Chceme cyklostezku mezi obcemi?',
      kind: 'regional',
      closes: 'sec20',
    });
    for (const [i, phone] of people.entries()) {
      await openPoll(phone, 'Společná cyklostezka');
      await vote(phone, i === 2 ? 'Ne' : 'Ano');
    }
    // After the close (20 s) the result is shown, split by town.
    const last = people[2] as Page;
    await expect(last.getByTestId('results')).toBeVisible({ timeout: 45_000 });
    await expect(last.getByTestId('result-beroun')).toBeVisible();
    await expect(last.getByTestId('result-kralovy-dvur')).toBeVisible();
    await expect(last.getByTestId('results-total')).toHaveText('3');
  });
});
