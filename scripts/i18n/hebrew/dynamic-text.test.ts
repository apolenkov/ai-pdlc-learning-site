import assert from 'node:assert/strict';
import { test } from 'node:test';

import { htmlTokens } from '../../../docs/pages/sdlc-development/guides/renderer/html-text.ts';
import { renderFinale } from '../../../docs/pages/sdlc-development/route-strip/finale.ts';
import { minutes } from '../../../docs/pages/sdlc-development/route-strip/model.ts';
import { renderReading } from '../../../docs/pages/sdlc-development/route-strip/reading-time.ts';
import { STEPS } from '../../../docs/pages/sdlc-development/route-strip/strip.ts';
import { guideVideoOverlay } from '../../video/player/guide-video-overlay.ts';
import { findTranslation } from '../core.ts';
import { importRussianEdition } from '../edition/hooks.ts';
import { translatePage } from '../page-dictionary.ts';
import { hebrewDictionary } from './catalogs.ts';
import { hebrewDynamicText } from './dynamic-text.ts';

const pageCode = (name: string): string =>
  new URL(`../../../docs/pages/sdlc-development/route-strip/${name}`, import.meta.url).href;
const russian = {
  ...(await importRussianEdition<{ minutes: typeof minutes }>(pageCode('model.ts'))),
  ...(await importRussianEdition<{ renderReading: typeof renderReading }>(
    pageCode('reading-time.ts'),
  )),
};
const dictionary = hebrewDictionary('guides/p2-git.html', process.cwd());
const hebrew = (label: string): string | undefined =>
  hebrewDynamicText(label, (phrase) => findTranslation(phrase, dictionary));

await test('labels put together in the browser have a Hebrew text', () => {
  const labels: Readonly<Record<string, string>> = {
    'Copy: git status': 'העתקה: git status',
    'Start: Change plan': 'התחילו: Change plan',
    'Continue: Step 3 · Change plan': 'להמשיך: שלב 3 · תוכנית שינויים',
    'Continue: Step 3 · Change plan, section 4': 'להמשיך: שלב 3 · תוכנית שינויים, חלק 4',
    'Continue: Step 3 · Change plan, self-check': 'להמשיך: שלב 3 · תוכנית שינויים, בדיקה עצמית',
    'Step 3 · Change plan, section 4': 'שלב 3 · תוכנית שינויים, חלק 4',
    'Step 3 · Change plan, self-check': 'שלב 3 · תוכנית שינויים, בדיקה עצמית',
    '2 of 10 required steps passed.': 'הושלמו 2 מתוך 10 שלבי חובה.',
    'Video: 14 min in passed lessons, 40 min left.':
      'וידאו: 14 דקות בשלבים שהושלמו, נותרו 40 דקות.',
    'Added 12 progress items; 2 unknown items skipped':
      'נוספו 12 פריטי התקדמות; דולגו 2 פריטים לא מוכרים',
    'Added 1 progress item; 1 unknown item skipped': 'נוסף פריט התקדמות אחד; דולג פריט אחד לא מוכר',
    'Show all · 25 lines': 'להציג את כל הקוד · 25 שורות',
    'completed ≈ 7 min ·': 'הושלמו כ־7 דקות ·',
    'remaining ≈ 47 min videos': 'נותרו כ־47 דקות של סרטונים',
    '24 months': '24 חודשים',
    'Video 3:05': 'סרטון 3:05',
    'Step — passed': 'Step — הושלם',
    'Step — you are here': 'Step — אתם כאן',
    'Step — self-check complete': 'Step — הבדיקה העצמית הושלמה',
    '1 of 5': '1 מתוך 5',
    '7 steps and preparation: ≈ 54 min of video from intent to code.':
      '7 שלבים והכנה: כ־54 דקות של סרטונים, מהכוונה ועד הקוד.',
    '4 steps and preparation: ≈ 19 min of video from problem to an accepted intent.':
      '4 שלבים והכנה: כ־19 דקות של סרטונים, מהבעיה ועד כוונה מאושרת.',
  };
  const lookup = (phrase: string): string | undefined => {
    if (phrase === 'Change plan') return phrase;
    if (phrase === 'Step 3 · Change plan') return 'שלב 3 · תוכנית שינויים';
    return undefined;
  };
  for (const [label, expected] of Object.entries(labels))
    assert.equal(hebrewDynamicText(label, lookup), expected);
  assert.equal(hebrewDynamicText('Start: a title without a translation', lookup), undefined);
});

