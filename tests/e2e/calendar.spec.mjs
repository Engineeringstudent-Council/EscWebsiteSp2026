// The calendar page draws itself from today's date, so a plain page audit
// sees different content depending on the day it runs: late in a month there
// are no event cards at all. These tests pin the clock to cover each state.
import { test, expect } from './fixtures.mjs';
import { axeViolations } from './lib/axe.mjs';

const STATES = [
  { name: 'events coming up', date: '2027-01-01T12:00:00' },
  { name: 'an event today', date: '2027-01-04T12:00:00' },
  { name: 'no events left this month', date: '2026-12-31T12:00:00' },
];

async function openOn(page, date, theme = 'light') {
  await page.clock.setFixedTime(new Date(date));
  await page.addInitScript((value) => localStorage.setItem('esc-theme', value), theme);
  await page.goto('calendar.html', { waitUntil: 'load' });
  await expect(page.locator('html')).toHaveAttribute('data-theme', theme);
}

for (const { name, date } of STATES) {
  for (const theme of ['light', 'dark']) {
    test(`no accessibility violations with ${name}, ${theme} mode`, async ({ page }) => {
      await openOn(page, date, theme);
      expect(await axeViolations(page)).toEqual([]);
    });
  }
}

test('choosing an upcoming event shows it under its date', async ({ page }) => {
  await openOn(page, '2027-01-01T12:00:00');
  await page
    .locator('#calendar-upcoming-events')
    .getByRole('button', { name: /Design thinking workshop.*Jan 9.*3:00/ })
    .click();
  await expect(page.locator('#calendar-selected-date')).toHaveText('Saturday, January 9');
  await expect(page.locator('#calendar-day-events')).toContainText('Design thinking workshop');
});

test('filters and month buttons update the calendar', async ({ page }) => {
  await openOn(page, '2027-01-01T12:00:00');
  await page.getByRole('button', { name: 'Professional', exact: true }).click();
  await expect(page.locator('.calendar-day-dots')).toHaveCount(1);
  await page.getByRole('button', { name: 'Next month' }).click();
  await expect(page.locator('#calendar-month')).toHaveText('February 2027');
});
