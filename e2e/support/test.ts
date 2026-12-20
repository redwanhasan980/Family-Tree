import { expect, test as base } from '@playwright/test';

export * from '@playwright/test';

/**
 * Playwright's `test`, plus a check that runs in every test: the page reports no
 * Content Security Policy violation (P8-08). The policy is enforced, so a violation is
 * something the app tried to load or connect to and couldn't.
 */
export const test = base.extend<{ cspGuard: void }>({
  cspGuard: [
    async ({ page }, provide) => {
      const violations: string[] = [];
      page.on('console', (message) => {
        if (/Content Security Policy/i.test(message.text())) violations.push(message.text());
      });
      await provide();
      expect(violations, 'Content Security Policy violations').toEqual([]);
    },
    { auto: true },
  ],
});
