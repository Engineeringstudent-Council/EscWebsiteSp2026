// The Blue & Gold directory: data/clubs.json -> scripts/build-clubs.mjs ->
// blueandgold.html, filtered in the browser by assets/js/site/clubs.js.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import {
  DATA,
  PAGE,
  ROOT,
  applyToPage,
  displayUrl,
  escapeHtml,
  monogram,
  renderDirectory,
  searchText,
} from '../../scripts/build-clubs.mjs';
import { checkClubs } from '../../scripts/validate-data.mjs';
import { matches, normalize } from '../../assets/js/site/clubs.js';

const data = JSON.parse(readFileSync(join(ROOT, DATA), 'utf8'));
const page = readFileSync(join(ROOT, PAGE), 'utf8');

const sample = () => ({
  year: '2026-2027',
  updated: '2026-11-30',
  source: 'https://example.edu/',
  categories: [
    { id: 'competition', name: 'Competition teams', description: 'Teams that compete.' },
    { id: 'honor', name: 'Honor societies', description: 'Societies that honor.' },
  ],
  clubs: [
    {
      id: 'star',
      name: 'Space Technologies and Rocketry',
      short: 'STAR',
      category: 'competition',
      url: 'https://stars.studentorg.berkeley.edu/',
      keywords: 'rockets launch',
    },
    { id: 'cheme-car', name: 'ChemE Car', category: 'competition' },
    {
      id: 'hkn',
      name: 'Eta Kappa Nu',
      short: 'HKN',
      category: 'honor',
      url: 'https://hkn.eecs.berkeley.edu/',
    },
  ],
});

test('blueandgold.html is up to date with data/clubs.json (npm run build:clubs)', () => {
  assert.equal(applyToPage(page, data), page);
});

test('the page lists every club exactly once, under its category', () => {
  for (const club of data.clubs) {
    const found = page.match(new RegExp(`id="club-${club.id}"`, 'g')) ?? [];
    assert.equal(found.length, 1, club.id);
  }
  const cards = page.match(/class="bg-club"/g) ?? [];
  assert.equal(cards.length, data.clubs.length);
  assert.match(
    page,
    new RegExp(`<!-- clubs-count:start -->${data.clubs.length}<!-- clubs-count:end -->`),
  );
});

test('the club data passes its own cross-checks', () => {
  assert.deepEqual(checkClubs(data), []);
});

test('renderDirectory groups clubs by category in data order and skips empty ones', () => {
  const doc = sample();
  doc.categories.push({ id: 'empty', name: 'Empty', description: 'Nothing here yet.' });
  const html = renderDirectory(doc, '\t');
  const order = [...html.matchAll(/id="(club-[a-z-]+|cat-[a-z]+)"/g)].map((m) => m[1]);
  assert.deepEqual(order, [
    'cat-competition',
    'club-star',
    'club-cheme-car',
    'cat-honor',
    'club-hkn',
  ]);
  assert.doesNotMatch(html, /cat-empty/);
  assert.match(html, /Competition teams <span class="bg-cat-count">2<\/span>/);
  for (const line of html.split('\n')) assert.match(line, /^\t/);
});

test('a club with a website is a new-tab link; one without is plain text', () => {
  const html = renderDirectory(sample());
  assert.match(
    html,
    /<a class="bg-club-card" href="https:\/\/stars\.studentorg\.berkeley\.edu\/" target="_blank" rel="noopener">/,
  );
  assert.match(
    html,
    /stars\.<wbr>studentorg\.<wbr>berkeley\.<wbr>edu<span class="gd-visually-hidden"> \(opens in a new tab\)<\/span>/,
  );
  assert.match(html, /<div class="bg-club-card">.*ChemE Car.*No website right now/);
});

test('text from the data is escaped', () => {
  const doc = sample();
  doc.clubs[0].name = 'Rockets <script>alert(1)</script> & "Friends"';
  const html = renderDirectory(doc);
  assert.doesNotMatch(html, /<script>/);
  assert.match(html, /Rockets &lt;script&gt;alert\(1\)&lt;\/script&gt; &amp; &quot;Friends&quot;/);
  assert.equal(escapeHtml(`<a href="x">&</a>`), '&lt;a href=&quot;x&quot;&gt;&amp;&lt;/a&gt;');
});

