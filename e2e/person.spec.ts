import { familyOfFour, findPerson, isPhone } from './support/family';
import { expect, test } from './support/test';

import type { Page } from '@playwright/test';

// A person's details and the less common relationship edits, then an edit made offline
// (P8-12 walkthrough): PER-02/03/06/07/08/10, REL-08/09/11, TREE-07, PWA-03.

const card = (page: Page, name: string) =>
  page.getByRole('tree').getByRole('treeitem', { name: new RegExp(`^${name}`) });

/** The details of someone: beside the tree on desktop, a sheet on phones. */
async function openDetails(page: Page, name: string) {
  await findPerson(page, name);
  if (isPhone(page)) await page.getByRole('button', { name: `Details: ${name}` }).click();
  return isPhone(page)
    ? page.getByRole('dialog')
    : page.getByRole('complementary', { name: 'Details' });
}

async function closeDetails(page: Page) {
  if (isPhone(page)) await page.keyboard.press('Escape');
}

async function addChild(page: Page, parent: string, name: string) {
  await findPerson(page, parent);
  await page
    .getByRole('button', { name: `Add a relative of ${parent}` })
    .filter({ visible: true })
    .last()
    .click();
  await page.getByRole('dialog').getByRole('button', { name: 'Son or daughter' }).click();
  const dialog = page.getByRole('dialog', { name: 'Add children' });
  await dialog.getByRole('textbox', { name: 'Name of child 1' }).fill(name);
  await dialog.getByRole('button', { name: 'Add 1 child' }).click();
  return dialog;
}

const saved = (page: Page) =>
  expect(page.getByRole('status').filter({ hasText: 'Saved' }).first()).toBeVisible();

test('details, "this is me" and duplicate names (PER-02, PER-03, PER-07, PER-08, PER-10)', async ({
  page,
}) => {
  await familyOfFour(page);

  const panel = await openDetails(page, 'Rahim');
  await panel.getByRole('button', { name: 'Add details' }).click();
  await panel.getByLabel('Nickname').fill('Rahu');
  await panel.getByLabel('Name in Bangla').fill('রহিম');
  await panel.getByRole('switch', { name: 'Living' }).click();
  await panel.getByRole('group', { name: 'Born' }).getByLabel('Year').fill('1931');
  await panel.getByRole('group', { name: 'Died' }).getByLabel('Year').fill('2004');
  await panel.getByRole('button', { name: 'Add a detail' }).click();
  await panel.getByLabel('Name of detail 1').fill('Blood group');
  await panel.getByLabel('Detail 1', { exact: true }).fill('B+');
  // Pressed straight after typing: the form saves on the way out and must not jump.
  await panel.getByRole('button', { name: 'Done' }).last().click();
  await expect(panel.getByText('Rahu')).toBeVisible();
  await expect(panel.getByText('B+')).toBeVisible();
  await expect(panel.getByText('died at about 73')).toBeVisible();
  await closeDetails(page);
  await expect(card(page, 'Rahim')).toHaveAccessibleName(/1931.2004/);

  await openDetails(page, 'Abdul Karim');
  await page.getByRole('button', { name: 'This is me' }).filter({ visible: true }).click();
  await expect(page.getByText('Marked as you in this tree.')).toBeVisible();
  await closeDetails(page);

  const dialog = await addChild(page, 'Abdul Karim', 'Salam');
  await expect(dialog.getByRole('button', { name: 'Add anyway' })).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(dialog).toBeHidden();

  await saved(page);
  await page.reload();
  await expect(card(page, 'Rahim')).toHaveAccessibleName(/1931.2004/);
  await expect(card(page, 'Abdul Karim').getByText('You')).toBeAttached();
});

test('move a branch, an unplaced person, delete with descendants (PER-06, REL-08, REL-09, REL-11)', async ({
  page,
}) => {
  await familyOfFour(page);

  await openDetails(page, 'Salam');
  await page
    .getByRole('button', { name: 'Move under other parents…' })
    .filter({ visible: true })
    .click();
  const move = page.getByRole('dialog', { name: 'Move under other parents' });
  await move.getByRole('textbox').or(move.getByRole('combobox')).first().fill('Rahim');
  await move.getByRole('option', { name: /^Rahim/ }).click();
  await expect(page.getByText('Moved.')).toBeVisible();
  await closeDetails(page);
  await expect(card(page, 'Salam')).toHaveAttribute('aria-level', '3');

  await openDetails(page, 'Karima');
  await page
    .getByRole('button', { name: 'Remove this relationship with Abdul Karim' })
    .filter({ visible: true })
    .click();
  await expect(page.getByText('Relationship removed.')).toBeVisible();
  await closeDetails(page);
  await expect(page.getByRole('button', { name: '1 person not in the tree' })).toBeVisible();

  await openDetails(page, 'Rahim');
  await page.getByRole('button', { name: 'Delete this person' }).filter({ visible: true }).click();
  const confirm = page.getByRole('dialog', { name: 'Delete this person?' });
  await confirm.getByRole('radio', { name: /Remove only this person/ }).check();
  await confirm.getByRole('button', { name: 'Delete this person' }).click();
  await expect(card(page, 'Rahim')).toHaveCount(0);
  await page
    .locator('[data-sonner-toast]')
    .filter({ hasText: 'Deleted: Rahim' })
    .getByRole('button', { name: 'Undo' })
    .click();
  await expect(card(page, 'Rahim')).toBeVisible();
  await expect(card(page, 'Salam')).toHaveAttribute('aria-level', '3');
});

test('an edit made offline waits, then saves (TREE-07, PWA-03)', async ({ page, context }) => {
  await familyOfFour(page);
  await saved(page);

  await context.setOffline(true);
  await addChild(page, 'Abdul Karim', 'Jamal');
  await expect(card(page, 'Jamal')).toBeVisible();
  await expect(
    page
      .getByRole('status')
      .filter({ hasText: /Offline/ })
      .first(),
  ).toBeVisible();

  await context.setOffline(false);
  await saved(page);
  await page.reload();
  await expect(card(page, 'Jamal')).toBeVisible();
});
