import assert from 'node:assert/strict';
import { readdir, readFile } from 'node:fs/promises';
import { join, resolve } from 'node:path';
import { test } from 'node:test';

import { withoutComments } from '../../../lib/html-text.ts';
import { planLearningSite } from '../../build/build-learning-pages.ts';
import { readPageSource } from '../../build/pages/page-parts.ts';
import { deckStylesheetPart } from '../phone/analytics-deck-source.ts';

const pages = resolve(import.meta.dirname, '../../../../docs/pages/sdlc-development');
const deckOrder = [
  'analytics-deck-base.css',
  'analytics-deck-stages.css',
  'analytics-deck-layout.css',
  'analytics-deck-process.css',
  'analytics-deck-responsive.css',
  'analytics-deck-viewport.css',
];
const navOrder = ['site-nav-frame.css', 'site-nav-phone.css', 'site-nav-stages.css'];
const guideOrder = [
  '01-step-shell-and-platforms.css',
  '02-screenshots-mockups-and-details.css',
  '03-outcomes-route-and-practice.css',
  '04-calculator.css',
  '05-route-navigation-and-gitlab-panels.css',
  '06-course-figures.css',
  '07-model-cue-and-learning-path.css',
  '08-course-map-and-rhythm.css',
  '09-route-hub-layout.css',
  '09-step-layout.css',
  '10-reading-blocks.css',
];

async function partFiles(directory: string, prefix = ''): Promise<string[]> {
  const entries = await readdir(directory, { withFileTypes: true });
  return entries
    .filter(
      (entry) => entry.isFile() && entry.name.startsWith(prefix) && entry.name.endsWith('.css'),
    )
    .map((entry) => entry.name)
    .sort();
}

function leadingImports(css: string): string[] {
  let rest = css.replaceAll(/\/\*[^]*?\*\//gu, '').trimStart();
  const imports: string[] = [];
  // CSS ignores imports after the first style rule. Count only the leading block.
  const rule = /^@import\s+(?:url\(\s*(["']?)([^"'()\s]+)\1\s*\)|(["'])([^"']+)\3)\s*;/iu;
  for (let match = rule.exec(rest); match; match = rule.exec(rest)) {
    // The regular expression makes one of the two alternatives match, so the last default stays out of reach.
    imports.push((match[2] ?? match[4] ?? '').replace(/^\.\//u, ''));
    rest = rest.slice(match[0].length).trimStart();
  }
  assert.doesNotMatch(rest, /@import\b/iu, 'all part imports must precede the style rules');
  return imports;
}

await test('the analytics deck links every part once in cascade order', async () => {
  const html = await readPageSource(join(pages, 'analytics-process-sdd.html'));
  const links: string[] = [];
  for (const [tag] of withoutComments(html).matchAll(/<link\b[^>]*>/giu)) {
    const part = deckStylesheetPart(tag);
    if (part) links.push(part);
  }
  assert.deepEqual(links, deckOrder, 'deck stylesheet link order');
  assert.deepEqual(await partFiles(pages, 'analytics-deck-'), [...deckOrder].sort());
});

await test('site-nav imports every frame part once before its own rules', async () => {
  const css = await readFile(join(pages, 'site-nav.css'), 'utf8');
  assert.deepEqual(leadingImports(css), navOrder, 'site-nav import order');
  assert.deepEqual(await partFiles(pages, 'site-nav-'), navOrder);
});

type PlannedEntry = Awaited<ReturnType<typeof planLearningSite>>[number];

/**
 * One plan entry against the colour-token rule: a css sheet must not import the tokens, and the first
 * style of a page must be the tokens. True when the page is styled and was checked.
 */
const checkPageStyles = (entry: PlannedEntry, published: ReadonlySet<string>): boolean => {
  if (!('content' in entry) || typeof entry.content !== 'string') return false;
  if (entry.path.endsWith('.css')) {
    assert.doesNotMatch(entry.content, /@import[^;]*tokens-base\.css/u, entry.path);
    return false;
  }
  if (!entry.path.endsWith('.html')) return false;
  const first = /<link rel="stylesheet" href="([^"]+)"|<style\b/u.exec(entry.content);
  if (!first) return false;
  const href = first[1] ?? '';
  const target = new URL(href, `https://site.test/ai-pdlc-learning-site/${entry.path}`).pathname;
  assert.match(target, /\/tokens-base\.css$/u, entry.path);
  assert.ok(
    published.has(target.replace('/ai-pdlc-learning-site/', '')),
    `${entry.path}: ${target}`,
  );
  return true;
};

await test('every styled page links the colour tokens before any other style', async () => {
  const plan = await planLearningSite();
  const published = new Set(plan.map(({ path }) => path));
  const styled = plan.filter((entry) => checkPageStyles(entry, published)).length;
  assert.ok(styled > 48, `styled pages: ${styled}`);
});

await test('the published guide stylesheet imports every part once', async () => {
  const files = await partFiles(join(pages, 'guides/learning-enhancements'));
  assert.deepEqual(files, [...guideOrder].sort(), 'guide part files');
  const plan = await planLearningSite();
  const sheet = plan.find(({ path }) => path === 'guides/learning-enhancements.css');
  assert.ok(sheet && 'content' in sheet, 'missing generated guide stylesheet');
  const paths = guideOrder.map((file) => `learning-enhancements/${file}`);
  assert.deepEqual(leadingImports(sheet.content), paths, 'guide import order');
  const published = plan
    .map(({ path }) => path)
    .filter((path) => path.startsWith('guides/learning-enhancements/') && path.endsWith('.css'));
  assert.deepEqual(published.sort(), paths.map((path) => `guides/${path}`).sort());
});
