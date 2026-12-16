import { expect, type Page } from '@playwright/test';
import { E2E_ACCESS_CODE } from '../playwright.config';

export const CODE = E2E_ACCESS_CODE;

/** Enters the demo the way a QR code does: code in the link. */
export async function enterWithLink(page: Page, path = '/app') {
  await page.goto(`${path}${path.includes('?') ? '&' : '?'}kod=${CODE}`);
  await expect(page.getByTestId('demo-banner')).toBeVisible();
}

export async function expectEntryPage(page: Page) {
  await expect(page.getByRole('heading', { name: 'Brána', level: 1 })).toBeVisible();
  await expect(page.getByLabel('Přístupový kód')).toBeVisible();
  await expect(page.getByRole('navigation', { name: 'Plochy dema' })).toHaveCount(0);
}

export async function expectNoHorizontalScroll(page: Page) {
  const overflow = await page.evaluate(
    () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
  );
  expect(overflow).toBeLessThanOrEqual(0);
}
