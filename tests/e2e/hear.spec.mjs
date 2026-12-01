// hear.html: the resources table filter. TableFilter is vendored under
// assets/js/vendor/tablefilter/; it used to be an empty git submodule, so
// the filter never loaded (#15).
import { test, expect } from './fixtures.mjs';

const visibleRows = (page) =>
  page.evaluate(
    () =>
      [...document.querySelectorAll('#resources tr')].filter(
        (row) => row.offsetParent !== null && row.querySelector('td'),
      ).length,
  );

test('the HEAR tool table filters as you type', async ({ page }) => {
  const errors = [];
  page.on('pageerror', (err) => errors.push(err.message));
  await page.goto('hear.html');
  const filter = page.locator('input.flt:visible').first();
  await expect(filter).toBeVisible();
  const all = await visibleRows(page);
  expect(all).toBeGreaterThan(10);

  await filter.click();
  await filter.pressSequentially('counsel', { delay: 20 });
  await page.keyboard.press('Enter');
  await expect.poll(() => visibleRows(page)).toBeLessThan(all);
  await expect(page.locator('#resources td', { hasText: 'Peer Counseling' }).first()).toBeVisible();

  await filter.fill('');
  await page.keyboard.press('Enter');
  await expect.poll(() => visibleRows(page)).toBe(all);
  expect(errors).toEqual([]);
});
