// On phones the template's fixed title bar is 100px tall, but the page used
// to reserve only 44px for it, so the top of every page (often its heading)
// hid underneath. Guard every live page against that coming back.
import { test, expect } from './fixtures.mjs';
import { discoverPages } from '../../scripts/site-pages.mjs';

const { pages } = await discoverPages();

for (const page of pages) {
  test(`${page}: the title bar never covers the page heading`, async ({ page: tab }) => {
    await tab.goto(page);
    const bar = tab.locator('#titleBar');
    await expect(bar).toBeVisible();
    const { barBottom, headingTop } = await tab.evaluate(() => {
      const heading = document.querySelector('main h1, #main h1, h1');
      return {
        barBottom: document.querySelector('#titleBar').getBoundingClientRect().bottom,
        headingTop: heading ? heading.getBoundingClientRect().top : Infinity,
      };
    });
    expect(headingTop, `${page}: heading top vs title bar bottom`).toBeGreaterThanOrEqual(
      barBottom,
    );
  });
}
