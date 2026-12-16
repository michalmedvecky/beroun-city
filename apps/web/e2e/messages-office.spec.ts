import { expect, test, type Browser, type Page } from '@playwright/test';
import { enterWithLink, expectNoHorizontalScroll } from './helpers';

/** Another phone: its own browser context with its own device key. */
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

test.describe('zprávy', () => {
  test('dva lidé si píšou, třetí nevidí nic, anonymní psát nemůže', async ({
    page,
    browser,
  }, testInfo) => {
    const base = testInfo.project.use.baseURL;
    const bob = await newPhone(browser, base);
    const eve = await newPhone(browser, base);
    const anon = await newPhone(browser, base);
    try {
      await enterWithLink(page, '/app/identita');
      await enterWithLink(bob, '/app/identita');
      await enterWithLink(eve, '/app/identita');
      await enterWithLink(anon, '/app/zpravy');
      await verifyByBank(page);
      await verifyByBank(bob);
      await verifyByBank(eve);

      // Friends: Bob scans Ann's code, Ann confirms.
      await page.goto('/app/identita/kamosi');
      await bob.goto('/app/identita/kamosi');
      const code = await page.getByTestId('friend-code').inputValue();
      await bob.getByTestId('friend-code-input').fill(code);
      await bob.getByRole('button', { name: 'Přidat kámoše' }).click();
      await expect(page.getByTestId('friends-incoming')).toBeVisible({ timeout: 10_000 });
      await page.getByTestId('friends-incoming').getByRole('button', { name: 'Potvrdit' }).click();
      await expect(page.getByTestId('friends-list')).toContainText('Host', { timeout: 10_000 });

      // Ann writes from her friend's profile.
      await page.getByTestId('friend-write').click();
      await expect(page.getByTestId('thread-title')).toBeVisible({ timeout: 10_000 });
      await expect(page.getByText('mizí po 30 dnech').first()).toBeVisible();
      await expect(page.getByText('nešifrováno (demo)').first()).toBeVisible();
      await page.getByTestId('composer').fill('Ahoj, vrtačka je volná.');
      await page.getByTestId('send').click();
      await expect(page.getByTestId('message')).toContainText('vrtačka je volná');
      await expectNoHorizontalScroll(page);

      // Bob sees it live in his list and answers.
      await bob.goto('/app/zpravy');
      await expect(bob.getByTestId('conversations')).toContainText('vrtačka je volná', {
        timeout: 10_000,
      });
      await bob.getByTestId('conversations').getByRole('link').first().click();
      await bob.getByTestId('composer').fill('Super, zítra si pro ni dojdu.');
      await bob.getByTestId('send').click();
      await expect(page.getByTestId('message').last()).toContainText('zítra si pro ni dojdu', {
        timeout: 10_000,
      });

      // The conversation is the same for both and nobody else sees it.
      const threadUrl = page.url();
      await eve.goto('/app/zpravy');
      await expect(eve.getByTestId('no-conversations')).toBeVisible({ timeout: 10_000 });
      await eve.goto(threadUrl);
      await expect(eve.getByTestId('message')).toHaveCount(0);
      await expect(eve.getByText('vrtačka')).toHaveCount(0);

      // Eve cannot write into it either: she is not part of it, the server refuses.
      await eve.getByTestId('composer').fill('Vloupání');
      await eve.getByTestId('send').click();
      await expect(eve.getByTestId('error')).toContainText('nepatříš', { timeout: 10_000 });

      // The invitation for Medvěd is visible in the conversation.
      await page.getByTestId('invite-medved').click();
      await page.getByTestId('medved-confirm').click();
      await expect(page.getByTestId('medved-note')).toBeVisible({ timeout: 10_000 });
      await expect(bob.getByText('Medvěd byl pozván')).toBeVisible({ timeout: 10_000 });

      // An anonymous identity reads the screen but cannot write.
      await anon.goto('/app/zpravy');
      await expect(anon.getByText('Psát můžeš od stupně návštěvník')).toBeVisible();
      await anon.goto(threadUrl);
      await expect(anon.getByTestId('blocked')).toContainText('od stupně návštěvník', {
        timeout: 10_000,
      });
      await expect(anon.getByTestId('composer')).toHaveCount(0);

      // The x-ray says honestly that the messages are not encrypted.
      await page.getByTestId('xray-button').click();
      await expect(page.getByTestId('xray-panel')).toContainText('NEJSOU šifrované');
    } finally {
      await bob.context().close();
      await eve.context().close();
      await anon.context().close();
    }
  });
});

