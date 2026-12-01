// The Blue & Gold certification cycle: data/clubs.json "cycle", rendered by
// scripts/build-clubs.mjs and marked against today's date by clubs.js.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import {
  applicationDates,
  applicationStatus,
  formatWhen,
  formatYear,
  isPast,
  todayInBerkeley,
} from '../../assets/js/site/bg-cycle.js';
import { DATA, ROOT, renderCycle } from '../../scripts/build-clubs.mjs';
import { checkCycle } from '../../scripts/validate-data.mjs';

const data = JSON.parse(readFileSync(join(ROOT, DATA), 'utf8'));

const cycle = (overrides = {}) => ({
  year: '2027-2028',
  guide: 'https://example.edu/guide',
  application: 'https://example.edu/apply',
  timeline: [
    { when: '2027-04-02', label: 'Application opens', kind: 'opens' },
    { when: '2027-05-09', label: 'Application due', kind: 'due' },
    { when: '2027-06-28', label: 'Decisions' },
    { when: '2027-07', label: 'PREP tabling' },
  ],
  ...overrides,
});

test('formatting', () => {
  assert.equal(formatYear('2026-2027'), '2026–27');
  assert.equal(formatWhen('2026-05-10'), 'May 10, 2026');
  assert.equal(formatWhen('2026-07'), 'July 2026');
  assert.equal(todayInBerkeley(new Date('2026-12-01T05:00:00Z')), '2026-11-30');
});

test('a day is past the day after; a month once it ends', () => {
  assert.equal(isPast('2026-05-10', '2026-05-10'), false);
  assert.equal(isPast('2026-05-10', '2026-05-11'), true);
  assert.equal(isPast('2026-07', '2026-07-31'), false);
  assert.equal(isPast('2026-07', '2026-08-01'), true);
});

test('application status: upcoming, open through the due date, then closed', () => {
  const c = cycle();
  assert.deepEqual(applicationDates(c), { opens: '2027-04-02', due: '2027-05-09' });
  assert.equal(applicationStatus(c, '2027-04-01'), 'upcoming');
  assert.equal(applicationStatus(c, '2027-04-02'), 'open');
  assert.equal(applicationStatus(c, '2027-05-09'), 'open');
  assert.equal(applicationStatus(c, '2027-05-10'), 'closed');
});

test('renderCycle writes the timeline, the dates, and both links', () => {
  const html = renderCycle(cycle(), '\t');
  assert.match(html, /Here is the 2027–28 cycle\./);
  assert.match(html, /<li data-when="2027-05-09" class="bg-timeline-key">/);
  assert.match(html, /<span class="bg-when">July 2027<\/span>/);
  assert.match(html, /data-opens="2027-04-02" data-due="2027-05-09"/);
  assert.match(
    html,
    /href="https:\/\/example\.edu\/apply" data-bg-apply-link>2027–28 application</,
  );
  assert.match(
    html,
    /href="https:\/\/example\.edu\/guide" data-bg-guide-link>Read the 2027–28 guide</,
  );
  for (const line of html.split('\n')) assert.match(line, /^\t/);
});

test('the real cycle passes its checks while it is current', () => {
  assert.deepEqual(checkCycle(data.cycle, '2026-11-30'), []);
});

test('validator catches broken cycles and warns when one is a year old', () => {
  const messages = (c, today = '2027-06-01') =>
    checkCycle(c, today)
      .map((i) => `${i.level}: ${i.message}`)
      .join('\n');
  assert.equal(messages(cycle()), '');

  const noDue = cycle();
  noDue.timeline[1] = { when: '2027-05-09', label: 'Application due' };
  assert.match(messages(noDue), /error: 0 steps have kind "due"/);

  const backwards = cycle();
  backwards.timeline[1].when = '2027-03-01';
  assert.match(
    messages(backwards),
    /error: "Application due" \(2027-03-01\) comes before "Application opens"/,
  );
  assert.match(messages(backwards), /error: the application is due \(2027-03-01\) before it opens/);

  const fake = cycle();
  fake.timeline[0].when = '2027-02-30';
  assert.match(messages(fake), /error: "2027-02-30" is not a real date/);

  const monthOnly = cycle();
  monthOnly.timeline[1].when = '2027-05';
  assert.match(messages(monthOnly), /error: the "due" step needs a full date/);

  assert.match(
    messages(cycle(), '2028-05-01'),
    /warning: the 2027-2028 application closed 2027-05-09, almost a year ago/,
  );
});
