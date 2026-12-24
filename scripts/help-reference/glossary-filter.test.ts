import assert from 'node:assert/strict';
import test from 'node:test';

import {
  matchesQuery,
  mountGlossaryFilter,
} from '../../docs/pages/sdlc-development/glossary-filter.ts';
import { readPageSource } from '../site/build/pages/page-parts.ts';

await test('a query finds every typed word, whatever the case, the ё and the typeset spaces', () => {
  const text = 'Приёмка: результат проверяет владелец\u00a0продукта и\u00a0non\u2011functional';
  for (const query of ['', '  ', 'приемка', 'ПРОДУКТА владелец', 'non-functional'])
    assert.ok(matchesQuery(text, query), query);
  // A phone keyboard types the curly apostrophe.
  assert.ok(matchesQuery("The user's goal", 'user\u2019s'));
  for (const query of ['архитектор', 'приемка архитектор']) assert.ok(!matchesQuery(text, query));
});

await test('a typed word begins a word of the text, so a short abbreviation stays precise', () => {
  assert.ok(matchesQuery('PR · pull request', 'pr'));
  assert.ok(!matchesQuery('A person approves the result', 'PR'));
  assert.ok(!matchesQuery('Проверка версии', 'ИИ'));
  assert.ok(matchesQuery('Мета-репозиторий', 'репозиторий'));
  // Hebrew: "to the model" is one word, and the noun inside it is still found.
  assert.ok(
    matchesQuery(
      '\u05D1\u05E7\u05E9\u05D4 \u05DC\u05DE\u05D5\u05D3\u05DC',
      '\u05DE\u05D5\u05D3\u05DC',
    ),
  );
});

await test('every term has its own permanent link, and the field is hidden without scripts', async () => {
  const html = await readPageSource('glossary.html');
  const rows = [
    ...html.matchAll(
      /<div class="reference-glossary-row" id="(term-[a-z\d-]+)"><dt><a href="#([^"]+)">/gu,
    ),
  ];
  assert.equal(rows.length, [...html.matchAll(/<dt>/gu)].length);
  assert.equal(new Set(rows.map(([, id]) => id)).size, rows.length);
  for (const [, id, target] of rows) assert.equal(target, id);
  assert.match(html, /<div class="glossary-filter" role="search" data-glossary-filter hidden>/u);
  assert.match(html, /<script defer src="\.\/glossary-filter\.js"><\/script>/u);
});

const EVERY_TERM = [
  'LLM',
  'Prompt',
  'ChatGPT',
  'Merge request (MR)',
  'On-prem',
  'One-way publishing',
  'Git',
  'ИИ',
];

type Listener = (event: { key?: string }) => void;

/** Two sections of the glossary with the field above them, as far as the script reads them. */
const createGlossary = () => {
  const row = (term: string, definition: string, id = `term-${term.toLowerCase()}`) => ({
    id,
    hidden: false,
    children: [{ textContent: term }, { textContent: definition }],
  });
  const group = (rows: ReturnType<typeof row>[]) => ({
    hidden: false,
    rows,
    querySelectorAll: () => rows,
  });
  const groups = [
    group([row('LLM', 'Large language model'), row('Prompt', 'A request to a model')]),
    group([row('ChatGPT', 'An assistant in the browser')]),
    group([
      row(
        'Merge request (MR)',
        'A proposal to merge a branch (called a pull request, PR, in GitHub)',
      ),
    ]),
    group([row('On-prem', 'Runs inside the company'), row('One-way publishing', 'A copy')]),
    group([row('Git', 'A version control system'), row('ИИ', 'Помощник', 'term-ai')]),
  ];
  const attributes = new Set<string>();
  const section = {
    querySelectorAll: () => groups,
    toggleAttribute: (name: string, on: boolean) => {
      if (on) attributes.add(name);
      else attributes.delete(name);
    },
  };
  const listeners = new Map<string, Listener>();
  const input = {
    value: '',
    addEventListener: (type: string, listener: Listener) => {
      listeners.set(type, listener);
    },
  };
  const empty = { hidden: true };
  const field = {
    hidden: true,
    querySelector: (selector: string) => (selector === 'input' ? input : empty),
    closest: () => section,
  };
  const type = (value: string): void => {
    input.value = value;
    listeners.get('input')?.({});
  };
  const press = (key: string): void => {
    listeners.get('keydown')?.({ key });
  };
  const shown = (): string[] =>
    groups.flatMap(({ hidden, rows }) =>
      hidden
        ? []
        : rows.filter((item) => !item.hidden).map((item) => item.children[0]?.textContent ?? ''),
    );
  const doc = { querySelector: () => field };
  return { doc, field, empty, attributes, type, press, shown };
};

await test('typing narrows the list, says when nothing is found, and Escape brings everything back', () => {
  const page = createGlossary();
  Reflect.apply(mountGlossaryFilter, undefined, [page.doc]);
  assert.equal(page.field.hidden, false);
  assert.deepEqual(page.shown(), EVERY_TERM);
  assert.equal(page.attributes.has('data-filtering'), false);
  // "pr" is a term, so "Prompt" and "proposal" stay out; "pro" is read as the start of a word.
  page.type('pr');
  assert.deepEqual(page.shown(), ['Merge request (MR)']);
  page.type('pro');
  assert.deepEqual(page.shown(), ['Prompt', 'Merge request (MR)']);
  // A translated term is found by its English name too: it stands in the address of the row.
  page.type('AI');
  assert.deepEqual(page.shown(), ['ИИ']);
  page.type('model');
  assert.deepEqual(page.shown(), ['LLM', 'Prompt']);
  assert.equal(page.empty.hidden, true);
  assert.equal(page.attributes.has('data-filtering'), true);
  // A part of a joined name is found from three letters on.
  page.type('gpt');
  assert.deepEqual(page.shown(), ['ChatGPT']);
  // "on" is a word, not an abbreviation: it is read as the start of a name.
  page.type('on');
  assert.deepEqual(page.shown(), ['On-prem', 'One-way publishing']);
  page.type('kanban');
  assert.deepEqual(page.shown(), []);
  assert.equal(page.empty.hidden, false);
  page.press('Escape');
  assert.deepEqual(page.shown(), EVERY_TERM);
  assert.equal(page.empty.hidden, true);
  assert.equal(page.attributes.has('data-filtering'), false);
});
