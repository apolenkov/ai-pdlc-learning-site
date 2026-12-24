import '../i18n/edition/russian.ts';

import assert from 'node:assert/strict';
import { readdir, readFile } from 'node:fs/promises';
import { join, resolve } from 'node:path';
import test from 'node:test';

import { helpReferenceCatalog } from '../help-reference/catalog.ts';
import { readPageSource } from '../site/build/pages/page-parts.ts';
import { guideContent } from './guide-content.ts';

const ROOT = resolve(import.meta.dirname, '../..');
const RECOMMENDED = 'Node.js 26 LTS';
const OPENSPEC_MINIMUM = '22.20.0';
const VIEWED = '22.12.2026';

/** Older ways the course named the version: a bare minimum, an unnamed LTS, an open-ended major. */
const RETIRED_WORDING =
  /22\.20\.0(?:<\/code>)?\s*(?:\+|или новее|or newer|ומעלה|או גרסה)|Node\.js \(?(?:актуальн\p{L}* )?LTS|Node\.js 26\+/gu;

/** Places that give the minimum version without calling it a minimum. */
const unlabelledMinimum = (text: string): string[] =>
  [...text.matchAll(/22\.20\.0/gu)]
    .map(({ index }) => text.slice(Math.max(0, index - 90), index + 10))
    .filter((place) => !/минимум|minimum|מינימום/iu.test(place));

const learnerTexts = async (): Promise<[name: string, text: string][]> => [
  ['lessons', JSON.stringify(guideContent)],
  ['corporate-resources.html', await readPageSource('corporate-resources.html')],
  ['guides/index.html', await readPageSource('guides/index.html')],
];

/** The keys of the catalogs are the English source, so both sides of each pair are checked. */
const catalogTexts = async (): Promise<[name: string, text: string][]> => {
  const files: [string, string][] = [];
  for (const locale of ['ru', 'he']) {
    const directory = join(ROOT, 'data/i18n', locale);
    for (const name of await readdir(directory, { recursive: true })) {
      if (name.endsWith('.json'))
        files.push([`${locale}/${name}`, await readFile(join(directory, name), 'utf8')]);
    }
  }
  return files;
};

const nodeRange = (manifest: unknown): string => {
  const text = JSON.stringify(manifest);
  return /"engines":\{[^}]*"node":"([^"]+)"/u.exec(text)?.[1] ?? '';
};

await test('the wording check catches the retired forms and accepts the current one', () => {
  for (const retired of [
    'Node.js 22.20.0+',
    'Node.js (актуальная LTS)',
    'Node.js LTS',
    'Node.js 26+',
    '22.20.0 или новее',
  ])
    assert.equal([...retired.matchAll(RETIRED_WORDING)].length, 1, retired);
  const current = 'Node.js 26 LTS (минимум для OpenSpec — 22.20.0)';
  assert.deepEqual([...current.matchAll(RETIRED_WORDING)], []);
  assert.deepEqual(unlabelledMinimum(current), []);
  assert.equal(unlabelledMinimum('Node.js 22.20.0').length, 1);
});

await test('lessons, resource cards and translations name one Node.js version', async () => {
  for (const [name, text] of [...(await learnerTexts()), ...(await catalogTexts())]) {
    assert.deepEqual(
      [...text.matchAll(RETIRED_WORDING)].map(([match]) => match),
      [],
      name,
    );
    assert.deepEqual(unlabelledMinimum(text), [], name);
  }
  const chips = Object.values(guideContent.stages).flatMap(({ tools }) =>
    (tools ?? []).filter((tool) => tool.startsWith('Node.js')),
  );
  assert.ok(chips.length >= 6, 'the lessons that run Node.js list it');
  assert.deepEqual([...new Set(chips)], [RECOMMENDED]);
});

await test('the named versions match the packages the learner installs', async () => {
  const readJson = async (path: string): Promise<unknown> =>
    JSON.parse(await readFile(join(ROOT, path), 'utf8'));
  for (const kit of ['stage-3', 'stage-4-code', 'stage-4-requirements']) {
    assert.equal(nodeRange(await readJson(`stages/${kit}/package.json`)), '>=26', kit);
    const lock = await readFile(join(ROOT, `stages/${kit}/package-lock.json`), 'utf8');
    const start = lock.indexOf('"node_modules/@fission-ai/openspec": {');
    const entry = lock.slice(start, lock.indexOf('"node_modules/', start + 20));
    assert.ok(entry.includes(`"node": ">=${OPENSPEC_MINIMUM}"`), kit);
  }
  assert.equal(nodeRange(await readJson('package.json')), '>=26');
});

await test('the OpenSpec card says what the CLI sends and how to turn it off', async () => {
  const page = await readPageSource('corporate-resources.html');
  const card = /<h4 id="openspec-install-title">[\s\S]*?<\/section>/u.exec(page)?.[0] ?? '';
  assert.match(card, /имена команд и версию/u);
  assert.match(card, /<code>openspec config set telemetry\.enabled false<\/code>/u);
  assert.match(card, /<code>openspec config get telemetry\.enabled<\/code>/u);
  assert.match(card, /<code>OPENSPEC_TELEMETRY=0<\/code>/u);
  assert.match(card, /href="https:\/\/github\.com\/Fission-AI\/OpenSpec#readme"/u);
  assert.ok(card.includes(`Просмотрено ${VIEWED}`));
});

await test('facts about outside products link to the source and carry the date they were checked', async () => {
  const page = await readPageSource('corporate-resources.html');
  const cline = /<p><strong>Другие варианты:<\/strong>[\s\S]*?<\/p>/u.exec(page)?.[0] ?? '';
  assert.match(cline, /href="https:\/\/docs\.cline\.bot\/joining-replit"/u);
  assert.match(cline, /15\.01\.2027/u);
  const items = [...page.matchAll(/<li>[\s\S]*?<\/li>/gu)].map(([item]) => item);
  const nist = items.find((item) => item.includes('nist.gov/itl/ai-risk-management-framework'));
  assert.match(nist ?? '', /AI RMF 1\.0<\/a>[\s\S]*SI RMF 2\.0/u);
  const openai = items.find((item) => item.includes('/api/docs/guides/latest-model'));
  for (const text of [cline, nist, openai])
    assert.ok(text?.includes(`Просмотрено ${VIEWED}`), text);

  const label = (address: string): string =>
    helpReferenceCatalog.sources.find(({ url }) => url.includes(address))?.label ?? '';
  assert.match(label('nist.gov'), /AI RMF 1\.0.*SI RMF 2\.0/u);
  assert.doesNotMatch(label('developers.openai.com'), /\d/u);
  const models = helpReferenceCatalog.glossaryGroups
    .flatMap(({ entries }) => entries)
    .find(({ term }) => term.includes('Astra'));
  assert.equal(models?.term, 'GPT-6.2 Sol и GPT-6.3 Astra');
  assert.ok(models.definition.includes(VIEWED));
});
