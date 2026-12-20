import { newTree } from './support/family';
import { expect, test } from './support/test';

import type { Page } from '@playwright/test';

// JavaScript budgets (P8-07, NFR-PERF-01/05): the compressed bytes of our own scripts a page
// downloads. They guard against regressions; docs/PERFORMANCE.md has the measurements behind
// each number and why the editor's is above the SRS target.
const KB = 1024;
const BUDGET = {
  /** The landing page, until it has loaded. */
  landing: 260 * KB,
  /**
   * The editor, once a tree is drawn and the other views and the details panel have loaded in
   * the background. (How much of it comes before the tree is drawn depends on the machine.)
   */
  editor: 760 * KB,
};

/**
 * Counts the bytes of every app script the page downloads, with the browser cache off, until
 * `stop()`. Chromium only (DevTools protocol): the byte counts are the same in every browser.
 */
async function scriptBytes(page: Page) {
  const cdp = await page.context().newCDPSession(page);
  await cdp.send('Network.enable');
  await cdp.send('Network.setCacheDisabled', { cacheDisabled: true });
  const scripts = new Set<string>();
  const sizes = new Map<string, number>();
  cdp.on('Network.responseReceived', (e) => {
    if (e.type === 'Script' && e.response.url.includes('/_next/static/')) scripts.add(e.requestId);
  });
  cdp.on('Network.loadingFinished', (e) => sizes.set(e.requestId, e.encodedDataLength));
  const total = () => {
    let sum = 0;
    for (const id of scripts) sum += sizes.get(id) ?? 0;
    return sum;
  };
  return { total, stop: () => cdp.detach() };
}

test.describe('JavaScript budgets', () => {
  // Byte counts are the same on every device; one browser is enough.
  test.skip(({ browserName, isMobile }) => browserName !== 'chromium' || isMobile);

  test('the landing page stays within its budget', async ({ page }) => {
    const scripts = await scriptBytes(page);
    await page.goto('/en', { waitUntil: 'load' });
    const bytes = scripts.total();
    await scripts.stop();
    test
      .info()
      .annotations.push({ type: 'landing JS', description: `${(bytes / KB).toFixed(1)} KB` });
    expect(bytes).toBeGreaterThan(0);
    expect(bytes).toBeLessThanOrEqual(BUDGET.landing);
  });

  test('the editor stays within its budget', async ({ page }) => {
    await newTree(page, 'Abdul Karim');
    const url = page.url();
    // A fresh load of the open tree, as when following a link to it.
    const scripts = await scriptBytes(page);
    await page.goto(url);
    await expect(page.getByRole('treeitem', { name: /^Abdul Karim/ })).toBeVisible();
    // The other views and the details panel load once the browser is idle (at most 5 s).
    await page.waitForTimeout(6000);
    const bytes = scripts.total();
    await scripts.stop();
    test
      .info()
      .annotations.push({ type: 'editor JS', description: `${(bytes / KB).toFixed(1)} KB` });
    expect(bytes).toBeLessThanOrEqual(BUDGET.editor);
  });
});
