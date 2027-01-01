// A small HTML/XML toolkit for the build scripts and static tests.
//
// It is the same stack cheerio is built on (parse5 for HTML, htmlparser2 for
// XML, css-select for selectors, domutils for text), used directly so the
// versions stay current. cheerio 1.2 pins older releases of each that carry
// security advisories. Pages parse exactly as a browser with scripting on
// would, so <noscript> content stays text rather than becoming markup.

import { parse, serializeOuter } from 'parse5';
import { adapter } from 'parse5-htmlparser2-tree-adapter';
import { parseDocument } from 'htmlparser2';
import { selectAll } from 'css-select';
import { removeElement, textContent, uniqueSort } from 'domutils';

/** Parse a full HTML document into a domhandler tree. */
export function parseHtml(html) {
  return parse(String(html ?? ''), { treeAdapter: adapter });
}

/** Parse an XML document. Tag and attribute names keep their case. */
export function parseXml(xml) {
  const doc = parseDocument(String(xml ?? ''), { xmlMode: true });
  doc.xml = true;
  return doc;
}

const options = (root) => (rootOf(root)?.xml ? { xmlMode: true } : undefined);

function rootOf(node) {
  let n = node;
  while (n?.parent) n = n.parent;
  return n;
}

/**
 * Every element under `root` matching `selector`, in document order. That
 * includes the contents of <template>, which css-select skips on its own:
 * the parser keeps them in a separate document inside the element.
 */
export function all(root, selector) {
  const scopes = [root];
  for (const scope of scopes) {
    for (const template of selectAll('template', scope, options(root))) {
      const content = template.children[0];
      if (content?.type === 'root') scopes.push(content);
    }
  }
  const found = scopes.flatMap((scope) => selectAll(selector, scope, options(root)));
  return scopes.length > 1 ? uniqueSort(found) : found;
}

/** The first element under `root` matching `selector`, or null. */
export const one = (root, selector) => all(root, selector)[0] ?? null;

/** Concatenated text of a node and its descendants ('' for null). */
export const text = (node) => (node ? textContent(node) : '');

/** An attribute's value, or undefined when the element or attribute is missing. */
export const attr = (el, name) => el?.attribs?.[name];

/** Direct element children of `el`, optionally only those with tag `name`. */
export const childElements = (el, name) =>
  (el?.children ?? []).filter(
    (child) => child.type === 'tag' && (name === undefined || child.name === name),
  );

/** Detach an element (and everything inside it) from the tree. */
export const remove = (el) => removeElement(el);

/** Outer HTML of a node, for error messages. */
export const outerHtml = (node) => serializeOuter(node, { treeAdapter: adapter });
