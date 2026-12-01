// Committee cards on execs.html link to their members on the board below
// (assets/js/site/committees.js). These keep the markup and helpers honest.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { ROOT } from '../../scripts/site-pages.mjs';
import { initials, joinNames } from '../../assets/js/site/committees.js';

const html = readFileSync(join(ROOT, 'execs.html'), 'utf8');

test('initials take the first and last name', () => {
  assert.equal(initials('Christopher Chhim'), 'CC');
  assert.equal(initials('  yitzel   gutierrez '), 'YG');
  assert.equal(initials('Mary Ann Smith'), 'MS');
  assert.equal(initials('Adriel'), 'A');
  assert.equal(initials(''), '');
  assert.equal(initials(undefined), '');
});

test('joinNames reads naturally for one, two, or more people', () => {
  assert.equal(joinNames([]), '');
  assert.equal(joinNames(['Gilbert Shen']), 'Gilbert');
  assert.equal(joinNames(['Anqi Tao', 'Nicole Guan']), 'Anqi and Nicole');
  assert.equal(joinNames(['A One', 'B Two', 'C Three']), 'A, B, and C');
});

test('every committee card links to a roster heading that exists', () => {
  const links = [...html.matchAll(/class="committee-link" href="#([a-z-]+)"/g)].map((m) => m[1]);
  assert.equal(links.length, 6, 'six committee cards');
  for (const id of links) {
    assert.match(html, new RegExp(`<h3 class="roster-heading" id="${id}" tabindex="-1">`), id);
  }
  assert.equal(new Set(links).size, links.length, 'no two cards share a roster');
});

test('every roster section is labelled by its own heading', () => {
  const sections = [
    ...html.matchAll(
      /<section class="committee-roster" aria-labelledby="([a-z-]+)">\s*<h3 class="roster-heading" id="([a-z-]+)"/g,
    ),
  ];
  const all = html.match(/<section class="committee-roster"/g) ?? [];
  assert.equal(sections.length, all.length, 'each roster opens with its heading');
  for (const [, labelledBy, id] of sections) assert.equal(labelledBy, id);
});
