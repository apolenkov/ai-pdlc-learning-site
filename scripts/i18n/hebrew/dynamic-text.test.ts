import assert from 'node:assert/strict';
import { test } from 'node:test';

import { minutes } from '../../../docs/pages/sdlc-development/route-strip/model.ts';
import { renderReading } from '../../../docs/pages/sdlc-development/route-strip/reading-time.ts';
import { findTranslation } from '../core.ts';
import { importRussianEdition } from '../edition/hooks.ts';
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
    'Show all · 25 lines': 'להציג את כל הקוד · 25 שורות',
    'completed ≈ 7 min ·': 'הושלמו כ־7 דקות ·',
    'remaining ≈ 47 min videos': 'נותרו כ־47 דקות של סרטונים',
    '24 months': '24 חודשים',
    'Video 3:05': 'סרטון 3:05',
    'Step — passed': 'Step — הושלם',
    'Step — you are here': 'Step — אתם כאן',
    'Step — self-check complete': 'Step — הבדיקה העצמית הושלמה',
    '1 of 5': '1 מתוך 5',
  };
  const lookup = (phrase: string): string | undefined =>
    phrase === 'Change plan' ? phrase : undefined;
  for (const [label, expected] of Object.entries(labels))
    assert.equal(hebrewDynamicText(label, lookup), expected);
  assert.equal(hebrewDynamicText('Start: a title without a translation', lookup), undefined);
});

await test('a step with two statuses has a Hebrew name and both statuses', () => {
  assert.equal(
    hebrew('Preparation 1 · Why we are changing the process — passed — self-check complete'),
    'הכנה של 1 · מדוע אנחנו משנים את התהליך — הושלם — הבדיקה העצמית הושלמה',
  );
  assert.equal(
    hebrew('Preparation 1 · Why we are changing the process — you are here — self-check complete'),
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
