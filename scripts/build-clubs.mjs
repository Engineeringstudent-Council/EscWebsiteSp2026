#!/usr/bin/env node
// Writes the Blue & Gold directory into blueandgold.html from data/clubs.json.
//
//   npm run build:clubs            rewrite the generated parts of the page
//   npm run build:clubs -- --check exit 1 if the page is out of date
//
// The page keeps two kinds of markers, and only the text between them is
// generated:
//   <!-- clubs:start --> ... <!-- clubs:end -->              the directory
//   <!-- clubs-count:start -->51<!-- clubs-count:end -->     the club count
// The directory is plain HTML, so it works without JavaScript and is seen
// by site search and search engines. assets/js/site/clubs.js adds the
// search box and category filters on top.

import { readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

export const ROOT = fileURLToPath(new URL('..', import.meta.url));
export const PAGE = 'blueandgold.html';
export const DATA = 'data/clubs.json';

const BLOCK = /(<!-- clubs:start -->)[\s\S]*?(\n?[\t ]*<!-- clubs:end -->)/;
const COUNT = /(<!-- clubs-count:start -->)[\s\S]*?(<!-- clubs-count:end -->)/g;

/** Escape text for HTML element content and double-quoted attributes. */
export function escapeHtml(value) {
  return String(value)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

/** Lowercase, strip accents and punctuation: the form the filter matches on. */
export function searchText(...parts) {
  return parts
    .filter(Boolean)
    .join(' ')
    .normalize('NFKD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9@&]+/g, ' ')
    .trim();
}

/** "https://www.example.org/any/path" -> "example.org": what a card shows. */
export function displayUrl(url) {
  return new URL(url).hostname.replace(/^www\./, '');
}

/** Split CamelCase words so "GeoWall" gives initials G and W. */
function words(name) {
  return name
    .replace(/([a-z])([A-Z])/g, '$1 $2')
    .replace(/[^A-Za-z0-9@ ]/g, ' ')
    .split(/\s+/)
    .filter((w) => w && !/^(of|and|the|at|for|in|on)$/i.test(w));
}

/**
 * The few characters on the club's tile: its `mark` if set, otherwise its
 * abbreviation if short enough, otherwise up to three initials.
 */
export function monogram(club) {
  if (club.mark) return club.mark;
  const short = club.short?.replace(/\s/g, '');
  if (short && short.length <= 5) return short;
  return words(club.name)
    .slice(0, 3)
    .map((w) => w[0].toUpperCase())
    .join('');
}

function renderClub(club, category, pad) {
  const mark = monogram(club);
  const search = searchText(club.name, club.short, club.keywords, category.name);
  const inner = [
    `<span class="bg-club-mark" aria-hidden="true">${escapeHtml(mark)}</span>`,
    '<span class="bg-club-text">',
    `<span class="bg-club-name">${escapeHtml(club.name)}</span>`,
    // The abbreviation line only when it says more than the tile does.
    club.short && club.short.replace(/\s/g, '') !== mark
      ? `<span class="bg-club-short">${escapeHtml(club.short)}</span>`
      : '',
    club.url
      ? `<span class="bg-club-site">${escapeHtml(displayUrl(club.url)).replace(/\./g, '.<wbr>')}<span class="gd-visually-hidden"> (opens in a new tab)</span></span>`
      : '<span class="bg-club-site bg-club-site--none">No website right now</span>',
    '</span>',
  ].filter(Boolean);
  const body = club.url
    ? `<a class="bg-club-card" href="${escapeHtml(club.url)}" target="_blank" rel="noopener">${inner.join('')}</a>`
    : `<div class="bg-club-card">${inner.join('')}</div>`;
  return `${pad}<li class="bg-club" id="club-${club.id}" data-search="${escapeHtml(search)}">${body}</li>`;
}

/**
 * The directory's HTML. `indent` is the whitespace in front of the start
 * marker in the page, so the output lines up with the hand-written markup.
 */
export function renderDirectory(data, indent = '') {
  const lines = [];
  for (const category of data.categories) {
    const clubs = data.clubs.filter((c) => c.category === category.id);
    if (!clubs.length) continue;
    const id = `cat-${category.id}`;
    lines.push(
      `${indent}<section class="bg-cat" id="${id}" data-category="${category.id}" aria-labelledby="${id}-title">`,
      `${indent}\t<div class="bg-cat-head">`,
      `${indent}\t\t<h3 id="${id}-title">${escapeHtml(category.name)} <span class="bg-cat-count">${clubs.length}</span></h3>`,
      `${indent}\t\t<p>${escapeHtml(category.description)}</p>`,
      `${indent}\t</div>`,
      `${indent}\t<ul class="bg-clubs">`,
      ...clubs.map((club) => renderClub(club, category, `${indent}\t\t`)),
      `${indent}\t</ul>`,
      `${indent}</section>`,
    );
  }
  return lines.join('\n');
}

/** Return `html` with the generated parts replaced. Throws if a marker is missing. */
export function applyToPage(html, data) {
  const match = BLOCK.exec(html);
  if (!match) throw new Error(`${PAGE} is missing <!-- clubs:start --> ... <!-- clubs:end -->`);
  const lineStart = html.lastIndexOf('\n', match.index) + 1;
  const indent = /^[\t ]*/.exec(html.slice(lineStart, match.index))[0];
  let out = html.replace(
    BLOCK,
    (_, start) => `${start}\n${renderDirectory(data, indent)}\n${indent}<!-- clubs:end -->`,
  );
  if (!COUNT.test(out)) throw new Error(`${PAGE} is missing <!-- clubs-count:start --> markers`);
  COUNT.lastIndex = 0;
  out = out.replace(COUNT, (_, start, end) => `${start}${data.clubs.length}${end}`);
  return out;
}

const isMain = process.argv[1] && import.meta.url === new URL(`file://${process.argv[1]}`).href;
if (isMain) {
  const check = process.argv.includes('--check');
  const pagePath = join(ROOT, PAGE);
  const data = JSON.parse(readFileSync(join(ROOT, DATA), 'utf8'));
  const html = readFileSync(pagePath, 'utf8');
  const next = applyToPage(html, data);
  if (check) {
    if (next !== html) {
      console.error(`  ✗ ${PAGE} is out of date with ${DATA}. Run: npm run build:clubs`);
      process.exit(1);
    }
    console.log(`  ${PAGE} matches ${DATA} ✓`);
  } else {
    writeFileSync(pagePath, next);
    console.log(`  wrote ${data.clubs.length} clubs into ${PAGE}`);
  }
}
