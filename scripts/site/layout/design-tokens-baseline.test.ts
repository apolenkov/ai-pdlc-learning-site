import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import { relative, resolve } from 'node:path';
import test from 'node:test';

import { measure, rawColorsOf, rootTokens, type CoreMetrics } from './design-tokens-metrics.ts';
import {
  buttonState,
  parseStyleRules,
  resolveStyleProperty,
  type ButtonStateName,
} from '../../lib/css-test-support.ts';
import { LANGUAGE_SWITCH_CSS } from '../../i18n/bilingual-language-switch.ts';

const PAGES = resolve(import.meta.dirname, '../../../docs/pages/sdlc-development');
/** The only stylesheet that may spell a colour out. */
const TOKENS = 'tokens-base.css';
/** The sheet of the Hebrew edition is published too, but it lives next to the translation scripts. */
const HEBREW = relative(PAGES, resolve(import.meta.dirname, '../../i18n/hebrew/hebrew.css'));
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
  'corporate-resources.css': { radiusOffScale: 1, literalShadows: 0 },
  'course-motion.css': { radiusOffScale: 0, literalShadows: 5 },
  'guides/assets/video/guide-video.css': { radiusOffScale: 2, literalShadows: 1 },
  'guides/guide.css': { radiusOffScale: 0, literalShadows: 1 },
  'guides/learning-enhancements/01-step-shell-and-platforms.css': {
    radiusOffScale: 0,
    literalShadows: 1,
  },
  'guides/learning-enhancements/02-screenshots-mockups-and-details.css': {
    radiusOffScale: 0,
    literalShadows: 2,
  },
  'guides/learning-enhancements/04-calculator.css': { radiusOffScale: 0, literalShadows: 1 },
  'guides/learning-enhancements/07-model-cue-and-learning-path.css': {
    radiusOffScale: 1,
    literalShadows: 0,
  },
  'guides/learning-enhancements/08-course-map-and-rhythm.css': {
    radiusOffScale: 0,
    literalShadows: 3,
  },
  'guides/learning-enhancements/09-route-hub-layout.css': { radiusOffScale: 0, literalShadows: 1 },
  'guides/metarepository.css': { radiusOffScale: 1, literalShadows: 0 },
  'help-reference.css': { radiusOffScale: 4, literalShadows: 1 },
  'landing/panels.css': { radiusOffScale: 0, literalShadows: 3 },
  'landing/responsive.css': { radiusOffScale: 1, literalShadows: 1 },
  'landing/route.css': { radiusOffScale: 1, literalShadows: 5 },
  'site-nav-frame.css': { radiusOffScale: 0, literalShadows: 5 },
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
  '--course-shadow-card': '0 10px 24px rgb(31 45 42 / .08)',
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
        .map(([, name]) => name!)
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
  const motion = readFileSync(resolve(PAGES, 'course-motion.css'), 'utf8');
  assert.match(
    motion,
    /\.course-route__group--after \.course-route__word \{ color: var\(--course-amber-text\)/u,
  );
  assert.match(motion, /border: 2px solid var\(--course-line-control\)/u);
  const guide = readFileSync(resolve(PAGES, 'guides/guide.css'), 'utf8');
  assert.match(guide, /--line-strong: var\(--course-line-strong\)/u);
  assert.match(guide, /--graphite: var\(--course-graphite\)/u);
});

type Rgb = readonly [number, number, number];
type ButtonKind = 'primary' | 'secondary' | 'link';

const LIGHT_SURFACES = [
  '--course-paper-1',
  '--course-paper-0',
  '--course-green-soft',
  '--course-gray-fill',
] as const;
const POSTER_SURFACES = ['--course-poster-route'] as const;
const BUTTON_KINDS: readonly ButtonKind[] = ['primary', 'secondary', 'link'];
const BUTTON_STATES: readonly ButtonStateName[] = ['rest', 'hover', 'active', 'focus', 'disabled'];

