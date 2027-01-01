// blueandgold.html: the Blue & Gold tab. The directory is generated from
// data/clubs.json; assets/js/site/clubs.js adds search and category filters.
import { readFileSync } from 'node:fs';
import { test, expect } from './fixtures.mjs';

const data = JSON.parse(readFileSync(new URL('../../data/clubs.json', import.meta.url), 'utf8'));
const TOTAL = data.clubs.length;
const PAGE = 'blueandgold.html';

const visibleClubs = (page) => page.locator('.bg-club:visible');
const search = (page) => page.getByRole('searchbox', { name: 'Search certified organizations' });
const chip = (page, name) =>
  page.getByRole('group', { name: 'Filter by category' }).getByRole('button', { name });

test('the Blue & Gold tab is in the new header, with Certified Clubs under it', async ({
  page,
}) => {
  await page.goto('index.html');
  await expect(page.locator('#nav > ul > li > a[href="blueandgold.html"]')).toHaveText(
    'Blue & Gold',
  );
  await expect(page.locator('#nav a[href="blueandgold.html#clubs"]')).toHaveText('Certified Clubs');
  await page.goto(PAGE);
  await expect(page.locator('#nav > ul > li.esc-nav-current > a')).toHaveText('Blue & Gold');
});

test('the directory lists every certified organization from the data', async ({ page }) => {
  await page.goto(PAGE);
  await expect(page.locator('h1')).toHaveText('Blue & Gold certification');
  await expect(visibleClubs(page)).toHaveCount(TOTAL);
  await expect(page.locator('[data-bg-count]')).toHaveText(`All ${TOTAL} organizations`);
  for (const category of data.categories) {
    const n = data.clubs.filter((c) => c.category === category.id).length;
    await expect(page.locator(`#cat-${category.id} .bg-club`)).toHaveCount(n);
  }
  const withSite = data.clubs.find((c) => c.url);
  const link = page.locator(`#club-${withSite.id} a`);
  await expect(link).toHaveAttribute('href', withSite.url);
  await expect(link).toHaveAttribute('target', '_blank');
});

test('search narrows the list, keeps categories honest, and syncs to the URL', async ({ page }) => {
  await page.goto(PAGE);
  await search(page).fill('rocket');
  await expect(page.locator('#club-star')).toBeVisible();
  await expect(page.locator('#club-asce')).toBeHidden();
  await expect(page.locator('#cat-honor')).toBeHidden();
  const shown = await visibleClubs(page).count();
  expect(shown).toBeGreaterThan(0);
  expect(shown).toBeLessThan(TOTAL);
  await expect(page.locator('[data-bg-count]')).toHaveText(
    `Showing ${shown} of ${TOTAL} organizations`,
  );
  await expect(page).toHaveURL(/[?&]q=rocket/);

  await search(page).press('Escape');
  await expect(search(page)).toHaveValue('');
  await expect(visibleClubs(page)).toHaveCount(TOTAL);
  await expect(page).not.toHaveURL(/q=/);
});

test('category buttons filter and report their state', async ({ page }) => {
  await page.goto(PAGE);
  const honor = data.categories.find((c) => c.id === 'honor');
  const n = data.clubs.filter((c) => c.category === 'honor').length;
  const button = chip(page, new RegExp(`^${honor.name}`));
  await expect(chip(page, /^All/)).toHaveAttribute('aria-pressed', 'true');
  await button.click();
  await expect(button).toHaveAttribute('aria-pressed', 'true');
  await expect(chip(page, /^All/)).toHaveAttribute('aria-pressed', 'false');
  await expect(visibleClubs(page)).toHaveCount(n);
  await expect(page.locator('#cat-competition')).toBeHidden();
  await expect(page).toHaveURL(/category=honor/);
});

test('a filtered link opens filtered, and a dead end offers a way out', async ({ page }) => {
  await page.goto(`${PAGE}?category=competition&q=bridge#clubs`);
  await expect(search(page)).toHaveValue('bridge');
  await expect(page.locator('#club-steel-bridge')).toBeVisible();
  await expect(visibleClubs(page)).toHaveCount(1);

  await search(page).fill('zzzz');
  await expect(page.locator('[data-bg-empty]')).toBeVisible();
  await page.getByRole('button', { name: 'Show all organizations' }).click();
  await expect(visibleClubs(page)).toHaveCount(TOTAL);
  await expect(search(page)).toBeFocused();
  await expect(page.locator('[data-bg-empty]')).toBeHidden();
});

