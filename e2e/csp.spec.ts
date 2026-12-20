import { expect, test } from './support/test';

// On phones, Firebase Auth preloads Google's gapi script for the redirect sign-in. gapi frames
// the sign-in helper and reports to apis.google.com; the policy must allow both (P8-12).
// Machines that can't reach apis.google.com never run the real script, so this stand-in does
// the same requests; support/test fails the test on any policy violation.
test('Google’s sign-in helper fits the Content Security Policy', async ({ page, isMobile }) => {
  test.skip(!isMobile, 'Auth preloads gapi only on phones');
  const requests: string[] = [];
  await page.route('https://apis.google.com/**', async (route) => {
    const url = route.request().url();
    requests.push(new URL(url).pathname);
    if (url.includes('/gen_204')) return route.fulfill({ status: 204 });
    return route.fulfill({
      contentType: 'text/javascript',
      body: `
        const frame = document.createElement('iframe');
        frame.hidden = true;
        frame.src = ${JSON.stringify('http://127.0.0.1:9099/emulator/auth/iframe?apiKey=demo-api-key')};
        document.body.appendChild(frame);
        fetch('https://apis.google.com/js/gen_204?c=1').catch(() => {});
      `,
    });
  });
  await page.goto('/en/trees');
  // The stand-in never reports back to Auth, so only the requests are awaited, not the page.
  await expect.poll(() => requests).toContain('/js/gen_204');
  await expect(page.locator('iframe[src*="/emulator/auth/iframe"]')).toBeAttached();
  // Give the browser a moment to report a blocked frame before the guard checks.
  await page.waitForTimeout(1000);
});
