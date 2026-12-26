import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import { relative, resolve } from 'node:path';
import test from 'node:test';

import { LANGUAGE_SWITCH_CSS } from '../../../i18n/bilingual/bilingual-language-switch.ts';
import { type CoreMetrics, measure, rawColorsOf, rootTokens } from './design-tokens-metrics.ts';

const PAGES = resolve(import.meta.dirname, '../../../../docs/pages/sdlc-development');
/** The only stylesheet that may spell a colour out. */
const TOKENS = 'tokens-base.css';
/** The sheet of the Hebrew edition is published too, but it lives next to the translation scripts. */
const HEBREW = relative(PAGES, resolve(import.meta.dirname, '../../../i18n/hebrew/hebrew.css'));
/** Every stylesheet of the pages: a new file is covered without touching this test. */
const STYLESHEETS = [...readdirSync(PAGES, { recursive: true, encoding: 'utf8' }), HEBREW]
  .filter((file) => file.endsWith('.css'))
  .map((file) => file.replaceAll('\\', '/'))
  .sort();
/** Pages with a style block of their own. */
const STYLED_PAGES = readdirSync(PAGES, { recursive: true, encoding: 'utf8' })
  .filter((file) => file.endsWith('.html'))
  .map((file) => file.replaceAll('\\', '/'))
  .filter((file) => readFileSync(resolve(PAGES, file), 'utf8').includes('<style'))
  .sort();

type Ceilings = Omit<CoreMetrics, 'rawColors'>;
/** Radii off the scale and shadows spelled out in a rule may only get rarer; a file without a line has none.
 * The numbers are exact: a rule that goes away takes its number down with it, so nothing can come back unseen. */
const CEILINGS: Readonly<Record<string, Ceilings>> = {
  'analytics-deck-base.css': { radiusOffScale: 0, literalShadows: 1 },
  'analytics-deck-responsive.css': { radiusOffScale: 0, literalShadows: 2 },
  'analytics-deck-stages.css': { radiusOffScale: 0, literalShadows: 4 },
  'analytics-deck-viewport.css': { radiusOffScale: 0, literalShadows: 1 },
  'course-motion.css': { radiusOffScale: 0, literalShadows: 1 },
};
const NONE: Ceilings = { radiusOffScale: 0, literalShadows: 0 };

/** Values that the pages, films and checks rely on: a changed colour has to be changed here on purpose. */
const TOKEN_CONTRACT: Readonly<Record<string, string>> = {
  '--course-paper-0': '#f4f1e8',
  '--course-paper-1': '#fffdf8',
  '--course-ink-strong': '#1f2d2a',
  '--course-green': '#216650',
  '--course-amber-ink': '#965b0d',
  '--course-amber-text': '#8f5610',
  '--course-line-control': '#8a938d',
  '--course-line-control-paper': '#6f7a75',
  '--course-line-strong': '#aeb7b1',
  '--course-graphite': '#17231f',
  '--course-credit-ink': '#b0b0b0',
  '--course-credit-ink-open': '#9a9a9a',
  '--course-radius-xs': '4px',
  '--course-green-ink': '#2e8a68',
  '--course-reference-border-green': '#3d6758',
  '--course-surface-quiet': '#f5f8f1',
  '--course-surface-blue': '#eef4f8',
  '--course-reference-ink': '#315f79',
  '--course-team-plum': '#765474',
  '--course-team-soft': '#f1e8ef',
  '--course-tint-warm': '#fffaf0',
  '--course-warning-ink': '#7a2a1f',
  '--course-pending-ink': '#694a1a',
  '--course-line-muted': '#c7afc2',
  '--course-team-line': '#c4b79f',
  '--course-poster-route': '#172b26',
  '--course-video-bg': '#0b0e11',
  '--course-poster-mint': '#b1eccb',
  '--course-poster-mint-pale': '#dbf0e2',
  '--course-poster-gold': '#ffd98a',
  '--course-poster-paper': '#f3f7f2',
  '--course-team-plum-ink': '#563e55',
  '--course-team-soft-blush': '#f6e1dd',
  '--course-green-deep': '#1a5443',
  '--course-reference-slate': '#496674',
  '--course-poster-mint-quiet': '#d3e8de',
};

