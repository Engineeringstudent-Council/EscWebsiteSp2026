// scripts/lib/dom.mjs is what the search index, link previews and static
// accessibility checks read pages through, so its edge cases are pinned here.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  all,
  attr,
  childElements,
  one,
  outerHtml,
  parseHtml,
  parseXml,
  remove,
  text,
} from '../../scripts/lib/dom.mjs';

test('links inside <noscript> stay text, as in a browser with scripting on', () => {
  const doc = parseHtml('<body><noscript><a href="x.html">x</a></noscript><a href="y.html">y</a>');
  assert.deepEqual(
    all(doc, 'a[href]').map((a) => attr(a, 'href')),
    ['y.html'],
  );
});

test('matches come back in document order, whichever selector found them', () => {
  const doc = parseHtml('<h2>first</h2><h1>second</h1>');
  assert.deepEqual(all(doc, 'h1, h2').map(text), ['first', 'second']);
  assert.equal(text(one(doc, 'h1, h2')), 'first');
});

test('selectors reach inside <template>, however deep, in document order', () => {
  const doc = parseHtml(
    '<i id="a"></i><template><i id="b"></i><template><i id="c"></i></template></template><i id="d"></i>',
  );
  assert.deepEqual(
    all(doc, 'i').map((el) => attr(el, 'id')),
    ['a', 'b', 'c', 'd'],
  );
  assert.equal(attr(one(doc, '#c'), 'id'), 'c');
});

test('missing elements and attributes read as empty instead of throwing', () => {
  const none = one(parseHtml('<p>hi</p>'), 'h1');
  assert.equal(none, null);
  assert.equal(text(none), '');
  assert.equal(attr(none, 'id'), undefined);
  assert.deepEqual(childElements(none), []);
});

test('childElements returns direct children only', () => {
  const ul = one(parseHtml('<ul><li>a<ul><li>b</li></ul></li><li>c</li></ul>'), 'ul');
  assert.equal(childElements(ul, 'li').length, 2);
});

test('remove detaches an element and its contents', () => {
  const doc = parseHtml('<main>keep<form>drop <b>this</b></form></main>');
  all(doc, 'form, b').forEach(remove);
  assert.equal(text(one(doc, 'main')), 'keep');
});

test('outerHtml keeps an empty alt visible, so messages are not misleading', () => {
  const img = one(parseHtml('<img src="a.png" alt="">'), 'img');
  assert.equal(outerHtml(img), '<img src="a.png" alt="">');
});

test('XML keeps tag case and namespaced names', () => {
  const doc = parseXml('<Root><Url rel="self"/><moz:Form>f</moz:Form></Root>');
  assert.equal(attr(one(doc, 'Url[rel="self"]'), 'rel'), 'self');
  assert.equal(one(doc, 'url'), null);
  assert.equal(text(one(doc, 'moz\\:Form')), 'f');
});
