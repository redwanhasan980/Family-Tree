import AxeBuilder from '@axe-core/playwright';

import { openExport } from './support/export';
import { familyOfFour, findPerson, isPhone, openView } from './support/family';
import { expect, test, type Page } from './support/test';

// Accessibility across every screen (P8-05 dark mode, P8-06 audit): the whole page, not
// only `main`, passes axe (contrast included) in light and in dark mode, and nothing moves
// for people who ask for reduced motion (NFR-A11Y-01).

async function expectAccessiblePage(page: Page, screen: string): Promise<void> {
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

for (const scheme of ['light', 'dark'] as const) {
  test.describe(`${scheme} mode`, () => {
    test.use({ colorScheme: scheme });

    const check = async (page: Page, screen: string) => {
      if (scheme === 'dark') await expect(page.locator('html')).toHaveClass(/\bdark\b/);
      else await expect(page.locator('html')).not.toHaveClass(/\bdark\b/);
      await expectAccessiblePage(page, `${screen} (${scheme})`);
    };

    test('public and account pages', async ({ page }) => {
      for (const path of ['/en', '/bn', '/en/help', '/en/privacy', '/en/login', '/en/signup']) {
        await page.goto(path);
        await check(page, path);
      }
      await page.goto('/en/trees');
      await expect(page.getByRole('button', { name: 'Create a family tree' })).toBeVisible();
      await check(page, 'trees');
    });

    test('the editor, its panels and every view', async ({ page }) => {
      await familyOfFour(page);
      await check(page, 'tree');

      await findPerson(page, 'Rahim');
      await check(page, 'tree with a selection');

      await page
        .getByRole('button', { name: 'Add a relative of Rahim' })
        .filter({ visible: true })
        .last()
        .click();
      // A popover named for the person on desktop, a sheet titled "Add a relative" on phones.
      await expect(page.getByRole('dialog', { name: /^Add a relative/ })).toBeVisible();
      await check(page, 'add a relative');
      await page.keyboard.press('Escape');

      if (isPhone(page)) await page.getByRole('button', { name: 'Details: Rahim' }).click();
      await expect(page.getByRole('button', { name: 'Show ancestors' })).toBeVisible();
      await check(page, 'details');
      if (isPhone(page)) await page.keyboard.press('Escape');

      if (!isPhone(page)) {
        await page.getByRole('button', { name: 'What the colours mean' }).click();
        await expect(page.getByRole('dialog', { name: /^Colours/ })).toBeVisible();
        await check(page, 'legend');
        await page.keyboard.press('Escape');
      }

      for (const view of ['Family', 'Circle', 'List'] as const) {
        await openView(page, view);
        await check(page, view);
      }

      await openExport(page);
      await check(page, 'export');
    });
  });
}

test.describe('reduced motion', () => {
  test.use({ reducedMotion: 'reduce' });

  test('adding people and moving between views starts no animation', async ({ page }) => {
    // Colour and opacity changes may stay (WCAG 2.3.3 is about motion); movement may not.
    const running = () =>
      page.evaluate(() => {
        const MOVES =
          /^(transform|translate|scale|rotate|left|top|right|bottom|x|y|cx|cy|r|d|width|height|stroke-dashoffset|offset)/;
        return document
          .getAnimations()
          .filter((animation) => animation.playState === 'running')
          .flatMap((animation) => {
            const effect = animation.effect as KeyframeEffect | null;
            const properties =
              animation instanceof CSSTransition
                ? [animation.transitionProperty]
                : (effect?.getKeyframes() ?? []).flatMap((frame) =>
                    Object.keys(frame).filter(
                      (key) => !['offset', 'easing', 'composite', 'computedOffset'].includes(key),
                    ),
                  );
            const moving = properties.filter((property) =>
              MOVES.test(property.replace(/[A-Z]/g, (c) => `-${c.toLowerCase()}`)),
            );
            const target = effect?.target;
            const what = target instanceof Element ? target.outerHTML.slice(0, 60) : 'unknown';
            return moving.length > 0 ? [`${moving.join(',')}: ${what}`] : [];
          });
      });
    await familyOfFour(page);
    expect(await running()).toEqual([]);
    await openView(page, 'Family');
    expect(await running()).toEqual([]);
    await openView(page, 'Circle');
    expect(await running()).toEqual([]);
  });
});
