import assert from 'node:assert/strict';
import test from 'node:test';

import {
  htmlTokens,
  isClosingTag,
  tagName,
} from '../../../docs/pages/sdlc-development/guides/renderer/text/html-text.ts';
import { withoutElements } from '../../lib/html-text.ts';
import { planLearningSite } from '../build/build-learning-pages.ts';

/** Elements that a screen reader lists as areas of a page when they are named or always. */
const AREAS: ReadonlyMap<string, string> = new Map([
  ['nav', 'navigation'],
  ['aside', 'complementary'],
  ['section', 'region'],
]);
const LISTED: ReadonlySet<string> = new Set(['navigation', 'complementary', 'region']);

const attribute = (tag: string, name: string): string | undefined =>
  new RegExp(`\\s${name}="([^"]*)"`, 'u').exec(tag)?.[1];

/** The text of the element with this id. */
const textOf = (tokens: readonly string[], id: string): string => {
  const at = tokens.findIndex((token) => tagName(token) !== '' && attribute(token, 'id') === id);
  if (at < 0) return '';
  const name = tagName(tokens[at] ?? '');
  const end = tokens.findIndex(
    (token, index) => index > at && isClosingTag(token) && tagName(token) === name,
  );
  return tokens
    .slice(at + 1, end)
    .filter((token) => tagName(token) === '')
    .join('')
    .trim();
};

/** "role: name" of every area of the page; a section without a name is not an area. */
const areasOf = (html: string): string[] => {
  const tokens = htmlTokens(withoutElements(html, ['script', 'style', 'svg', 'template']));
  return tokens.flatMap((tag) => {
    if (isClosingTag(tag)) return [];
    const role = attribute(tag, 'role') ?? AREAS.get(tagName(tag));
    if (role === undefined || !LISTED.has(role)) return [];
    const labelledBy = attribute(tag, 'aria-labelledby');
    const name =
      labelledBy === undefined ? (attribute(tag, 'aria-label') ?? '') : textOf(tokens, labelledBy);
    return name === '' && tagName(tag) === 'section' ? [] : [`${role}: ${name}`];
  });
};

const plan = await planLearningSite();
const pages = plan.flatMap((entry) =>
  'content' in entry && entry.path.endsWith('.html') ? [entry] : [],
);

await test('every area of a page has a name of its own in each language', () => {
  const findings = pages.flatMap(({ path, content }) => {
    const areas = areasOf(content);
    return areas
      .filter((area, index) => area.endsWith(': ') || areas.indexOf(area) !== index)
      .map((area) => `${path} — ${area}`);
  });
  assert.ok(pages.length > 100);
  assert.deepEqual(findings, []);
});

/** The role each scrolling table of a page has, and the one its name calls for. */
const scrollRoles = (html: string) => {
  const tags = htmlTokens(html).filter((token) => tagName(token) !== '' && !isClosingTag(token));
  const named = new Set(
    tags
      .filter((tag) => tagName(tag) === 'section')
      .map((tag) => attribute(tag, 'aria-labelledby')),
  );
  return tags
    .filter((tag) => /\sclass="[^"]*\b(?:table|comparison)-scroll\b/u.test(tag))
    .map((tag) => {
      const label = attribute(tag, 'aria-labelledby');
      const expected = label !== undefined && named.has(label) ? 'group' : 'region';
      return { tag, expected, actual: attribute(tag, 'role') };
    });
};

await test('a scrolling table is an area of its own unless its section already has that name', () => {
  const tables = pages.flatMap(({ path, content }) =>
    scrollRoles(content).map((table) => ({ path, ...table })),
  );
  assert.deepEqual([...new Set(tables.map(({ expected }) => expected))].sort(), [
    'group',
    'region',
  ]);
  assert.deepEqual(
    tables.filter(({ expected, actual }) => expected !== actual),
    [],
  );
});

await test('a lesson puts its buttons before the summary, as its first screen shows them', () => {
  const late = pages.filter(({ path, content }) => {
    const summary = content.indexOf('class="hero-summary"');
    return (
      summary >= 0 &&
      !path.includes('metarepository') &&
      content.indexOf('class="hero-actions"') > summary
    );
  });
  assert.deepEqual(
    late.map(({ path }) => path),
    [],
  );
});

await test('a wide table of a figure takes keyboard focus', () => {
  const tables = pages.flatMap(({ content }) =>
    [...content.matchAll(/<table\b[^>]*class="course-figure__table"[^>]*>/gu)].map(
      ([table]) => table,
    ),
  );
  assert.ok(tables.length > 0);
  assert.deepEqual(
    tables.filter((table) => !table.includes(' tabindex="0"')),
    [],
  );
});
