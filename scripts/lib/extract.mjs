// Pulls searchable content out of one HTML page.
//
// A page becomes a title, a description, and a list of sections. Each section
// is a heading plus the text that follows it until the next heading, so a
// search can drop you at "Housing › Emergency Housing" rather than just the
// top of the page.

import { all, attr, childElements, one, parseHtml, remove, text } from './dom.mjs';
import { clean } from './text.mjs';

// Chrome that repeats on every page (or isn't content at all).
const STRIP = [
  'script',
  'style',
  'noscript',
  'template',
  'svg',
  'iframe',
  'object',
  'form',
  'select',
  'header#header',
  '#header',
  '#nav',
  '#titleBar',
  '#navPanel',
  'footer',
  '#footer',
  '.copyright',
  '[hidden]',
  '[aria-hidden="true"]',
  '[data-search-ignore]',
].join(',');

const HEADING = new Set(['h1', 'h2', 'h3', 'h4']);
const MAX_HEADING = 100;

/** FAQ pages use <button class="accordion">Question</button> as headings. */
function isHeading(el) {
  return (
    HEADING.has(el.name) || (el.name === 'button' && /\baccordion\b/.test(attr(el, 'class') ?? ''))
  );
}

const BLOCK = new Set([
  'p',
  'div',
  'li',
  'ul',
  'ol',
  'section',
  'article',
  'br',
  'tr',
  'td',
  'th',
  'table',
  'header',
  'blockquote',
  'dd',
  'dt',
  'center',
  'button',
  'hr',
]);

/**
 * @param {string} html
 * @returns {{
 *   htmlTitle: string, firstHeading: string, metaDescription: string, metaKeywords: string,
 *   robotsNoindex: boolean, intro: string,
 *   sections: {heading: string, id: string|null, text: string, href: string|null}[],
 *   links: {href: string, label: string}[]
 * }}
 */
export function extractPage(html) {
  const doc = parseHtml(html);
  const meta = (name) => attr(one(doc, `meta[name="${name}"]`), 'content');

  const htmlTitle = clean(text(one(doc, 'head > title')));
  const metaDescription = clean(meta('description'));
  const metaKeywords = clean(meta('keywords'));
  const robotsNoindex = /noindex/i.test(meta('robots') ?? '');

  // Links are collected before stripping so the crawler can follow them.
  const links = all(doc, 'body a[href]')
    .map((a) => ({ href: (attr(a, 'href') ?? '').trim(), label: clean(text(a)) }))
    .filter((link) => link.href);

  all(doc, STRIP).forEach(remove);
  for (const el of all(doc, '[style]')) {
    if (/display\s*:\s*none/i.test(attr(el, 'style'))) remove(el);
  }

  const main = one(doc, '#main') ?? one(doc, '#page-wrapper') ?? one(doc, 'body');
  const firstHeading = clean(
    text(one(main, 'header.major h1, header.major h2') ?? one(main, 'h1, h2')),
  );

  const sections = [];
  let intro = '';
  let current = null;
  const append = (text) => {
    if (current) current.text += text;
    else intro += text;
  };

  const walk = (node) => {
    for (const child of node.children ?? []) {
      if (child.type === 'text') {
        append(child.data);
      } else if (child.type === 'tag') {
        // Some pages style whole paragraphs as <h3>; those are content, not headings.
        const heading = isHeading(child) ? clean(text(child)) : '';
        if (heading && heading.length <= MAX_HEADING) {
          const anchors = childElements(child, 'a');
          const onlyLink = anchors.length === 1 && clean(text(anchors[0])) === heading;
          current = {
            heading,
            id: attr(child, 'id') ?? null,
            text: '',
            href: onlyLink ? (attr(anchors[0], 'href') ?? '').trim() || null : null,
          };
          sections.push(current);
          continue;
        }
        const block = BLOCK.has(child.name);
        if (block) append(' ');
        if (child.name === 'img') append(' ');
        walk(child);
        if (block) append(' ');
      }
    }
  };
  walk(main);

  return {
    htmlTitle,
    firstHeading,
    metaDescription,
    metaKeywords,
    robotsNoindex,
    intro: clean(intro),
    sections: sections.map((section) => ({ ...section, text: clean(section.text) })),
    links,
  };
}