await test('a stylesheet takes every colour from the token file', () => {
  const now = measure(PAGES, [...STYLESHEETS, ...STYLED_PAGES]);
  assert.ok((now[TOKENS]?.rawColors ?? 0) > 0, `${TOKENS} holds the colour values`);
  const raw = Object.entries(now)
    .filter(([file, { rawColors }]) => file !== TOKENS && rawColors > 0)
    .map(([file, { rawColors }]) => `${file}: ${rawColors}`);
  assert.deepEqual(raw, [], `move these colours to ${TOKENS}`);
  assert.equal(rawColorsOf(LANGUAGE_SWITCH_CSS), 0, 'language-switch.css');
});

await test('a colour counts as raw when it is spelled as a value or as a name', () => {
  assert.equal(rawColorsOf('a { color: white; background: #fff; border: 1px solid black; }'), 3);
  assert.equal(rawColorsOf('.white { white-space: nowrap; color: var(--course-white); }'), 0);
  assert.equal(rawColorsOf('/* black */ a { color: rgb(0 0 0 / .2); }'), 1);
});

await test('every shared colour that a stylesheet reads is defined', () => {
  const read = (file: string): string => readFileSync(resolve(PAGES, file), 'utf8');
  const defined = new Set(
    STYLESHEETS.flatMap((file) =>
      [...read(file).matchAll(/(--course-[\w-]+)\s*:/gu)].map(([, name]) => name),
    ),
  );
  const missing = [...STYLESHEETS, ...STYLED_PAGES]
    .map(read)
    .concat(LANGUAGE_SWITCH_CSS)
    .flatMap((css) =>
      [...css.matchAll(/var\((--course-[\w-]+)\)/gu)]
        .map(([, name = '']) => name)
        .filter((name) => !defined.has(name)),
    );
  assert.deepEqual([...new Set(missing)], []);
});

await test('stylesheets do not use more off-scale radii or spelled-out shadows than before', () => {
  for (const [file, now] of Object.entries(measure(PAGES, STYLESHEETS))) {
    const ceiling = CEILINGS[file] ?? NONE;
    for (const key of ['radiusOffScale', 'literalShadows'] as const)
      assert.equal(now[key], ceiling[key], `${file}: ${key}; lower the ceiling, never raise it`);
  }
});

/** The slide deck and its toolbar have a layout of their own. */
const DECK_SHEETS = /^(?:analytics-deck-.*|site-nav)\.css$/u;
const BREAKPOINTS = new Set(['480px', '760px', '1024px', '1280px']);

await test('the scales of radii and shadows have no other steps', () => {
  const css = STYLESHEETS.map((file) => readFileSync(resolve(PAGES, file), 'utf8')).join('\n');
  const values = (scale: string): (string | undefined)[] =>
    [...css.matchAll(new RegExp(`--course-${scale}-[\\w]+:\\s*([^;]+);`, 'gu'))].map(
      ([, value]) => value,
    );
  assert.deepEqual(new Set(values('radius')), new Set(['4px', '8px', '12px', '999px']));
  assert.equal(values('shadow').length, 1);
});

await test('page layouts change only at the four shared widths', () => {
  const sheets = STYLESHEETS.filter((file) => !DECK_SHEETS.test(file));
  const other = sheets.flatMap((file) =>
    [
      ...readFileSync(resolve(PAGES, file), 'utf8').matchAll(
        /@(?:media|container)([^{]*width[^{]*)\{/gu,
      ),
    ]
      .flatMap(([, query = '']) => query.match(/[\d.]+(?:px|r?em)/gu) ?? [])
      .filter((width) => !BREAKPOINTS.has(width))
      .map((width) => `${file}: ${width}`),
  );
  assert.deepEqual(other, []);
});

await test('the token file carries the token contract', () => {
  // Colours live in the token file; the scales (radii, spacing) stay next to the frame.
  const tokens = new Map(
    [TOKENS, 'site-nav-frame.css'].flatMap((file) => [
      ...rootTokens(readFileSync(resolve(PAGES, file), 'utf8')),
    ]),
  );
  for (const [name, value] of Object.entries(TOKEN_CONTRACT))
    assert.equal(tokens.get(name), value, name);
});

await test('the route strip and the guide use the tokens of the contract, not local copies', () => {
  const strip = readFileSync(resolve(PAGES, 'route-strip.css'), 'utf8');
  assert.match(
    strip,
    /\.course-route__group--after \.course-route__word \{\s*color: var\(--course-amber-text\)/u,
  );
  assert.match(strip, /border: 2px solid var\(--course-line-control\)/u);
  const guide = readFileSync(resolve(PAGES, 'guides/guide.css'), 'utf8');
  assert.match(guide, /--line-strong: var\(--course-line-strong\)/u);
  assert.match(guide, /--graphite: var\(--course-graphite\)/u);
});
