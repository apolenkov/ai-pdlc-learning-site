import assert from 'node:assert/strict';
import test from 'node:test';

import {
  decodeEntities,
  elementBodies,
  withoutComments,
  withoutElements,
  withoutTags,
} from './html-text.ts';

await test('withoutTags keeps the text and a bracket that opens no tag', () => {
  assert.equal(withoutTags('<p>One <b class="x">two</b></p>'), 'One two');
  assert.equal(withoutTags('<li>One</li><li>two</li>', ' '), ' One  two ');
  assert.equal(withoutTags('<scr<b>ipt>x'), 'ipt>x');
  assert.equal(withoutTags('1 < 2, no tag here'), '1 < 2, no tag here');
});

await test('withoutComments drops comments, also one assembled from the pieces', () => {
  assert.equal(withoutComments('a<!-- one\ntwo -->b'), 'ab');
  assert.equal(withoutComments('a<!-<!-- x -->- y -->b'), 'ab');
  assert.equal(withoutComments('a<!-- open'), 'a<!-- open');
});

await test('withoutElements drops the named elements in any case, with attributes and a loose end tag', () => {
  const html = '<style>s</style><SCRIPT src="x">1</SCRIPT >text<pre>code</pre>';
  assert.equal(withoutElements(html, ['script', 'style']), 'text<pre>code</pre>');
  assert.equal(withoutElements('a<svg><b>1</b></svg>b', ['svg'], ' '), 'a b');
  assert.equal(withoutElements('<scr<script></script>ipt>1</script>', ['script']), '');
});

await test('elementBodies returns the content of every element with the name', () => {
  const html = '<script>one</script><script type="module">two</script ><p>three</p>';
  assert.deepEqual(elementBodies(html, 'script'), ['one', 'two']);
  assert.deepEqual(elementBodies(html, 'style'), []);
});

await test('decodeEntities decodes once', () => {
  assert.equal(decodeEntities('&amp;lt;b&amp;gt; &lt;b&gt;'), '&lt;b&gt; <b>');
  assert.equal(decodeEntities('&#171;&#xAB;&laquo;&nbsp;&unknown;'), '«««\u00a0&unknown;');
});