await test('the last card of the course and its messages have a Hebrew text', () => {
  const page = hebrewDictionary('guides/d1-delivery.html', process.cwd());
  const lookup = (phrase: string): string | undefined => findTranslation(phrase, page);
  const every = new Set(STEPS.map(({ id }) => id));
  const texts = [new Set<string>(), every].flatMap((done) => {
    const html = renderFinale(STEPS, done, { totalSeconds: 3192 });
    const titles = [...html.matchAll(/ title="([^"]+)"/gu)].map(([, title]) => title!);
    return [...htmlTokens(html).filter((token) => !token.startsWith('<')), ...titles];
  });
  const missing = texts.filter(
    (text) =>
      !['Git', 'SDD'].includes(text) &&
      /[a-z]{2}/iu.test(text) &&
      (lookup(text) ?? hebrewDynamicText(text, lookup)) === undefined,
  );
  assert.deepEqual([...new Set(missing)], []);
  assert.match(
    hebrewDynamicText(
      'Step 1 · Requirements in Git: passed — the dot on the route is marked',
      lookup,
    ) ?? '',
    /^[^a-z]*Git: הושלם — הנקודה במסלול סומנה$/u,
  );
  assert.notEqual(lookup('Reset all self-check progress in this browser?'), undefined);
});

await test('a step with two statuses has a Hebrew name and both statuses', () => {
  assert.equal(
    hebrew('Preparation 1 · Why change the process — passed — self-check complete'),
    'הכנה של 1 · מדוע אנחנו משנים את התהליך — הושלם — הבדיקה העצמית הושלמה',
  );
  assert.equal(
    hebrew('Preparation 1 · Why change the process — you are here — self-check complete'),
    'הכנה של 1 · מדוע אנחנו משנים את התהליך — אתם כאן — הבדיקה העצמית הושלמה',
  );
});

await test('the time on a step reads in all three languages', () => {
  const times = { '0a': 30, '1': 600 };
  assert.match(renderReading(times, '0a'), /you spent under a minute; .+ about 11 min\./u);
  assert.match(
    russian.renderReading(times, '0a'),
    /меньше минуты, на всём маршруте — ≈\s11\sмин\./u,
  );
  assert.match(
    hebrew(renderReading(times, '0a')) ?? '',
    /^הזמן שלכם בשלב הזה: פחות מדקה\. במסלול כולו: כ־11 דקות\./u,
  );
  assert.equal(minutes(61), '≈ 2 min');
  assert.match(russian.minutes(61), /^≈\s2\sмин$/u);
});

await test('a Hebrew page translated twice stays the same', () => {
  const changed = Object.values(dictionary).filter((value) => {
    const again = findTranslation(value, dictionary) ?? hebrew(value);
    return again !== undefined && again !== value;
  });
  assert.deepEqual(changed, []);
});

await test('the links after a film are in Hebrew, the optional branches too', async () => {
  const page = 'guides/s4-product.html';
  const catalog = hebrewDictionary(page, process.cwd());
  const lookup = (phrase: string): string | undefined => findTranslation(phrase, catalog);
  const { html } = await translatePage(guideVideoOverlay(page), 'he', catalog, (value) =>
    hebrewDynamicText(value, lookup),
  );
  const texts = htmlTokens(html).filter((token) => !token.startsWith('<'));
  assert.equal(texts.filter((text) => text.includes('(לא חובה)')).length, 2);
  assert.deepEqual(
    texts.filter((text) => /[a-z]{2}/iu.test(text)),
    [],
  );
});
