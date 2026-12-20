import AxeBuilder from '@axe-core/playwright';
import { expect, test, type Page } from '@playwright/test';

import { openExport } from './support/export';
import { familyOfFour, findPerson, isPhone, openView } from './support/family';

// Dark mode on every screen (P8-05, UX-05): the theme follows the system, and every
// screen passes axe (contrast included) with the whole page checked, not only `main`.

test.use({ colorScheme: 'dark' });

async function expectAccessibleDark(page: Page, screen: string): Promise<void> {
  await expect(page.locator('html')).toHaveClass(/\bdark\b/);
  // Colours are checked as drawn: let fades and slides finish first.
  await page.evaluate(() =>
    Promise.all(document.getAnimations().map((animation) => animation.finished.catch(() => null))),
  );
  const results = await new AxeBuilder({ page }).analyze();
  const serious = results.violations.filter((v) =>
    ['serious', 'critical'].includes(v.impact ?? ''),
  );
  expect(
    serious.map((v) => `${v.id}: ${v.help} (${v.nodes.map((n) => n.target.join(' ')).join(', ')})`),
    screen,
  ).toEqual([]);
}

test('public and account pages in dark mode', async ({ page }) => {
  for (const path of ['/en', '/bn', '/en/help', '/en/privacy', '/en/login', '/en/signup']) {
    await page.goto(path);
    await expectAccessibleDark(page, path);
  }
  await page.goto('/en/trees');
  await expect(page.getByRole('button', { name: 'Create a family tree' })).toBeVisible();
  await expectAccessibleDark(page, 'trees');
});

test('the editor, its panels and every view in dark mode', async ({ page }) => {
  await familyOfFour(page);
  await expectAccessibleDark(page, 'tree');

  await findPerson(page, 'Rahim');
  await expectAccessibleDark(page, 'tree with a selection');

  await page
    .getByRole('button', { name: 'Add a relative of Rahim' })
    .filter({ visible: true })
    .last()
    .click();
  // A popover named for the person on desktop, a sheet titled "Add a relative" on phones.
  await expect(page.getByRole('dialog', { name: /^Add a relative/ })).toBeVisible();
  await expectAccessibleDark(page, 'add a relative');
  await page.keyboard.press('Escape');

  if (isPhone(page)) await page.getByRole('button', { name: 'Details: Rahim' }).click();
  await expect(page.getByRole('button', { name: 'Show ancestors' })).toBeVisible();
  await expectAccessibleDark(page, 'details');
  if (isPhone(page)) await page.keyboard.press('Escape');

  if (!isPhone(page)) {
    await page.getByRole('button', { name: 'What the colours mean' }).click();
    await expect(page.getByRole('dialog', { name: /^Colours/ })).toBeVisible();
    await expectAccessibleDark(page, 'legend');
    await page.keyboard.press('Escape');
  }

  for (const view of ['Family', 'Circle', 'List'] as const) {
    await openView(page, view);
    await expectAccessibleDark(page, view);
  }

  await openExport(page);
  await expectAccessibleDark(page, 'export');
});
