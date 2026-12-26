import '../../i18n/edition/russian.ts';

import assert from 'node:assert/strict';
import test from 'node:test';

import { renderGuide } from './learner-guide-test-support.ts';

/** The Step 4 guides send the reader back to step 5; in Russian the whole reference has its own phrase. */
const STEP_REFERENCE: Record<string, string> = {
  '4-team': 'шаг 5 «Контекст продукта» · практика',
  '4-new': 'шаг 5 «Контекст продукта» · следующий запрос',
  '4-legacy': 'шаг 5 «Контекст продукта» · следующий запрос',
};

const referenceCard = (html: string): string | undefined =>
  /<details class="card card--wide beginner-extra">[\s\S]*?<\/details>/u.exec(html)?.[0];

await test('the step 5 link in the Russian roles card is translated as a whole', async () => {
  for (const [id, reference] of Object.entries(STEP_REFERENCE)) {
    const card = referenceCard(await renderGuide(id));
    assert.ok(card, `${id}: the roles card remains`);
    assert.ok(card.includes(reference), `${id}: the link reads «${reference}»`);
    assert.doesNotMatch(card, / · (?:practice|next request)/u, `${id}: no English action left`);
  }
});
