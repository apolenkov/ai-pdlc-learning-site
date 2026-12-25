import assert from 'node:assert/strict';
import { mkdtemp, readdir, readFile, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { test } from 'node:test';

import { buildLearningSite } from '../../site/build/build-learning-pages.ts';
import { ALL_GUIDE_VIDEOS } from '../../video/player/guide-video/guide-video.ts';
import { russianTextsOf } from '../source-text/russian-catalog-test-support.ts';
import {
  foreignCurrency,
  missingEnglishLiterals,
  missingTerms,
  numbers,
} from './hebrew-course-test-support.ts';
import { compareCaptionQuantities } from './hebrew-vtt-quantities.ts';

const text = (file: string) => readFile(file, 'utf8');

const protectedBlocks = (html: string): string[] =>
  (html.match(/<(pre|code)\b[^>]*>[\s\S]*?<\/\1>/giu) ?? []).map((block) => {
    // The renderer marks learner-authored prose that is intended for copying.
    const marker =
      /^<(?:pre\b[^>]*\sdata-i18n-pre="(?:prompt|template)"|code\b[^>]*\sdata-i18n-inline="prompt")/u;
    if (!marker.test(block)) return block;
    // A translated prompt is one run of text; the no-wrap spans around flags belong to the source text.
    return block
      .replace(/<span class="nobr-flag">([^<]*)<\/span>/gu, '$1')
      .replace(/(>)[^<>]+(?=<)/gu, '$1');
  });

const isChapter = (value: unknown): value is Record<string, unknown> =>
  value !== null && typeof value === 'object' && !Array.isArray(value) && 'title' in value;

const chapterList = async (path: string): Promise<Record<string, unknown>[]> => {
  const parsed: unknown = JSON.parse(await text(path));
  assert.ok(Array.isArray(parsed) && parsed.every(isChapter), path);
  return parsed;
};

const captions = (source: string) =>
  source
    .trim()
    .split(/\r?\n\r?\n/u)
    .filter((block) => block.includes('-->'))
    .map((block) => {
      const lines = block.split(/\r?\n/u);
      const time = lines.findIndex((line) => line.includes('-->'));
      return { header: lines.slice(0, time + 1), value: lines.slice(time + 1).join(' ') };
    });

/** The Russian text of this phrase is in metarepository.ru.md; the dictionaries know only the glossary term. */
const RUSSIAN_IN_MARKDOWN = new Set(['guides/p4-metarepository/02.json: Workspace']);
/** Most phrases have a Russian text and get the full comparison; fewer means that the pairs are lost. */
const LEAST_COMPARED_WITH_RUSSIAN = 6_600;

await test('a Hebrew text without a Russian pair keeps the numbers and file names of the English key', () => {
  assert.deepEqual(missingEnglishLiterals('Show all · 15 lines', 'הצג הכול · 13 שורות'), [
    'numbers',
  ]);
  assert.deepEqual(missingEnglishLiterals('Open intent.md', 'פתחו את הקובץ'), ['intent.md']);
  assert.deepEqual(missingEnglishLiterals('Tested on 2023-06-14', 'נבדק ב-14.06.2023'), []);
});

await test('a Hebrew text keeps the Latin words of the Russian one and adds only kept names and quoted English', () => {
  const russian = 'статья о Git на Хабре';
  const english = 'an article about Git on Habr';
  assert.deepEqual(missingTerms(russian, 'מאמר על Git באתר Habr', english), []);
  assert.deepEqual(missingTerms(russian, 'מאמר על Git באתר Medium', english), ['Latin tokens']);
  assert.deepEqual(missingTerms(russian, 'מאמר באתר Habr', english), ['Git', 'Latin tokens']);
  assert.deepEqual(missingTerms(russian, 'מאמר על Git ו-Git', english), ['Latin tokens']);
  const command = 'Type “continue” in the task';
  assert.deepEqual(missingTerms('Напишите «продолжай»', 'כתבו "continue"', command), []);
  assert.deepEqual(missingTerms('Напишите «продолжай»', 'כתבו in the task', command), [
    'Latin tokens',
  ]);
});

// Latin words stand out only against Cyrillic, so the Hebrew text is compared with the Russian one of the same phrase.
/** A name that Hebrew keeps in English, such as a button of an English program. */
const keptInEnglish = (file: string, key: string): string[] =>
  key.split(' ').length > 4 ? [`${file}: left in English: ${key}`] : [];

/** Without a Russian pair only numbers, literals and file names can be told from the English key. */
const noPairFailures = (file: string, key: string, translated: string): string[] => {
  const missing = missingEnglishLiterals(key, translated);
  return missing.length === 0 ? [] : [JSON.stringify({ file, key, translated, missing })];
};

/** One English phrase may have several Russian texts; the Hebrew one follows any of them. */
const followAnyRussian = (pair: {
  file: string;
  key: string;
  translated: string;
  russian: readonly string[];
}): string[] => {
  const { file, key, translated, russian } = pair;
  const variants = russian.map((source) => ({
    source,
    missing: missingTerms(source, translated, key),
  }));
  return variants.every(({ missing }) => missing.length > 0)
    ? [JSON.stringify({ file, key, translated, variants })]
    : [];
};

interface EntryCheck {
  failures: string[];
  compared: boolean;
}

interface FileCheck {
  failures: string[];
  compared: number;
}

const checkCatalogEntry = (file: string, key: string, translated: string): EntryCheck => {
  if (translated === key) return { failures: keptInEnglish(file, key), compared: false };
  const russian = RUSSIAN_IN_MARKDOWN.has(`${file}: ${key}`) ? [] : russianTextsOf(key);
  if (russian.length === 0)
    return { failures: noPairFailures(file, key, translated), compared: false };
  return { failures: followAnyRussian({ file, key, translated, russian }), compared: true };
};

/** Every catalog key of one file and how many of its phrases had a Russian pair. */
const checkCatalogFile = async (dir: string, file: string): Promise<FileCheck> => {
  const catalog: unknown = JSON.parse(await text(join(dir, file)));
  assert.ok(catalog && typeof catalog === 'object' && !Array.isArray(catalog), file);
  const failures: string[] = [];
  let compared = 0;
  for (const [key, translated] of Object.entries(catalog)) {
    assert.ok(typeof translated === 'string', file);
    const check = checkCatalogEntry(file, key, translated);
    failures.push(...check.failures);
    if (check.compared) compared += 1;
  }
  return { failures, compared };
};

await test('Hebrew catalogs preserve Latin terms, code literals and numbers of the Russian text', async () => {
  const dir = 'data/i18n/he';
  const checks: FileCheck[] = [];
  for (const file of (await readdir(dir, { recursive: true }))
    .filter((file) => file.endsWith('.json'))
    .sort())
    checks.push(await checkCatalogFile(dir, file));
  const failures = checks.flatMap(({ failures: fileFailures }) => fileFailures);
  const comparedWithRussian = checks.reduce((total, { compared }) => total + compared, 0);
  assert.equal(failures.length, 0, failures.join('\n'));
  assert.ok(comparedWithRussian >= LEAST_COMPARED_WITH_RUSSIAN, String(comparedWithRussian));
});

await test('spoken amounts and fractions remain comparable after localization', () => {
  const amount = compareCaptionQuantities('сто миллионов один рубль', '100,000,001 רובל');
  assert.deepEqual(amount.sourceValues, [100_000_001]);
  assert.deepEqual(amount.translatedValues, amount.sourceValues);
  assert.equal(compareCaptionQuantities('полтора месяца', 'חצי חודש').matches, false);
  assert.equal(compareCaptionQuantities('двести сорок месяцев', '44 חודשים').matches, false);
});

/** Outside a financial context the written digits of the source must all appear. */
const assertWrittenDigits = (source: string, value: string, at: string): void => {
  const actual = numbers(value);
  for (const expected of numbers(source)) assert.ok(actual.includes(expected), at);
};

/** One Hebrew cue keeps the amounts of the original, drops no currency and takes no foreign one. */
const assertHebrewCue = (cue: {
  film: string;
  index: number;
  source: string;
  value: string;
}): void => {
  const { film, index, source, value } = cue;
  const at = film + ' cue ' + String(index + 1);
  const quantity = compareCaptionQuantities(source, value);
  assert.deepEqual(quantity.translatedValues, quantity.sourceValues, at);
  // Compare written digits as well on cues outside a financial context.
  if (!quantity.checked) assertWrittenDigits(source, value, at);
  assert.ok(!foreignCurrency.test(value), at);
  if (/рубл|₽/iu.test(source)) assert.match(value, /רובל|₽/u, at);
};

/** A Hebrew chapter keeps its place and time and turns a Cyrillic title into Hebrew. */
const assertChapterPair = (
  chapter: Record<string, unknown>,
  source: Record<string, unknown>,
  file: string,
): void => {
  assert.deepEqual(chapter, { ...source, title: chapter.title, chapter: chapter.chapter });
  assert.ok(typeof chapter.title === 'string' && chapter.title.length > 0);
  if (typeof source.title === 'string' && /[А-Яа-яЁё]/u.test(source.title))
    assert.match(chapter.title, /[א-ת]/u, file);
};

/** The Hebrew chapter list repeats the original list except for the titles. */
const assertChapterLists = async (film: { chapters: string }): Promise<void> => {
  const ru = await chapterList(film.chapters);
  const he = await chapterList(film.chapters.replace(/\.json$/u, '.he.json'));
  assert.equal(he.length, ru.length);
  for (const [index, chapter] of he.entries()) {
    const source = ru[index];
    if (source === undefined) throw new Error(`${film.chapters}: no source chapter ${index + 1}`);
    assertChapterPair(chapter, source, film.chapters);
  }
};

/** One film: the Hebrew track keeps every cue time and content, and so do the chapters. */
const assertFilmTracks = async (film: { vtt: string; chapters: string }): Promise<void> => {
  const original = captions(await text(film.vtt));
  const hebrew = captions(await text(film.vtt.replace(/\.vtt$/u, '.he.vtt')));
  assert.deepEqual(
    hebrew.map((cue) => cue.header),
    original.map((cue) => cue.header),
    film.vtt,
  );
  assert.ok(
    hebrew.every((cue) => /[א-ת]/u.test(cue.value)),
    film.vtt,
  );
  for (const [index, cue] of original.entries()) {
    const value = hebrew[index]?.value;
    if (value === undefined) throw new Error(`${film.vtt}: no Hebrew cue ${index + 1}`);
    assertHebrewCue({ film: film.vtt, index, source: cue.value, value });
  }
  await assertChapterLists(film);
};

await test('every stored Hebrew track preserves the original cue and chapter timing', async () => {
  const films = [
    ...ALL_GUIDE_VIDEOS,
    {
      vtt: 'video/landing-route/landing-route.vtt',
      chapters: 'video/landing-route/landing-route.chapters.json',
    },
  ];
  const landing = 'video/landing-route/landing-route.chapters';
  const chapterCues = captions(await text(landing + '.vtt'));
  const translatedCues = captions(await text(landing + '.he.vtt'));
  assert.deepEqual(
    translatedCues.map(({ header }) => header),
    chapterCues.map(({ header }) => header),
  );
  assert.ok(translatedCues.every(({ value }) => /[א-ת]/u.test(value)));
  for (const film of films) await assertFilmTracks(film);
});

await test('the normal build serves Hebrew at each content route with reciprocal language links', async (t) => {
  const output = await mkdtemp(join(tmpdir(), 'hebrew-course-'));
  t.after(() => rm(output, { recursive: true, force: true }));
  await buildLearningSite(output);
  const pages = (await readdir(join(output, 'ru'), { recursive: true })).filter((file) =>
    file.endsWith('.html'),
  );
  let contentPages = 0;
  for (const page of pages) {
    const ru = await text(join(output, 'ru', page));
    if (!ru.includes('http-equiv="refresh"')) {
      contentPages += 1;
      const he = await text(join(output, 'he', page));
      assert.match(ru, /hreflang="he"/u, page);
      assert.match(he, /<html[^>]*lang="he"[^>]*dir="rtl"/u, page);
      assert.match(he, /lang="he" aria-current="page"/u, page);
      assert.match(he, /hreflang="ru"/u, page);
      assert.match(he, /<title>[^<]*[א-ת][^<]*<\/title>/u, page);
      assert.match(he, /property="og:locale" content="he_IL"/u, page);
      const en = await text(join(output, 'en', page));
      assert.deepEqual(protectedBlocks(he), protectedBlocks(en), page);
    }
  }
  assert.ok(contentPages > 0);
  for (const folder of ['credit-calculator-intents', 'intent-plan']) {
    const path = join('guides/examples', folder);
    const page = await text(join(output, 'he', path, 'intent-template.html'));
    assert.match(page, /href="intent-template\.md" download/u, path);
    assert.equal(
      await text(join(output, 'he', path, 'intent-template.md')),
      await text(join('docs/pages/sdlc-development', path, 'intent-template.he.md')),
      path,
    );
  }
  const corporate = await text(join(output, 'he/corporate-resources.html'));
  const prompts = [
    ...corporate.matchAll(/<code\b[^>]*data-i18n-inline="prompt"[^>]*>([^<]+)<\/code>/gu),
  ];
  assert.deepEqual(
    prompts.map(([, prompt]) => prompt),
    ['/openspec הצג את מצב השינוי', 'ענו בדיוק: החיבור עובד', 'ענו בדיוק: החיבור עובד'],
  );
  assert.match(corporate, /["״]החיבור עובד["״]/u);
});

const MIRRORED_ARROW: Readonly<Record<string, string>> = { '→': '←', '←': '→' };
const LEFT_TO_RIGHT = String.raw`[\p{Script=Latin}\p{Script=Cyrillic}]`;
const MENU_PATH_ARROW = new RegExp(
  `(?<=${LEFT_TO_RIGHT}[^\\p{L}]*)[→←](?=[^\\p{L}]*${LEFT_TO_RIGHT})`,
  'gu',
);
const arrowsIn = (value: string): string[] => value.match(/[→←]/gu) ?? [];

/** Every arrow in a line goes right to left, unless the whole line is a left-to-right menu path. */
const expectedArrows = (source: string, value: string): string[] => {
  const sourceArrows = arrowsIn(source);
  const linesWithArrows = value.split('\n').filter((line) => arrowsIn(line).length > 0);
  let arrowIndex = 0;
  return linesWithArrows.flatMap((line) => {
    const lineArrows = arrowsIn(line);
    const corresponding = sourceArrows.slice(arrowIndex, arrowIndex + lineArrows.length);
    arrowIndex += lineArrows.length;
    const menuPath = line.match(MENU_PATH_ARROW)?.length === lineArrows.length;
    return menuPath ? corresponding : corresponding.map((arrow) => MIRRORED_ARROW[arrow] ?? arrow);
  });
};

/** A Hebrew value whose arrows neither match the source count nor mirror it is wrong. */
const wrongArrows = (file: string, source: string, value: string): string[] => {
  const actual = arrowsIn(value);
  if (actual.length !== arrowsIn(source).length) return [];
  return actual.join('') !== expectedArrows(source, value).join('') ? [`${file}: ${value}`] : [];
};

await test('Hebrew arrows follow the right-to-left reading direction', async () => {
  assert.deepEqual(expectedArrows('Проблема → цель', 'בעיה ← מטרה'), ['←']);
  assert.deepEqual(expectedArrows('Settings → Providers', 'Settings → Providers'), ['→']);
  assert.deepEqual(expectedArrows('Правка → Commit → Push', 'תיקון ← Commit ← Push'), ['←', '←']);
  const folder = 'data/i18n/he';
  const wrong: string[] = [];
  const files = (await readdir(folder, { recursive: true })).filter((file) =>
    file.endsWith('.json'),
  );
  for (const file of files) {
    const catalog: unknown = JSON.parse(await text(join(folder, file)));
    assert.ok(catalog && typeof catalog === 'object', file);
    for (const [source, translated] of Object.entries(catalog))
      wrong.push(...wrongArrows(file, source, String(translated)));
  }
  assert.deepEqual(wrong, []);
});
