// sponsors.html sits under the FiComm tab of the new shared header
// (assets/js/main-header.js). These check that the tab and its Sponsors
// entry exist, and that every sponsor card is a working, named link whose
// logo actually loads and stays on a white card in dark mode.
import { test, expect } from './fixtures.mjs';

test('the FiComm tab in the new header leads to the guide and to Sponsors', async ({ page }) => {
  await page.goto('index.html');
  const tab = page.locator('#nav > ul > li > a[href="ficomm.html"]');
  await expect(tab).toHaveText('FiComm');
  const sponsors = page.locator('#nav a[href="sponsors.html"]');
  await expect(sponsors).toHaveCount(1);
  await expect(sponsors).toHaveText('Sponsors');
});

test('Sponsors marks the FiComm tab as the current section', async ({ page }) => {
  await page.goto('sponsors.html');
  await expect(page.locator('#nav > ul > li.esc-nav-current > a')).toHaveText('FiComm');
});

test('every sponsor is a named link with a logo that loads', async ({ page }) => {
  await page.goto('sponsors.html');
  const cards = page.locator('.sp-logo a');
  const count = await cards.count();
  expect(count).toBeGreaterThanOrEqual(4);
  for (let i = 0; i < count; i++) {
    const card = cards.nth(i);
    await expect(card).toHaveAttribute('href', /^https:\/\//);
    await expect(card).toHaveAttribute('target', '_blank');
    await expect(card).toHaveAttribute('rel', /noopener/);
    await expect(card.locator('.sp-name')).toHaveText(/\S.*\(opens in a new tab\)$/);
    const img = card.locator('img');
    await expect(img).toHaveAttribute('alt', '');
    await expect
      .poll(() => img.evaluate((el) => el.complete && el.naturalWidth > 0), {
        message: `logo ${i} loads`,
      })
      .toBe(true);
  }
});

test('sponsor logos stay on white cards in dark mode', async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem('esc-theme', 'dark'));
  await page.goto('sponsors.html');
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark');
  const backgrounds = await page
    .locator('.sp-logo a')
    .evaluateAll((cards) => cards.map((card) => getComputedStyle(card).backgroundColor));
  expect(new Set(backgrounds)).toEqual(new Set(['rgb(255, 255, 255)']));
});

test('the sponsor call to action emails the right people', async ({ page }) => {
  await page.goto('sponsors.html');
  await expect(page.getByRole('link', { name: 'Email the presidents' })).toHaveAttribute(
    'href',
    /^mailto:president@esc\.studentorg\.berkeley\.edu/,
  );
  await expect(page.getByRole('link', { name: "Sponsor Engineers' Week" })).toHaveAttribute(
    'href',
    /^mailto:eweek@esc\.studentorg\.berkeley\.edu/,
  );
});