test('the page states who to contact and where to report', async ({ page }) => {
  await page.goto(PAGE);
  const lead = page.locator('.bg-contact-lead');
  await expect(lead).toContainText('For all Blue & Gold questions');
  await expect(lead.locator('a[href^="mailto:blue-and-gold@berkeley.edu"]')).toHaveCount(1);
  await expect(lead.locator('a[href^="mailto:evp@esc.studentorg.berkeley.edu"]')).toHaveCount(1);
  await expect(page.locator('#report a[href="https://forms.gle/6uvgJGy8vafuKijM7"]')).toHaveCount(
    1,
  );
  await expect(page.locator('#timeline')).toContainText('May 10, 2026');
});

test.describe('without JavaScript', () => {
  test.use({ javaScriptEnabled: false });

  test('every organization is still listed and the filter tools stay hidden', async ({ page }) => {
    await page.goto(PAGE);
    await expect(page.locator('.bg-club')).toHaveCount(TOTAL);
    await expect(page.locator('[data-bg-tools]')).toBeHidden();
    await expect(page.locator('#club-star')).toBeVisible();
  });
});

test('the old clubs.html forwards to the directory', async ({ page }) => {
  await page.goto('clubs.html');
  await expect(page).toHaveURL(/blueandgold\.html#clubs$/);
  await expect(visibleClubs(page)).toHaveCount(TOTAL);
});

test.describe('the timeline and application panel follow the date', () => {
  const apply = (page) => page.locator('[data-bg-apply]');
  const steps = (page) => page.locator('[data-bg-timeline] li');

  test('after the deadline: closed, past steps done, guide first', async ({ page }) => {
    await page.clock.setFixedTime(new Date('2026-06-01T19:00:00Z'));
    await page.goto(PAGE);
    await expect(apply(page)).toHaveAttribute('data-status', 'closed');
    await expect(page.locator('[data-bg-apply-status]')).toContainText('closed on May 10, 2026');
    await expect(page.locator('[data-bg-apply-link]')).toHaveText('2026–27 application (closed)');
    await expect(page.locator('[data-bg-guide-link]')).toHaveClass(/gd-btn--primary/);
    await expect(steps(page).nth(1)).toHaveClass(/is-past/);
    await expect(steps(page).nth(2)).toHaveClass(/is-next/);
    await expect(steps(page).nth(2).locator('.bg-step-state')).toHaveText('Up next');
    await expect(steps(page).first().locator('.bg-step-state')).toHaveText('Done');
  });

  test('while open: says so and leads with the application', async ({ page }) => {
    await page.clock.setFixedTime(new Date('2026-05-10T23:00:00Z'));
    await page.goto(PAGE);
    await expect(apply(page)).toHaveAttribute('data-status', 'open');
    await expect(page.locator('[data-bg-apply-status]')).toContainText(
      'open now and due May 10, 2026',
    );
    await expect(page.locator('[data-bg-apply-link]')).toHaveText('Apply for 2026–27');
    await expect(page.locator('[data-bg-apply-link]')).toHaveClass(/gd-btn--primary/);
    await expect(steps(page).first()).toHaveClass(/is-past/);
    await expect(steps(page).nth(1)).toHaveClass(/is-next/);
  });

  test('before it opens: says when', async ({ page }) => {
    await page.clock.setFixedTime(new Date('2026-03-01T19:00:00Z'));
    await page.goto(PAGE);
    await expect(apply(page)).toHaveAttribute('data-status', 'upcoming');
    await expect(page.locator('[data-bg-apply-link]')).toHaveText(
      '2026–27 application (opens April 3, 2026)',
    );
    await expect(steps(page).first()).toHaveClass(/is-next/);
    await expect(page.locator('[data-bg-timeline] .is-past')).toHaveCount(0);
  });

  test('once the whole cycle is over, steps dim without a badge on each', async ({ page }) => {
    await page.clock.setFixedTime(new Date('2026-11-30T19:00:00Z'));
    await page.goto(PAGE);
    await expect(page.locator('[data-bg-timeline] li.is-past')).toHaveCount(6);
    await expect(page.locator('[data-bg-timeline] .bg-step-state')).toHaveCount(0);
  });

  test('without JavaScript the panel states the dates plainly', async ({ browser }) => {
    const context = await browser.newContext({ javaScriptEnabled: false });
    const page = await context.newPage();
    await page.goto(PAGE);
    await expect(page.locator('[data-bg-apply-status]')).toContainText(
      'opens April 3, 2026 and is due May 10, 2026',
    );
    await context.close();
  });
});
