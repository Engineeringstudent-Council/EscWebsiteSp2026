// "Our Committees" on execs.html: each card previews its members and leads
// to them on the board below (assets/js/site/committees.js).
import { test, expect } from './fixtures.mjs';

const card = (page, name) => page.locator('.committee-item', { hasText: name });
const spotlit = (page) => page.locator('#grid .officer.is-spotlit .name');

test('every committee card previews the members listed on the board', async ({ page }) => {
  await page.goto('execs.html');
  const cards = page.locator('#committee-overview .committee-item');
  await expect(cards).toHaveCount(6);
  for (let i = 0; i < 6; i++) {
    const item = cards.nth(i);
    const id = (await item.locator('.committee-link').getAttribute('href')).slice(1);
    const names = await page
      .locator(`#${id}`)
      .locator('xpath=..')
      .locator('.officer .name')
      .allTextContents();
    expect(names.length).toBeGreaterThan(0);
    await expect(item.locator('.committee-avatar')).toHaveCount(names.length);
    for (const name of names)
      await expect(item.locator('.committee-names')).toContainText(name.split(' ')[0]);
  }
  await expect(card(page, 'Finance Committee').locator('.committee-names')).toHaveText(
    'Josemit and Christopher',
  );
});

test('the card link describes who is on the committee', async ({ page }) => {
  await page.goto('execs.html');
  const link = page.getByRole('link', { name: 'Finance Committee' });
  await expect(link).toHaveAccessibleDescription('Josemit and Christopher');
});

test('clicking Finance spotlights Josemit and Christopher and moves focus there', async ({
  page,
}) => {
  await page.goto('execs.html');
  // Anywhere on the card works: the heading's link stretches over it.
  await card(page, 'Finance Committee').click({ position: { x: 40, y: 60 } });
  await expect(page).toHaveURL(/#roster-finance$/);
  await expect(page.locator('#roster-finance')).toBeFocused();
  await expect(spotlit(page)).toHaveText(['Josemit Hernandez', 'Christopher Chhim']);
  await expect(page.locator('#grid')).toHaveClass(/is-spotlighting/);
  await expect(page.locator('.officer', { hasText: 'Josemit Hernandez' })).toBeInViewport();
  // The dimming is a moment, not a mode.
  await expect(page.locator('#grid')).not.toHaveClass(/is-spotlighting/, { timeout: 5000 });
  await expect(spotlit(page)).toHaveCount(2);
});

test('the cards work from the keyboard', async ({ page }) => {
  await page.goto('execs.html');
  const link = page.getByRole('link', { name: 'Technical Committee' });
  await link.focus();
  await expect(card(page, 'Technical Committee').locator('.committee-go')).toHaveCSS(
    'opacity',
    '1',
  );
  await page.keyboard.press('Enter');
  await expect(page.locator('#roster-tech')).toBeFocused();
  await expect(spotlit(page)).toHaveText(['Adriel Becerra']);
});

test('a shared #roster link spotlights that committee on arrival', async ({ page }) => {
  await page.goto('execs.html#roster-ivp');
  await expect(spotlit(page)).toHaveText(['Anqi Tao', 'Nicole Guan']);
});

test.describe('without JavaScript', () => {
  test.use({ javaScriptEnabled: false });

  test('the card still jumps to its members and highlights them', async ({ page }) => {
    await page.goto('execs.html');
    await page.getByRole('link', { name: 'Communications Committee' }).click();
    await expect(page).toHaveURL(/#roster-comms$/);
    const ring = await page
      .locator('.officer', { hasText: 'Belinda Nava' })
      .evaluate((el) => getComputedStyle(el).boxShadow);
    expect(ring).toContain('253, 181, 21');
    const other = await page
      .locator('.officer', { hasText: 'Adriel Becerra' })
      .evaluate((el) => getComputedStyle(el).boxShadow);
    expect(other).not.toContain('253, 181, 21');
  });
});
