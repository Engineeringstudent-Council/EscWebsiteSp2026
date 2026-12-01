#!/usr/bin/env node
// Writes the Blue & Gold directory into blueandgold.html from data/clubs.json.
//
//   npm run build:clubs            rewrite the generated parts of the page
//   npm run build:clubs -- --check exit 1 if the page is out of date
//
// Only the text between markers is generated:
//   <!-- clubs:start --> ... <!-- clubs:end -->     the directory
//   <!-- cycle:start --> ... <!-- cycle:end -->     the timeline and how to apply
//   <!-- clubs-count:start -->51<!-- clubs-count:end -->, and likewise
//   clubs-year, clubs-updated, and cycle-year       short bits of text
// Links with data-cycle-guide get the current guide's URL.
// Everything is plain HTML, so it works without JavaScript and is seen by
// site search and search engines. assets/js/site/clubs.js adds the search
// box, the category filters, and marks the timeline against today's date.

import { readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { applicationDates, formatWhen, formatYear } from '../assets/js/site/bg-cycle.js';

export const ROOT = fileURLToPath(new URL('..', import.meta.url));
export const PAGE = 'blueandgold.html';
export const DATA = 'data/clubs.json';

/** Matches one generated block, keeping the markers. */
const block = (name) =>
  new RegExp(`(<!-- ${name}:start -->)[\\s\\S]*?(\\n?[\\t ]*<!-- ${name}:end -->)`);
/** Matches every inline marker pair with this name. */
const inline = (name) =>
  new RegExp(`(<!-- ${name}:start -->)[\\s\\S]*?(<!-- ${name}:end -->)`, 'g');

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

/** The timeline and the "how to apply" panel for the current cycle. */
export function renderCycle(cycle, indent = '') {
  const year = formatYear(cycle.year);
  const { opens, due } = applicationDates(cycle);
  const steps = cycle.timeline.map((step) => {
    const key = step.kind === 'due' ? ' class="bg-timeline-key"' : '';
    return [
      `${indent}\t<li data-when="${step.when}"${key}>`,
      `${indent}\t\t<span class="bg-when">${formatWhen(step.when)}</span>`,
      `${indent}\t\t<span class="bg-what">${escapeHtml(step.label)}</span>`,
      `${indent}\t</li>`,
    ].join('\n');
  });
  return [
    `${indent}<p>Certification runs on a yearly cycle. Here is the ${year} cycle.</p>`,
    `${indent}<ol class="bg-timeline" data-bg-timeline>`,
    ...steps,
    `${indent}</ol>`,
    `${indent}<div class="bg-apply" data-bg-apply data-year="${year}" data-opens="${opens}" data-due="${due}">`,
    `${indent}\t<div>`,
    `${indent}\t\t<h3>Applying for ${year}</h3>`,
    `${indent}\t\t<p data-bg-apply-status>The ${year} application opens ${formatWhen(opens)} and is due ${formatWhen(due)}. Each year’s application opens in the spring, and this page links it as soon as it does.</p>`,
    `${indent}\t</div>`,
    `${indent}\t<div class="gd-actions bg-apply-actions">`,
    `${indent}\t\t<a class="gd-btn gd-btn--primary" href="${escapeHtml(cycle.application)}" data-bg-apply-link>${year} application</a>`,
    `${indent}\t\t<a class="gd-btn" href="${escapeHtml(cycle.guide)}" data-bg-guide-link>Read the ${year} guide</a>`,
    `${indent}\t</div>`,
    `${indent}</div>`,
  ].join('\n');
}

/** Replace one generated block, matching the start marker's indentation. */
function fillBlock(html, name, render) {
  const re = block(name);
  const match = re.exec(html);
  if (!match) throw new Error(`${PAGE} is missing <!-- ${name}:start --> ... <!-- ${name}:end -->`);
  const lineStart = html.lastIndexOf('\n', match.index) + 1;
  const indent = /^[\t ]*/.exec(html.slice(lineStart, match.index))[0];
  return html.replace(
    re,
    (_, start) => `${start}\n${render(indent)}\n${indent}<!-- ${name}:end -->`,
  );
}

/** Replace every inline marker pair with this name. Throws if there are none. */
function fillInline(html, name, value) {
  const re = inline(name);
  if (!re.test(html)) throw new Error(`${PAGE} is missing <!-- ${name}:start --> markers`);
  return html.replace(inline(name), (_, start, end) => `${start}${value}${end}`);
}

/** Return `html` with the generated parts replaced. Throws if a marker is missing. */
export function applyToPage(html, data) {
  let out = fillBlock(html, 'clubs', (indent) => renderDirectory(data, indent));
  out = fillBlock(out, 'cycle', (indent) => renderCycle(data.cycle, indent));
  out = fillInline(out, 'clubs-count', data.clubs.length);
  out = fillInline(out, 'clubs-year', formatYear(data.year));
  out = fillInline(out, 'clubs-updated', formatWhen(data.updated));
  out = fillInline(out, 'cycle-year', formatYear(data.cycle.year));
  return out.replace(
    /href="[^"]*"(?= data-cycle-guide)/g,
    `href="${escapeHtml(data.cycle.guide)}"`,
  );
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
