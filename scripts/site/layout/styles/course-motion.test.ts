import assert from 'node:assert/strict';
import { test } from 'node:test';

import { bundleMotion, placeHtml } from '../../build/pages/course-pages.ts';

const BUDGET_BYTES = 50 * 1024;

await test('motion bundle stays within the 50 KB budget and needs no module loader', async () => {
  const bundle = await bundleMotion();
  assert.ok(Buffer.byteLength(bundle) <= BUDGET_BYTES);
  assert.doesNotMatch(bundle, /^\s*(?:import|export)\b/mu);
});

await test('motion is added to atmosphere pages only, never to pages with their own CSP', () => {
  const atmos = '<html data-atmos><head></head><body></body></html>';
  const placed = placeHtml(atmos, '../');
  assert.match(placed, /<link rel="stylesheet" href="\.\.\/course-motion\.css">/u);
  // A classic deferred script, not a module script.
  assert.match(placed, /<script defer src="\.\.\/course-motion\.js"><\/script>/u);
  assert.equal(placeHtml(placed, '../').split('course-motion.js').length, 2);
  assert.doesNotMatch(placeHtml('<html><head></head><body></body></html>', './'), /course-motion/u);
  assert.doesNotMatch(
    placeHtml(
      '<html data-atmos><head><meta http-equiv="Content-Security-Policy" content="default-src \'self\'"></head></html>',
      './',
    ),
    /course-motion/u,
  );
});

await test('route strip styles travel beside motion styles on the same pages only', () => {
  const placed = placeHtml('<html data-atmos><head></head><body></body></html>', '../');
  assert.match(
    placed,
    /<link rel="stylesheet" href="\.\.\/route-strip\.css">\n {2}<link rel="stylesheet" href="\.\.\/course-motion\.css">\n {2}<script defer src="\.\.\/course-motion\.js"><\/script>/u,
  );
  assert.equal(placeHtml(placed, '../').split('route-strip.css').length, 2);
  for (const source of [
    '<html><head></head><body></body></html>',
    '<html data-atmos><head><meta http-equiv="Content-Security-Policy" content="default-src \'self\'"></head><body></body></html>',
  ])
    assert.doesNotMatch(placeHtml(source, './'), /route-strip\.css/u, source);
});

await test('an empty self-check note stays hidden inside a card too', async () => {
  const { readFile } = await import('node:fs/promises');
  const css = await readFile(
    new URL('../../../../docs/pages/sdlc-development/course-motion.css', import.meta.url),
    'utf8',
  );
  const shown = css.indexOf('.card .check__toast, .check__toast {');
  const hidden = css.indexOf(
    '.card .check__toast:empty, .check__toast:empty { margin: 0; padding: 0; background: none; }',
  );
  // The empty ✓ badge showed under unfinished self-checks (013, 15.10); the live region must stay rendered.
  assert.ok(shown >= 0 && hidden > shown);
  assert.match(css, /\.check__toast:empty::before \{ content: none; \}/u);
  assert.doesNotMatch(css, /check__toast:empty[^{]*\{[^}]*display: none/u);
});

await test('CSP maps permit exactly the shared navigation handlers without allowing arbitrary inline code', async () => {
  const { createHash } = await import('node:crypto');
  const { NAV_ESCAPE_HANDLER, MORE_TOGGLE_HANDLER } =
    await import('../../navigation/site-navigation-contract.ts');
  const source =
    '<html><head><meta http-equiv="Content-Security-Policy" content="default-src \'none\'; script-src \'sha256-original\';"></head><body><nav data-global-nav></nav></body></html>';
  const html = placeHtml(source, './');
  for (const handler of [NAV_ESCAPE_HANDLER, MORE_TOGGLE_HANDLER])
    assert.ok(html.includes(`'sha256-${createHash('sha256').update(handler).digest('base64')}'`));
  assert.match(html, /script-src 'sha256-original'/u);
  assert.match(html, /script-src-attr 'unsafe-hashes'/u);
  assert.doesNotMatch(html, /'unsafe-inline'/u);
  assert.equal(placeHtml(html, './').match(/script-src-attr/gu)?.length, 1);
  // Any spacing and case of the meta tag, and an own script-src-attr is replaced, not kept beside the new one.
  const hashes = [NAV_ESCAPE_HANDLER, MORE_TOGGLE_HANDLER]
    .map((handler) => `'sha256-${createHash('sha256').update(handler).digest('base64')}'`)
    .join(' ');
  const spaced = placeHtml(
    "<html><head><meta\n  HTTP-EQUIV=\"Content-Security-Policy\"  content=\"default-src 'none'; script-src-attr 'none'; img-src 'self'\"></head><body><nav data-global-nav></nav></body></html>",
    './',
  );
  assert.ok(
    spaced.includes(
      `content="default-src 'none';  img-src 'self'; script-src-attr 'unsafe-hashes' ${hashes};"`,
    ),
    spaced,
  );
});

await test('placement rewrites marked styles and preserves an existing shortcut icon', () => {
  const source = `<head><meta http-equiv="Content-Security-Policy"><LINK data-site-nav-styles href='old'><link data-atmos-styles href="old"><link rel="shortcut icon" href="custom"></head>`;
  assert.equal(
    placeHtml(source, '../'),
    `<head><meta http-equiv="Content-Security-Policy"><LINK data-site-nav-styles href='../site-nav.css'><link data-atmos-styles href="../atmosphere.css"><link rel="shortcut icon" href="custom">  <link rel="stylesheet" href="../buttons.css">
</head>`,
  );
  assert.equal(
    placeHtml('<head></head>', '../'),
    '<head>  <link rel="icon" href="../favicon.svg" type="image/svg+xml">\n  <link rel="stylesheet" href="../buttons.css">\n</head>',
  );
});

await test('pages without navigation keep their policy and unmarked links', () => {
  const source = `<head><meta http-equiv="Content-Security-Policy" content="script-src-attr 'none'"><link href="old"><link   rel='icon' href='own'></head>`;
  const expected = `${source.slice(0, -'</head>'.length)}  <link rel="stylesheet" href="./buttons.css">\n</head>`;
  assert.equal(placeHtml(source, './'), expected);
  const nav = placeHtml(source + '<nav data-global-nav></nav>', './');
  assert.ok(!nav.includes("script-src-attr 'none'"));
  const motion = placeHtml('<html data-atmos><head></head></html>', './');
  assert.ok(motion.startsWith('<html data-atmos><head>'));
});
