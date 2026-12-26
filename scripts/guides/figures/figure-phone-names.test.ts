import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { test } from 'node:test';

import {
  breakNames,
  nameParts,
} from '../../../docs/pages/sdlc-development/guides/renderer/text/name-breaks.ts';
import { loadCatalog } from '../../i18n/edition/catalogs.ts';
import { figureStyles } from './figure-styles.ts';

const GUIDES = 'docs/pages/sdlc-development/guides';
const STYLES = `${GUIDES}/learning-enhancements/06-course-figures.css`;
const NAME_SIZE = 'font-size: min\\(var\\(--course-text-small\\), max\\(0\\.75rem, 3\\.3vw\\)\\);';
const NO_LIGATURES = /^\s*\.course-figure \{[^}]*\bfont-variant-ligatures: none;/mu;
const TAP_HIDDEN = /^\s*\.course-figure \.needs-tap \{\s*display: none;/mu;

const withoutConditions = async (css: string): Promise<string> => (await figureStyles(css)).base;

await test('the diagrams draw no ligatures, so a hyphen after a placeholder stays a hyphen', async () => {
  const css = await readFile(STYLES, 'utf8');
  assert.match(await withoutConditions(css), NO_LIGATURES);
});

await test('a rule that moved inside a screen or print condition is not a top-level rule', async () => {
  const nested = [
    '@layer lesson {\n',
    '  @media print {\n    .course-figure { font-variant-ligatures: none; }\n  }\n',
    '  @media (width < 760px) {\n    .course-figure .needs-tap { display: none; }\n  }\n',
    '}\n',
  ].join('');
  const flat = await withoutConditions(nested);
  assert.doesNotMatch(
    flat,
    NO_LIGATURES,
    'a ligature rule wrapped in @media print does not hold everywhere',
  );
  assert.doesNotMatch(flat, TAP_HIDDEN, 'a hidden hint wrapped in @media is not the default rule');
  // The same rule at the top level of the layer is what the checks must accept.
  const top = '@layer lesson {\n  .course-figure {\n    font-variant-ligatures: none;\n  }\n}\n';
  assert.match(await withoutConditions(top), NO_LIGATURES);
});

await test('closing a nested container does not end its outer media condition', async () => {
  const css = [
    '@media print {',
    '  @container (width < 760px) {}',
    '  .course-figure { font-variant-ligatures: none; }',
    '}',
    '/* .course-figure { font-variant-ligatures: none; } */',
    '.course-figure .needs-tap { display: none; }',
  ].join('\r\n');
  const flat = await withoutConditions(css);
  assert.doesNotMatch(flat, NO_LIGATURES);
  assert.match(flat, TAP_HIDDEN);
});

await test('long file names are smaller on a phone, in a diagram and in the text', async () => {
  const [figures, guide] = await Promise.all(
    [STYLES, `${GUIDES}/guide.css`].map((path) => readFile(path, 'utf8')),
  );
  assert.match(figures ?? '', new RegExp(`\\.course-figure__flow code \\{\\s*${NAME_SIZE}`, 'u'));
  assert.match(guide ?? '', new RegExp(`code\\.code--long \\{\\s*${NAME_SIZE}`, 'u'));
});

await test('a long name breaks after a slash or an underscore and never inside its extension', () => {
  assert.deepEqual(nameParts('.gitlab/merge_request_templates/Default.md'), [
    '.gitlab/',
    'merge_',
    'request_',
    'templates/',
    'Default.md',
  ]);
  assert.deepEqual(nameParts('course/<LOGIN>/stage-4'), ['course/', '<LOGIN>/', 'stage-4']);
  for (const whole of ['services.lock.yaml', 'transfer 8/8', 'https://'])
    assert.deepEqual(nameParts(whole), [whole]);
});

/** A `<code>` of a page with one text in it; `parts` is what the text was replaced with. */
const codeWith = (text: string, inside = false) => {
  const parts: unknown[] = [];
  const classes: string[] = [];
  const node = {
    nodeType: 3,
    textContent: text,
    replaceWith: (...next: unknown[]) => parts.push(...next),
  };
  const code = {
    textContent: text,
    childNodes: [node],
    classList: { add: (name: string) => classes.push(name) },
    closest: () => (inside ? {} : null),
    ownerDocument: { createElement: (name: string) => `<${name}>` },
  };
  return { code, parts, classes };
};

await test('the page gets break places in the names of its text, not in command blocks', () => {
  const path = codeWith('openspec/config.yaml');
  const long = codeWith('services.lock.yaml');
  const command = codeWith('openspec/specification.md', true);
  const codes = [path, long, command].map(({ code }) => code);
  breakNames(codes);
  assert.deepEqual(path.parts, ['openspec/', '<wbr>', 'config.yaml']);
  assert.deepEqual(path.classes, []);
  assert.deepEqual(long.parts, []);
  assert.deepEqual(long.classes, ['code--long']);
  assert.deepEqual([command.parts, command.classes], [[], []]);
});

await test('code and names on a phone take no added hyphen, whatever their paragraph does', async () => {
  const css = await readFile('docs/pages/sdlc-development/site-nav-phone.css', 'utf8');
  const [, added = ''] = css.split('hyphens: auto;');
  assert.match(
    added,
    /:root:root body :is\(code, code \*, pre, pre \*, kbd, \.nobr-flag, \.meta-token\) \{ hyphens: manual; \}/u,
  );
});

/** Every paragraph or point that tells a learner to use a mouse or the Tab key. */
const HINT = /<(p|li)\b[^>]*>[^<]*\bmouse\b[^<]*(?:Tab\b|<kbd>)/gu;

const HIDE_KEYS = /^\.needs-keyboard \{\s*display: none;/mu;
const SHOW_TAP = /^\.course-figure \.needs-tap \{\s*display: block;/mu;

const phoneRules = async (css: string): Promise<string> =>
  (await figureStyles(css)).blocks
    .filter(({ head }) => head === '@media (width < 760px)')
    .map(({ rules }) => rules)
    .join('\n');

await test('phone hints cannot come from a comment or from a conditional phone layout', async () => {
  const phone =
    '@media (width < 760px) { .needs-keyboard { display: none; } .course-figure .needs-tap { display: block; } }';
  const active = await phoneRules(phone);
  const commented = await phoneRules(`/* ${phone} */`);
  const nested = await phoneRules(`@media print { ${phone} }`);
  for (const rule of [HIDE_KEYS, SHOW_TAP]) {
    assert.match(active, rule);
    assert.doesNotMatch(commented, rule);
    assert.doesNotMatch(nested, rule);
  }
});

await test('a hint about a mouse and the Tab key is not shown on a phone', async () => {
  const sources = await Promise.all(
    [
      'content/stage-0/stage-0-step-roles.ts',
      'content/stage-3-star/preparation/stage-3-star-preparation-step-map.ts',
      'content/stage-4-team/stage-4-team-step-team-day.ts',
      'renderer/levels/levels0.ts',
    ].map((path) => readFile(`${GUIDES}/${path}`, 'utf8')),
  );
  for (const source of sources) {
    const hints = source.match(HINT) ?? [];
    assert.ok(hints.length > 0, 'the hint is found');
    for (const hint of hints) assert.match(hint, /\bclass="needs-keyboard"/u);
  }
  assert.match(await phoneRules(await readFile(STYLES, 'utf8')), HIDE_KEYS);
});

await test('a phone says that a role of a diagram is picked by a tap, in three languages', async () => {
  const tap = 'Tap a role to see what it does.';
  for (const [content, lesson] of [
    ['stage-0/stage-0-step-roles.ts', 'guides-p1-zachem'],
    ['stage-4-team/stage-4-team-step-team-day.ts', 'guides-s4-team'],
  ] as const) {
    const source = await readFile(`${GUIDES}/content/${content}`, 'utf8');
    assert.ok(source.includes(`<p class="needs-tap">${tap}</p>`), content);
    assert.ok(loadCatalog(process.cwd(), 'ru', lesson)[tap], `ru ${lesson}`);
  }
  assert.ok(loadCatalog(process.cwd(), 'he', 'shared')[tap], 'he');
  const css = await readFile(STYLES, 'utf8');
  assert.match(await withoutConditions(css), TAP_HIDDEN);
  assert.match(await phoneRules(css), SHOW_TAP);
});