test('applyToPage fills every marker, keeps indentation, and needs the markers', () => {
  const doc = sample();
  doc.cycle = {
    year: '2027-2028',
    guide: 'https://example.edu/guide-2027',
    application: 'https://example.edu/apply',
    timeline: [
      { when: '2027-04-02', label: 'Application opens', kind: 'opens' },
      { when: '2027-05-09', label: 'Application due', kind: 'due' },
    ],
  };
  const html = [
    '<p><!-- clubs-count:start -->0<!-- clubs-count:end --> clubs in <!-- clubs-year:start -->x<!-- clubs-year:end --></p>',
    '<p>Checked <!-- clubs-updated:start -->x<!-- clubs-updated:end -->.</p>',
    '<a href="https://old.example/guide" data-cycle-guide><!-- cycle-year:start -->x<!-- cycle-year:end --> guide</a>',
    '\t\t<!-- clubs:start -->',
    '\t\t<!-- clubs:end -->',
    '\t<!-- cycle:start -->',
    '\t<!-- cycle:end -->',
  ].join('\n');
  const out = applyToPage(html, doc);
  assert.match(out, /<!-- clubs-count:start -->3<!-- clubs-count:end -->/);
  assert.match(out, /<!-- clubs-year:start -->2026–27<!-- clubs-year:end -->/);
  assert.match(out, /<!-- clubs-updated:start -->November 30, 2026<!-- clubs-updated:end -->/);
  assert.match(
    out,
    /href="https:\/\/example\.edu\/guide-2027" data-cycle-guide><!-- cycle-year:start -->2027–28<!-- cycle-year:end -->/,
  );
  assert.match(out, /\n\t\t<section class="bg-cat" id="cat-competition"/);
  assert.match(out, /\n\t<ol class="bg-timeline" data-bg-timeline>/);
  assert.match(out, /\n\t<!-- cycle:end -->$/);
  assert.equal(applyToPage(out, doc), out, 'running twice changes nothing');
  assert.throws(() => applyToPage('<p>no markers</p>', doc), /clubs:start/);
  assert.throws(
    () =>
      applyToPage(
        '<!-- clubs:start --><!-- clubs:end --><!-- cycle:start --><!-- cycle:end -->',
        doc,
      ),
    /clubs-count/,
  );
});

test('display helpers', () => {
  assert.equal(displayUrl('https://www.example.org/'), 'example.org');
  assert.equal(displayUrl('https://asce.berkeley.edu/timber-strong/'), 'asce.berkeley.edu');
  assert.equal(monogram({ name: 'Space Technologies and Rocketry', short: 'STAR' }), 'STAR');
  assert.equal(monogram({ name: 'Concrete Canoe', short: 'Canoe' }), 'Canoe');
  assert.equal(monogram({ name: 'Steel Bridge Competition Team', short: 'Steel Bridge' }), 'SBC');
  assert.equal(monogram({ name: 'Society of Women Engineers' }), 'SWE');
  assert.equal(monogram({ name: 'GeoWall at Berkeley' }), 'GWB');
  assert.equal(monogram({ name: 'ASCE Sustainable Solutions', mark: 'CSS' }), 'CSS');
  assert.equal(
    searchText('Café', 'XR@B', null, 'Design, make, hack'),
    'cafe xr@b design make hack',
  );
});

test('directory matching: every word must start a word, accents and case ignored', () => {
  const star = searchText(
    'Space Technologies and Rocketry',
    'STAR',
    'rockets launch',
    'Competition teams',
  );
  assert.equal(normalize('  Rocketry!! '), 'rocketry');
  assert.ok(matches(star, ''));
  assert.ok(matches(star, 'rock'));
  assert.ok(matches(star, 'ROCKETS'));
  assert.ok(matches(star, 'space rock'));
  assert.ok(matches(star, 'star'));
  assert.ok(matches(star, 'competition'));
  assert.ok(!matches(star, 'ocket'), 'middle-of-word matches are too noisy');
  assert.ok(!matches(star, 'rockets canoe'), 'all words must match');
  assert.ok(matches(searchText('Extended Reality @ Berkeley', 'XR@B'), 'xr@b'));
});

test('real searches find the club people mean', () => {
  const find = (query) =>
    data.clubs
      .filter((club) => {
        const category = data.categories.find((c) => c.id === club.category);
        return matches(searchText(club.name, club.short, club.keywords, category.name), query);
      })
      .map((club) => club.id);
  assert.ok(find('rockets').includes('star'));
  assert.ok(find('solar car').includes('calsol'));
  assert.ok(find('swe').includes('swe'));
  assert.ok(find('honor').includes('hkn'));
  assert.ok(find('drones').includes('uav'));
  assert.deepEqual(find('zzz'), []);
});

test('validator catches bad club data', () => {
  const doc = sample();
  doc.year = '2026-2028';
  doc.clubs.push({ ...doc.clubs[0], id: 'STAR'.toLowerCase(), name: 'Dup' });
  doc.clubs.push({ id: 'lost', name: 'Lost club', category: 'nowhere' });
  doc.categories.push({ id: 'empty', name: 'Empty', description: 'Nothing here yet.' });
  const issues = checkClubs(doc);
  const messages = issues.map((i) => `${i.level}: ${i.message}`).join('\n');
  assert.match(messages, /error: "2026-2028" is not two consecutive years/);
  assert.match(messages, /error: duplicate id "star"/);
  assert.match(
    messages,
    /error: "https:\/\/stars.studentorg.berkeley.edu\/" is already the website of Space Technologies and Rocketry/,
  );
  assert.match(messages, /error: "nowhere" is not one of the categories/);
  assert.match(messages, /warning: no club is in "Empty"/);
});
