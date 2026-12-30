// Accessibility checks on the HTML source of every live page. They run in
// milliseconds, without a browser, so an editor gets a precise message
// ("about.html: <img src=...> has no alt") before CI's browser suites run.
// The browser suites (tests/e2e/a11y*.spec.mjs) check the rendered page.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { join } from 'node:path';
import { all, attr, one, outerHtml, parseHtml, text } from '../../scripts/lib/dom.mjs';
import { ROOT, discoverPages } from '../../scripts/site-pages.mjs';

const { pages } = await discoverPages();
const docs = await Promise.all(
  pages.map(async (page) => {
    const html = await readFile(join(ROOT, page), 'utf8');
    return { page, doc: parseHtml(html.replace(/<!--[\s\S]*?-->/g, '')) };
  }),
);

/** Collect "page: problem" lines from a per-page check. */
function problems(check) {
  return docs.flatMap(({ page, doc }) => check(doc).map((p) => `${page}: ${p}`));
}

const snippet = (el) => outerHtml(el).replace(/\s+/g, ' ').slice(0, 100);

test('every page declares English', () => {
  assert.deepEqual(
    problems((doc) => (attr(one(doc, 'html'), 'lang') === 'en' ? [] : ['<html> needs lang="en"'])),
    [],
  );
});

test('no page stops people zooming', () => {
  const blocked = /user-scalable\s*=\s*(no|0)|maximum-scale\s*=\s*1(\.0)?\b/i;
  assert.deepEqual(
    problems((doc) =>
      all(doc, 'meta[name="viewport"]')
        .filter((m) => blocked.test(attr(m, 'content') ?? ''))
        .map(() => 'the viewport meta blocks zooming; use width=device-width, initial-scale=1'),
    ),
    [],
  );
});

test('every page has a title, and no two pages share one', () => {
  const seen = new Map();
  const out = problems((doc) => {
    const title = text(one(doc, 'title')).trim();
    return title ? [] : ['<title> is empty'];
  });
  for (const { page, doc } of docs) {
    const title = text(one(doc, 'title')).trim();
    if (!title) continue;
    if (seen.has(title)) out.push(`${page}: same <title> as ${seen.get(title)} ("${title}")`);
    else seen.set(title, page);
  }
  assert.deepEqual(out, []);
});

test('every page has one <main id="main"> and one <h1>', () => {
  assert.deepEqual(
    problems((doc) => {
      const out = [];
      const mains = all(doc, 'main, [role="main"]');
      if (mains.length !== 1) out.push(`expected 1 <main>, found ${mains.length}`);
      else if (attr(mains[0], 'id') !== 'main')
        out.push('<main> needs id="main" (the skip link targets it)');
      const h1 = all(doc, 'h1').length;
      if (h1 !== 1) out.push(`expected 1 <h1>, found ${h1}`);
      return out;
    }),
    [],
  );
});

test('every image has alt text, and none of it is filler', () => {
  const filler = /^(image|picture|photo|img|avatar|untitled|logo)$/i;
  assert.deepEqual(
    problems((doc) =>
      all(doc, 'img').flatMap((img) => {
        const alt = attr(img, 'alt');
        if (alt === undefined) return [`${snippet(img)} has no alt`];
        if (filler.test(alt.trim())) return [`${snippet(img)} has filler alt "${alt}"`];
        return [];
      }),
    ),
    [],
  );
});

test('every embed has a title', () => {
  assert.deepEqual(
    problems((doc) =>
      all(doc, 'iframe')
        .filter((f) => !(attr(f, 'title') ?? '').trim())
        .map((f) => `${snippet(f)} needs a title`),
    ),
    [],
  );
});

test('no links go nowhere', () => {
  assert.deepEqual(
    problems((doc) =>
      all(doc, 'a[href="#"]')
        .filter((a) => !attr(a, 'role'))
        .map((a) => `${snippet(a)} links to "#"`),
    ),
    [],
  );
});

test('no element is pushed ahead in the Tab order', () => {
  assert.deepEqual(
    problems((doc) =>
      all(doc, '[tabindex]')
        .filter((el) => Number(attr(el, 'tabindex')) > 0)
        .map((el) => `${snippet(el)} has a positive tabindex`),
    ),
    [],
  );
});

test('ids are unique on each page', () => {
  assert.deepEqual(
    problems((doc) => {
      const counts = new Map();
      for (const el of all(doc, '[id]')) {
        const id = attr(el, 'id');
        counts.set(id, (counts.get(id) ?? 0) + 1);
      }
      return [...counts].filter(([, n]) => n > 1).map(([id, n]) => `id="${id}" is used ${n} times`);
    }),
    [],
  );
});

test('every live page links its footer in from the shared include', () => {
  // Most pages share bottom-bar.js's footer; index.html and execs.html share
  // their own smaller one (assets/js/main-footer.js) instead. Either way,
  // help and contact details are always in the same place (WCAG 3.2.6).
  assert.deepEqual(
    problems((doc) => {
      if (one(doc, 'script[src$="bottom-bar.js"], script[src$="main-footer.js"]')) return [];
      return one(doc, 'footer#footer a[href$="accessibility.html"]')
        ? []
        : [
            'include <script src="assets/js/bottom-bar.js"></script> (or main-footer.js) instead of a hard-coded footer',
          ];
    }),
    [],
  );
});
