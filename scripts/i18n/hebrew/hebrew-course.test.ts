import assert from 'node:assert/strict';
import { mkdtemp, readdir, readFile, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { test } from 'node:test';

import { buildLearningSite } from '../../site/build/build-learning-pages.ts';
import { ALL_GUIDE_VIDEOS } from '../../video/player/guide-video/guide-video.ts';
import { normalizeTranslationText } from '../core.ts';
import { CONTEXT_MARK } from '../phrases.ts';
import { russianTextsOf } from '../source-text/russian-catalog-test-support.ts';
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

// Match whole technical names, including CLI flags, filenames and directory separators.
// A group of adjacent Latin words in the original must occur as one phrase in Hebrew.
const latinWord = /(?:--?|[.@])?[A-Za-z][A-Za-z0-9]*(?:[./_+#-]+[A-Za-z0-9]+)*[+/]*/gu;
const latinTerms = (value: string): string[] =>
  [...value.matchAll(latinWord)].map(([term]) => term);
const protectedPhrases = (source: string): string[] => {
  const phrase = new RegExp(latinWord.source + '(?: ' + latinWord.source + ')*', 'gu');
  return [...source.matchAll(phrase)].map(([term]) => term);
};

const literalIdentifiers = (source: string): string[] =>
  [
    ...source.matchAll(
      /`([^`]+)`|(?:boundary-[bc]|other-boundary|draft\.txt|with(?:out)?-git|FR-\d+|Pull check|First version of intent|<(?:REPOSITORY_LINK|STEP_3_REQUEST_LINK)>)/gu,
    ),
  ].map(([match, code]) => code ?? match);

const foreignCurrency = /₪|ש[״"']ח|(?<![א-ת])[בהלוכ]{0,2}שקל(?:ים|י)?(?![א-ת])/u;

const numbers = (value: string): string[] =>
  (value.match(/\d+(?:[ \u00a0\u202f,]\d{3}(?!\d))*(?:[.,]\d+)?/gu) ?? [])
    .map((number) => number.replace(/[ \u00a0\u202f,](?=\d{3}(?:\D|$))/gu, '').replace(',', '.'))
    .sort();

/** The words of the first list that the second one has fewer times. */
const wordsOnlyIn = (words: readonly string[], other: readonly string[]): string[] => {
  const rest = [...other];
  return words.filter((word) => {
    const at = rest.indexOf(word);
    if (at !== -1) rest.splice(at, 1);
    return at === -1;
  });
};

/** Names and terms that Hebrew writes in Latin letters where the Russian text has a word of its own. */
const HEBREW_KEEPS = new Set(
  'Habr IT OpenCode OpenSpec SHA diff epic fork hash hooks registry store trace'.split(' '),
);

/** English is the original: Hebrew may add to the Latin words of the Russian text a kept name or a quoted text of the English one. */
const addedFromEnglish = (translated: string, english: string): string[] => {
  const phrase = english.split(CONTEXT_MARK)[0] ?? english;
  const quoted = [...translated.matchAll(/"([^"]+)"/gu)]
    .map(([, text = '']) => text)
    .filter((text) => phrase.includes(text));
  return [
    ...quoted.flatMap(latinTerms),
    ...latinTerms(phrase).filter((word) => HEBREW_KEEPS.has(word)),
  ];
};

const missingTerms = (source: string, translated: string, english = ''): string[] => {
  // Catalog keys collapse whitespace, while copyable translations retain their line breaks.
  const normalized = normalizeTranslationText(translated);
  const expectedSource = source
    .replaceAll('<ССЫЛКА_НА_РЕПОЗИТОРИЙ>', '<REPOSITORY_LINK>')
    .replaceAll('<ССЫЛКА_НА_ЗАПРОС_ШАГА_3>', '<STEP_3_REQUEST_LINK>');
  const terms = [...protectedPhrases(expectedSource), ...literalIdentifiers(expectedSource)];
  const missing = [...new Set(terms)].filter((term) => {
    const expected = expectedSource.split(term).length - 1;
    return normalized.split(term).length - 1 < expected;
  });
  if (
    /^Скопировать: (?:git|openspec|npm|cd|printf|mkdir|node|touch|if|New-Item|cat)\b/u.test(source)
  ) {
    if (translated !== 'העתקה: ' + source.slice('Скопировать: '.length))
      missing.push('copied command');
  } else {
    const prose = literalIdentifiers(expectedSource).reduce(
      (value, id) => value.replaceAll(id, ''),
      translated,
    );
    if (/\p{Script=Cyrillic}/u.test(prose)) missing.push('untranslated prose');
  }
  // A hyphen attaching a Russian or Hebrew prefix to a name is not a CLI flag.
  const sourceTerms = latinTerms(
    expectedSource.replace(/([\p{Script=Cyrillic}])[-־](?=[A-Za-z.@])/gu, '$1'),
  );
  const targetTerms = latinTerms(
    translated.replace(/([א-ת\p{Script=Cyrillic}])[-־](?=[A-Za-z.@])/gu, '$1'),
  );
  const allowed = wordsOnlyIn(addedFromEnglish(translated, english), sourceTerms);
  const foreign = wordsOnlyIn(wordsOnlyIn(targetTerms, sourceTerms), allowed);
  if (wordsOnlyIn(sourceTerms, targetTerms).length > 0 || foreign.length > 0)
    missing.push('Latin tokens');
  const sourceTerminals = source.match(/терминал/giu) ?? [];
  const translatedTerminals = translated.match(/טרמינל|מסוף|קונסולה/gu) ?? [];
  if (/В терминале/iu.test(source) && translatedTerminals.length === 0) missing.push('terminal');
  if (translatedTerminals.length > sourceTerminals.length) missing.push('extra terminal label');
  if (numbers(source).join('|') !== numbers(translated).join('|')) missing.push('numbers');
  const rubles = source.match(/₽|рубл[а-яё]*|руб\./giu) ?? [];
  const hebrewRubles = translated.match(/₽|רובל(?:ים)?/gu) ?? [];
  if (foreignCurrency.test(translated) || hebrewRubles.length < rubles.length)
    missing.push('currency');
  return missing;
};

const fileNameOrFlag =
  /(?<![\w-])--[a-z][\w-]*|[\w./-]+\.(?:docx|html|json|md|ts|txt|ya?ml)\b|(?<![\w/])\/[a-z][\w:-]+/gu;
const isoDates = (value: string): string =>
  value.replace(/\b(\d{2})\.(\d{2})\.(\d{4})\b/gu, '$3-$2-$1');

/** Hebrew writes this number as a word: "in step 1" is "in the first step". */
const NUMBERS_IN_WORDS = new Set([
  'What the product includes and how to interpret its terminology. Read this in step 1.',
]);

/** Without a Russian text of the phrase only numbers, code and file names can be told from the English prose. */
const missingEnglishLiterals = (key: string, translated: string): string[] => {
  const phrase = key.split(CONTEXT_MARK)[0] ?? key;
  const normalized = normalizeTranslationText(translated);
  const literals = [
    ...literalIdentifiers(phrase),
    ...[...phrase.matchAll(fileNameOrFlag)].map(([literal]) => literal),
  ];
  const missing = [...new Set(literals)].filter(
    (literal) => normalized.split(literal).length < phrase.split(literal).length,
  );
  if (
    !NUMBERS_IN_WORDS.has(phrase) &&
    numbers(isoDates(phrase)).join('|') !== numbers(isoDates(translated)).join('|')
  )
    missing.push('numbers');
  if (
    (translated.match(/[\p{Script=Cyrillic}-]+/gu) ?? []).some(
      (word) => word !== '-' && !phrase.includes(word),
    )
  )
    missing.push('untranslated prose');
  if (foreignCurrency.test(translated)) missing.push('currency');
  return missing;
};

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
await test('Hebrew catalogs preserve Latin terms, code literals and numbers of the Russian text', async () => {
  const dir = 'data/i18n/he';
  const failures: string[] = [];
  let comparedWithRussian = 0;
  for (const file of (await readdir(dir, { recursive: true }))
    .filter((file) => file.endsWith('.json'))
    .sort()) {
    const catalog: unknown = JSON.parse(await text(join(dir, file)));
    assert.ok(catalog && typeof catalog === 'object' && !Array.isArray(catalog), file);
    for (const [key, translated] of Object.entries(catalog)) {
      assert.ok(typeof translated === 'string', file);
      // A name that Hebrew keeps in English, such as a button of an English program.
      if (translated === key) {
        if (key.split(' ').length > 4) failures.push(`${file}: left in English: ${key}`);
        continue;
      }
      const russian = RUSSIAN_IN_MARKDOWN.has(`${file}: ${key}`) ? [] : russianTextsOf(key);
      if (russian.length === 0) {
        const missing = missingEnglishLiterals(key, translated);
        if (missing.length > 0) failures.push(JSON.stringify({ file, key, translated, missing }));
        continue;
      }
      comparedWithRussian += 1;
      const variants = russian.map((source) => ({
        source,
        missing: missingTerms(source, translated, key),
      }));
      // One English phrase may have several Russian texts; the Hebrew one follows any of them.
      if (variants.every(({ missing }) => missing.length > 0))
        failures.push(JSON.stringify({ file, key, translated, variants }));
    }
  }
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
  for (const film of films) {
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
      const value = hebrew[index]!.value;
      const at = film.vtt + ' cue ' + String(index + 1);
      const quantity = compareCaptionQuantities(cue.value, value);
      assert.deepEqual(quantity.translatedValues, quantity.sourceValues, at);
      // Compare written digits as well on cues outside a financial context.
      if (!quantity.checked) {
        const actual = numbers(value);
        for (const expected of numbers(cue.value)) assert.ok(actual.includes(expected), at);
      }
      assert.ok(!foreignCurrency.test(value), at);
      if (/рубл|₽/iu.test(cue.value)) assert.match(value, /רובל|₽/u, at);
    }
    const ru = await chapterList(film.chapters);
    const he = await chapterList(film.chapters.replace(/\.json$/u, '.he.json'));
    assert.equal(he.length, ru.length);
    for (const [index, chapter] of he.entries()) {
      const source = ru[index]!;
      assert.deepEqual(chapter, { ...source, title: chapter.title, chapter: chapter.chapter });
      assert.ok(typeof chapter.title === 'string' && chapter.title.length > 0);
      if (typeof source.title === 'string' && /[А-Яа-яЁё]/u.test(source.title)) {
        assert.match(chapter.title, /[א-ת]/u, film.chapters);
      }
    }
  }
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
    if (ru.includes('http-equiv="refresh"')) continue;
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
  const expected: string[] = [];
  let arrowIndex = 0;
  for (const line of value.split('\n')) {
    const lineArrows = arrowsIn(line);
    if (lineArrows.length === 0) continue;
    const corresponding = sourceArrows.slice(arrowIndex, arrowIndex + lineArrows.length);
    arrowIndex += lineArrows.length;
    const menuPath = line.match(MENU_PATH_ARROW)?.length === lineArrows.length;
    expected.push(
      ...(menuPath ? corresponding : corresponding.map((arrow) => MIRRORED_ARROW[arrow] ?? arrow)),
    );
  }
  return expected;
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
    for (const [source, translated] of Object.entries(catalog)) {
      const value = String(translated);
      const actual = arrowsIn(value);
      if (actual.length !== arrowsIn(source).length) continue;
      if (actual.join('') !== expectedArrows(source, value).join(''))
        wrong.push(`${file}: ${value}`);
    }
  }
  assert.deepEqual(wrong, []);
});