test.describe('úřad', () => {
  test('veřejný dotaz, případ, pracoviště úředníka a výměna člena', async ({
    page,
    browser,
  }, testInfo) => {
    const base = testInfo.project.use.baseURL;
    const clerk = await newPhone(browser, base);
    const admin = await newPhone(browser, base);
    try {
      const title = `Kdy opraví lávku ${Date.now()}?`;
      const topic = `Pergola ${Date.now()}`;

      // The clerk (a persona of the role switcher) is a member of Odbor dopravy.
      await enterWithLink(clerk, '/app/urad/pracoviste');
      await switchRole(clerk, 'clerk');
      await expect(clerk.getByTestId('workplace-org')).toContainText('Odbor dopravy', {
        timeout: 20_000,
      });

      await clerk.goto('/app/identita');
      const clerkText = await clerk
        .locator('p', { hasText: 'Číslo identity:' })
        .first()
        .innerText();
      const clerkId = clerkText.replace('Číslo identity:', '').trim();
      const clerkRow = (page: Page) => page.locator(`[data-identity="${clerkId}"]`);

      // The citizen asks publicly. The department is suggested from the topic.
      await enterWithLink(page, '/app/identita');
      await verifyByBank(page, 'návštěvník');
      await page.goto('/app/urad/zeptej-se');
      await page.getByTestId('topic').selectOption('doprava');
      await expect(page.getByTestId('department')).toContainText('Odbor dopravy (doporučeno)', {
        timeout: 10_000,
      });
      await page.getByTestId('question-title').fill(title);
      await page.getByTestId('question-text').fill('Je zavřená od září, chodí tudy děti do školy.');
      await page.getByTestId('send-question').click();
      await expect(page.getByTestId('question-heading')).toHaveText(title, { timeout: 10_000 });
      await expect(page.getByTestId('question-state')).toContainText('čeká na odpověď');
      await expectNoHorizontalScroll(page);
      const questionUrl = page.url();

      // The clerk sees it in the queue and answers from the workplace.
      await clerk.goto('/app/urad/pracoviste');
      await expect(clerk.getByTestId('waiting-questions')).toContainText(title, {
        timeout: 10_000,
      });
      await clerk
        .getByTestId('waiting-questions')
        .getByRole('link', { name: new RegExp(title.slice(0, 15)) })
        .first()
        .click();
      await clerk.getByTestId('answer-text').fill('Oprava začne v březnu, dáme vědět.');
      await clerk.getByTestId('send-answer').click();
      await expect(clerk.getByTestId('answer')).toContainText('Oprava začne v březnu', {
        timeout: 10_000,
      });

      // The citizen sees the answer live, signed "name, department", and finds it by search.
      await expect(page.getByTestId('answer')).toContainText('Oprava začne v březnu', {
        timeout: 10_000,
      });
      await expect(page.getByTestId('answer')).toContainText('Úřednice Marie, Odbor dopravy');
      await expect(page.getByTestId('question-state')).toContainText('odpovězeno');
      await page.goto('/app/urad/dotazy');
      await page.getByTestId('question-search').fill('lavku');
      await expect(page.getByTestId('questions')).toContainText(title.slice(0, 20), {
        timeout: 10_000,
      });
      await page.getByTestId('question-status').selectOption('answered');
      await expect(page.getByTestId('questions')).toContainText('odpovězeno');
      expect(questionUrl).toContain('/app/urad/dotaz/');

      // The speed of answers is public.
      await page.goto('/app/urad/rychlost');
      await expect(
        page.getByTestId('speed-row').filter({ hasText: 'Odbor dopravy' }),
      ).toContainText('odpovězeno', { timeout: 10_000 });

      // A private case: only the citizen and the department see it.
      await page.goto('/app/urad/pripad/novy');
      await page.getByTestId('topic').selectOption('doprava');
      await page.getByTestId('case-topic').fill(topic);
      await page.getByTestId('case-text').fill('Chci požádat o vyhrazené místo před domem.');
      await page.getByTestId('open-case').click();
      await expect(page.getByTestId('case-heading')).toHaveText(topic, { timeout: 10_000 });
      await expect(page.getByTestId('case-assignee')).toContainText('zatím nikdo');
      const caseUrl = page.url();

      await clerk.goto('/app/urad/pracoviste');
      await expect(clerk.getByTestId('queue-cases')).toContainText(topic, { timeout: 10_000 });
      await clerk
        .getByTestId('queue-cases')
        .getByRole('link', { name: new RegExp(topic) })
        .click();
      await clerk.getByTestId('take-case').click();
      await clerk.getByTestId('composer').fill('Dobrý den, podívám se na to.');
      await clerk.getByTestId('send').click();
      await expect(page.getByTestId('message').last()).toContainText('podívám se na to', {
        timeout: 10_000,
      });
      await expect(page.getByTestId('message').last()).toContainText(
        'Úřednice Marie, Odbor dopravy',
      );
      await expect(page.getByTestId('case-assignee')).toContainText('Vyřizuje: Úřednice Marie', {
        timeout: 10_000,
      });

      // The admin of the department swaps the clerk. (Taking the admin role is a demo shortcut.)
      await enterWithLink(admin, '/app/identita');
      await verifyByBank(admin);
      await admin.goto('/app/urad/tym');
      await expect(admin.getByTestId('team-members')).toContainText('Úřednice Marie', {
        timeout: 10_000,
      });
      await admin.getByTestId('take-admin').click();
      await expect(admin.getByTestId('team-role')).toContainText('správce', { timeout: 10_000 });
      await clerkRow(admin)
        .getByRole('button', { name: /Odebrat/ })
        .click();
      await expect(clerkRow(admin)).toHaveCount(0, { timeout: 10_000 });
      await admin.getByTestId('team-sim').selectOption('tourist');
      await admin.getByTestId('team-add').click();
      await expect(admin.getByTestId('team-members')).toContainText('Turistka Anna', {
        timeout: 10_000,
      });

      // The removed clerk no longer sees the department's work.
      await clerk.goto('/app/urad/pracoviste');
      await expect(clerk.getByTestId('not-member')).toBeVisible({ timeout: 15_000 });
      await clerk.goto(caseUrl.replace(/^https?:\/\/[^/]+/, ''));
      await expect(clerk.getByTestId('case-missing')).toBeVisible({ timeout: 15_000 });

      // The citizen writes again; the new member (the same persona in the admin's phone) sees the case in progress.
      await page.getByTestId('composer').fill('A ještě jedna věc k vyhrazenému místu.');
      await page.getByTestId('send').click();
      await expect(page.getByTestId('message').last()).toContainText('ještě jedna věc');
      await switchRole(admin, 'tourist');
      await admin.goto('/app/urad/pracoviste');
      await expect(admin.getByTestId('queue-cases')).toContainText(topic, { timeout: 20_000 });
      await admin
        .getByTestId('queue-cases')
        .getByRole('link', { name: new RegExp(topic) })
        .click();
      await expect(admin.getByTestId('thread')).toContainText('ještě jedna věc', {
        timeout: 10_000,
      });
      await expect(admin.getByTestId('thread')).toContainText('podívám se na to');

      // Closing: the citizen sees a note that the case disappears.
      await admin.getByTestId('close-case').click();
      await expect(page.getByTestId('case-closed-note')).toContainText(/zmizí/i, {
        timeout: 10_000,
      });
      await expect(page.getByTestId('blocked')).toContainText('uzavřený');
    } finally {
      await clerk.context().close();
      await admin.context().close();
    }
  });

  test('termín a stav žádosti jsou předvedení a říkají to', async ({ page }) => {
    await enterWithLink(page, '/app/urad/termin');
    await expect(page.getByTestId('appointment-naoko')).toContainText('jen předvedení');
    await page.getByTestId('booking-confirm').click();
    await expect(page.getByTestId('booking-summary')).toContainText('Občanský průkaz');
    await page.getByTestId('booking-advance').click();
    await expect(page.getByTestId('booking-stages')).toContainText('Zpracovává se');
    await expect(page.getByTestId('reminder-example')).toContainText('Za měsíc ti končí platnost');
    await page.getByTestId('xray-button').click();
    await expect(page.getByTestId('xray-panel')).toContainText('Naoko');
    await expectNoHorizontalScroll(page);
  });
});
