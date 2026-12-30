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
import { selectAll, selectOne } from 'css-select';
import { removeElement, textContent } from 'domutils';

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

/** Every element under `root` matching `selector`, in document order. */
export const all = (root, selector) => selectAll(selector, root, options(root));

/** The first element under `root` matching `selector`, or null. */
export const one = (root, selector) => selectOne(selector, root, options(root));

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
