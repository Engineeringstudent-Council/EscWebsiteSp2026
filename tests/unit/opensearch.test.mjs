// opensearch.xml lets browsers add the site as an address-bar search engine.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { all, attr, one, parseHtml, parseXml, text } from '../../scripts/lib/dom.mjs';

const ROOT = fileURLToPath(new URL('../../', import.meta.url));
const SITE = 'https://esc.studentorg.berkeley.edu';
const xml = readFileSync(join(ROOT, 'opensearch.xml'), 'utf8');
const doc = parseXml(xml);

/** Text of an element that must appear exactly once. */
function onlyText(selector) {
  const found = all(doc, selector);
  assert.equal(found.length, 1, `expected one ${selector}, found ${found.length}`);
  return text(found[0]);
}

function hasXmllint() {
  try {
    execFileSync('xmllint', ['--version'], { stdio: 'ignore' });
    return true;
  } catch {
    return false;
  }
}

test(
  'opensearch.xml is well-formed XML',
  { skip: !hasXmllint() && 'xmllint not installed' },
  () => {
    execFileSync('xmllint', ['--noout', join(ROOT, 'opensearch.xml')], { stdio: 'pipe' });
  },
);

test('opensearch.xml is an OpenSearch 1.1 description with the required fields', () => {
  assert.match(xml, /^<\?xml version="1\.0" encoding="UTF-8"\?>/);
  const roots = all(doc, 'OpenSearchDescription');
  assert.equal(roots.length, 1);
  assert.equal(attr(roots[0], 'xmlns'), 'http://a9.com/-/spec/opensearch/1.1/');
  const shortName = onlyText('ShortName');
  assert.equal(shortName, 'ESC Berkeley');
  assert.ok(shortName.length <= 16, 'ShortName is at most 16 characters');
  const description = onlyText('Description');
  assert.ok(description.length > 0 && description.length <= 1024);
  assert.equal(onlyText('InputEncoding'), 'UTF-8');
});

test('the search URL uses the production origin and {searchTerms}', () => {
  const html = all(doc, 'Url[type="text/html"]');
  assert.equal(html.length, 1);
  const template = attr(html[0], 'template');
  assert.equal(template, `${SITE}/?search={searchTerms}`);
  // It must match the origin the search index is built for.
  const index = JSON.parse(readFileSync(join(ROOT, 'assets/search/index.json'), 'utf8'));
  assert.equal(new URL(template.replace('{searchTerms}', 'x')).origin, index.site);
  assert.equal(
    attr(one(doc, 'Url[rel="self"]'), 'template'),
    `${SITE}/opensearch.xml`,
    'self link points at this file',
  );
  assert.equal(onlyText('moz\\:SearchForm'), `${SITE}/`);
});

test('every icon points at a file that exists', () => {
  const images = all(doc, 'Image');
  assert.ok(images.length >= 1);
  for (const el of images) {
    const url = text(el).trim();
    assert.ok(url.startsWith(`${SITE}/`), url);
    assert.ok(existsSync(join(ROOT, url.slice(SITE.length + 1))), url);
    assert.ok(Number(attr(el, 'width')) > 0 && Number(attr(el, 'height')) > 0);
  }
});

test('the homepage advertises the description', () => {
  const home = parseHtml(readFileSync(join(ROOT, 'index.html'), 'utf8'));
  const links = all(home, 'head link[rel="search"]');
  assert.equal(links.length, 1);
  const [link] = links;
  assert.equal(attr(link, 'type'), 'application/opensearchdescription+xml');
  assert.equal(attr(link, 'title'), 'ESC Berkeley');
  assert.equal(attr(link, 'href'), 'opensearch.xml');
});
