import '../../i18n/edition/russian.ts';

import assert from 'node:assert/strict';
import test from 'node:test';

import { addTerminalCopyButtons } from '../../../docs/pages/sdlc-development/guides/renderer/text/copy-buttons.ts';
import { GUIDE_IDS, renderGuide } from '../learner-guide/learner-guide-test-support.ts';

await test('the R-1 example preview stays out of the terminal enhancer', async () => {
  let previews = 0;
  for (const id of GUIDE_IDS) {
    const html = await renderGuide(id);
    for (const match of html.matchAll(/<pre class="example-preview"/gu)) {
      previews += 1;
      const rest = html.slice(match.index ?? 0);
      const tag = rest.slice(0, rest.indexOf('>') + 1);
      const inner = rest.slice(0, rest.indexOf('</pre>'));
      assert.match(tag, /aria-hidden="true"/u, `${id}: the preview is hidden from assistive tech`);
      assert.doesNotMatch(
        tag,
        /\btabindex/u,
        `${id}: the aria-hidden preview must not be focusable`,
      );
      assert.doesNotMatch(inner, /<code/u, `${id}: the preview is plain text, not a command block`);
    }
  }
  assert.ok(previews > 0, 'at least one guide renders a long-example preview');
});

await test('only a pre with a code child becomes a terminal block', () => {
  const preview = '<pre class="example-preview" aria-hidden="true">git status</pre>';
  assert.equal(
    addTerminalCopyButtons(preview),
    preview,
    'the preview must not get a second, dead copy button',
  );
  const focusable = '<pre tabindex="0"><code>git status</code></pre>';
  assert.equal(addTerminalCopyButtons(focusable), focusable, 'an example has its own button');
});

await test('a terminal block names its button by the first command and stays reachable by keyboard', () => {
  assert.equal(
    addTerminalCopyButtons('<pre><code>\n$ git commit -m "a &lt; b"\ngit push</code></pre>'),
    '<div class="terminal-copy"><div class="example-toolbar"><strong></strong><button type="button" class="copy-example" aria-label="Скопировать: git commit -m &quot;a &lt; b&quot;">Скопировать</button></div><pre tabindex="0"><code>\n$ git commit -m "a &lt; b"\ngit push</code></pre><span class="copy-status" role="status" aria-live="polite"></span></div>',
  );
  assert.match(
    addTerminalCopyButtons('<pre><code> </code></pre>'),
    /aria-label="Скопировать: текст команды"/u,
  );
});

await test('a collapsed example keeps exactly one full-text code block to copy', async () => {
  let checked = 0;
  for (const id of GUIDE_IDS) {
    const html = await renderGuide(id);
    const at = html.indexOf('<div class="step-example step-example--long"');
    if (at < 0) continue;
    const block = html.slice(at, html.indexOf('</div>', html.indexOf('</details>', at)));
    assert.equal(
      [...block.matchAll(/<code>/gu)].length,
      1,
      `${id}: the copy button must reach the full text, not the preview`,
    );
    const preview = block.slice(
      block.indexOf('<pre class="example-preview"'),
      block.indexOf('</pre>', block.indexOf('<pre class="example-preview"')),
    );
    assert.match(preview, /…\s*$/u, `${id}: the preview is visibly truncated`);
    checked += 1;
  }
  assert.ok(checked > 0, 'at least one collapsed example was checked');
});
