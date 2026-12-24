import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import { test, type TestContext } from 'node:test';

import { launchTestBrowser } from '../../pages/browser-test-support.ts';

const PAGES = resolve(import.meta.dirname, '../../../../docs/pages/sdlc-development');
const BUTTONS = ['tokens-base.css', 'buttons.css'];
/** Sheets that colour every link of a page. */
const LINK_SHEETS = [
  'guides/guide.css',
  'landing/catalog.css',
  'guides/learning-enhancements/01-step-shell-and-platforms.css',
];
const LIGHT_SURFACES = ['paper-1', 'paper-0', 'green-soft', 'gray-fill'];
const POSTER_SURFACES = ['poster-route'];
const KINDS = ['primary', 'secondary', 'link'];
const STATES = ['rest', 'hover', 'active', 'focus-visible', 'disabled'];

type Button = Readonly<{ name: string; kind: string; state: string }>;
type Look = Button &
  Readonly<{ text: string; fill: string; border: string; outline: string; surface: string }>;
type Rgb = readonly [number, number, number];

const buttonMarkup = (surface: string, kind: string, state: string): string => {
  const poster = POSTER_SURFACES.includes(surface) ? ' btn--poster' : '';
  const disabled = state === 'disabled' ? ' aria-disabled="true"' : '';
  const name = `${kind} ${state} on ${surface}`;
  return `<a href="#" class="btn btn--${kind}${poster}" data-name="${name}" data-kind="${kind}" data-state="${state}"${disabled}>Go</a>`;
};

const pageMarkup = (css: string): string => {
  const surfaces = [...LIGHT_SURFACES, ...POSTER_SURFACES].map((surface) => {
    const buttons = KINDS.flatMap((kind) =>
      STATES.map((state) => buttonMarkup(surface, kind, state)),
    );
    return `<div style="background-color: var(--course-${surface})">${buttons.join('')}</div>`;
  });
  return `<!doctype html><html lang="en"><head><style>${css}</style></head><body><main>${surfaces.join('')}</main></body></html>`;
};

/** Colours the browser paints for every button kind, state and surface with these style sheets. */
const readLooks = async (t: TestContext, sheets: readonly string[]): Promise<readonly Look[]> => {
  const css = await Promise.all(sheets.map((sheet) => readFile(resolve(PAGES, sheet), 'utf8')));
  const browser = await launchTestBrowser();
  t.after(() => browser.close());
  const page = await browser.newPage();
  await page.emulateMediaFeatures([{ name: 'prefers-reduced-motion', value: 'reduce' }]);
  await page.setContent(pageMarkup(css.join('\n')));

  const devtools = await page.createCDPSession();
  await devtools.send('DOM.enable');
  await devtools.send('CSS.enable');
  const { root } = await devtools.send('DOM.getDocument');
  for (const state of ['hover', 'active', 'focus-visible']) {
    const { nodeIds } = await devtools.send('DOM.querySelectorAll', {
      nodeId: root.nodeId,
      selector: `[data-state="${state}"]`,
    });
    for (const nodeId of nodeIds)
      await devtools.send('CSS.forcePseudoState', { nodeId, forcedPseudoClasses: [state] });
  }

  return page.$$eval('.btn', (buttons) =>
    buttons.map((button) => {
      const style = getComputedStyle(button);
      return {
        name: button.getAttribute('data-name') ?? '',
        kind: button.getAttribute('data-kind') ?? '',
        state: button.getAttribute('data-state') ?? '',
        text: style.color,
        fill: style.backgroundColor,
        border: style.borderTopColor,
        outline: style.outlineColor,
        surface: getComputedStyle(button.parentElement ?? button).backgroundColor,
      };
    }),
  );
};

const parseRgb = (color: string): Rgb => {
  const [red, green, blue] = (color.match(/[\d.]+/gu) ?? []).map(Number);
  assert.ok(red !== undefined && green !== undefined && blue !== undefined, color);
  return [red, green, blue];
};

const luminance = (color: string): number => {
  const [red, green, blue] = parseRgb(color).map((value) => {
    const channel = value / 255;
    return channel <= 0.04045 ? channel / 12.92 : ((channel + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * (red ?? 0) + 0.7152 * (green ?? 0) + 0.0722 * (blue ?? 0);
};

/** Contrast ratio of WCAG 2.2. */
const contrast = (first: string, second: string): number => {
  const [darker = 0, lighter = 0] = [luminance(first), luminance(second)].sort((a, b) => a - b);
  return (lighter + 0.05) / (darker + 0.05);
};

const isTransparent = (color: string): boolean => color === 'rgba(0, 0, 0, 0)';

const contrastProblems = (look: Look): readonly string[] => {
  const behindText = isTransparent(look.fill) ? look.surface : look.fill;
  const checks = [{ part: 'text', ratio: contrast(look.text, behindText), minimum: 4.5 }];
  if (look.kind === 'secondary' && look.state !== 'disabled')
    checks.push({ part: 'border', ratio: contrast(look.border, look.surface), minimum: 3 });
  if (look.state === 'focus-visible')
    checks.push({ part: 'focus', ratio: contrast(look.outline, look.surface), minimum: 3 });
  return checks
    .filter(({ ratio, minimum }) => ratio < minimum)
    .map(({ part, ratio, minimum }) => `${look.name}: ${part} ${ratio.toFixed(2)} < ${minimum}`);
};

await test('buttons stay readable in every state, and link colours of a page do not reach them', async (t) => {
  const alone = await readLooks(t, BUTTONS);
  assert.equal(alone.length, 75);
  assert.deepEqual(alone.flatMap(contrastProblems), []);
  const onPages = await readLooks(t, [...BUTTONS, ...LINK_SHEETS]);
  assert.deepEqual(onPages, alone);
});