const parseColor = (value: string): Rgb => {
  const hex = value.trim().replace(/^#/u, '');
  const full = hex.length === 3 ? [...hex].map((part) => `${part}${part}`).join('') : hex;
  assert.match(full, /^[0-9a-f]{6}$/iu, `colour ${value}`);
  const channel = (offset: number): number => Number.parseInt(full.slice(offset, offset + 2), 16);
  return [channel(0), channel(2), channel(4)];
};

const tokenColor = (value: string, tokens: ReadonlyMap<string, string>): Rgb | undefined => {
  if (value.trim() === 'transparent') return undefined;
  const name = /var\((--course-[\w-]+)\)/u.exec(value)?.[1];
  assert.ok(name, `colour must use a course token: ${value}`);
  const color = tokens.get(name);
  assert.ok(color, `missing token ${name}`);
  return parseColor(color);
};

const channelLuminance = (value: number): number => {
  const channel = value / 255;
  return channel <= 0.04045 ? channel / 12.92 : ((channel + 0.055) / 1.055) ** 2.4;
};

const luminance = ([red, green, blue]: Rgb): number =>
  0.2126 * channelLuminance(red) +
  0.7152 * channelLuminance(green) +
  0.0722 * channelLuminance(blue);

const contrastRatio = (foreground: Rgb, background: Rgb): number => {
  const foregroundLuminance = luminance(foreground);
  const backgroundLuminance = luminance(background);
  const lighter = Math.max(foregroundLuminance, backgroundLuminance);
  const darker = Math.min(foregroundLuminance, backgroundLuminance);
  return (lighter + 0.05) / (darker + 0.05);
};

await test('every button kind and state has the required contrast on its allowed surfaces', () => {
  const tokens = rootTokens(readFileSync(resolve(PAGES, TOKENS), 'utf8'));
  const rules = parseStyleRules(readFileSync(resolve(PAGES, 'buttons.css'), 'utf8'));
  const layers = ['buttons'];
  const valueOf = (state: ReturnType<typeof buttonState>, property: string): string | undefined =>
    resolveStyleProperty(rules, state, property, layers)?.declarations.get(property);
  const failures: string[] = [];
  const requireContrast = (
    label: string,
    foreground: string,
    background: Rgb,
    minimum: number,
  ): void => {
    const color = tokenColor(foreground, tokens);
    assert.ok(color, `${label}: colour ${foreground}`);
    const ratio = contrastRatio(color, background);
    if (ratio < minimum) failures.push(`${label}: ${ratio.toFixed(2)} < ${minimum}`);
  };

  for (const kind of BUTTON_KINDS)
    for (const poster of [false, true]) {
      for (const state of BUTTON_STATES) {
        if (kind === 'link' && state === 'disabled') continue;
        const element = buttonState(kind, poster, state);
        const label = `${kind}${poster ? ' poster' : ''} ${state}`;
        const foreground = valueOf(element, 'color');
        assert.ok(foreground, `${label}: text colour`);
        const backgroundRaw = valueOf(element, 'background-color') ?? 'transparent';
        const ownBackground = tokenColor(backgroundRaw, tokens);
        const surfaces = poster ? POSTER_SURFACES : LIGHT_SURFACES;
        for (const surfaceName of surfaces) {
          const surface = tokenColor(`var(${surfaceName})`, tokens);
          assert.ok(surface, `${label}: surface ${surfaceName}`);
          requireContrast(`${label} on ${surfaceName}`, foreground, ownBackground ?? surface, 4.5);
          if (kind === 'secondary' && state !== 'disabled') {
            const border = valueOf(element, 'border-color');
            assert.ok(border, `${label}: border colour`);
            requireContrast(`${label} border on ${surfaceName}`, border, surface, 3);
            if (ownBackground)
              requireContrast(`${label} border on its fill`, border, ownBackground, 3);
          }
          if (state === 'focus') {
            const outline = valueOf(element, 'outline-color');
            assert.ok(outline, `${label}: outline colour`);
            requireContrast(`${label} focus on ${surfaceName}`, outline, surface, 3);
          }
        }
      }
    }
  assert.deepEqual(failures, [], failures.join('\n'));
});
