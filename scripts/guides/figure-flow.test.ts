import assert from 'node:assert/strict';
import { existsSync } from 'node:fs';
import { readdir, readFile } from 'node:fs/promises';
import { test } from 'node:test';

import { elementBodies, withoutTags } from '../lib/html-text.ts';
import { planLearningSite } from '../site/build/build-learning-pages.ts';
import { addFigureFlows } from './figure-flow.ts';

const picture = (kind: string, body: string): string =>
  `<div class="course-figure__viewport"><svg role="img" aria-labelledby="t d" data-narrow="${kind}"><title id="t">Way</title>${body}</svg></div>`;
const flow = (html: string): string =>
  /<([ou]l) class="course-figure__flow"[^]*<\/\1>/u.exec(html)?.[0] ?? '';
const card = (text: string): string => `<g><rect fill="#fffdf8"/>${text}</g>`;

await test('steps become an ordered list in the order of the picture, the arrow caption before its step', () => {
  const html = addFigureFlows(
    picture(
      'steps',
      card(
        '<text class="course-figure__title" x="1" y="1">Branch</text><text x="1" y="2">limit-rows</text>',
      ) +
        '<path d="M0 0"/><text x="5" y="1">Push</text>' +
        '<g><rect fill="#e3f0ea"/><text class="course-figure__title" x="9" y="1">Request</text></g>',
    ),
  );
  assert.match(html, /<svg [^>]*aria-describedby="t-flow"/u);
  assert.equal(
    flow(html),
    '<ol class="course-figure__flow" id="t-flow" role="list" aria-labelledby="t">' +
      '<li><div class="course-figure__card"><strong>Branch</strong><span>limit-rows</span></div></li>' +
      '<li><div class="course-figure__caption"><span>Push</span></div>' +
      '<div class="course-figure__card course-figure__card--result"><strong>Request</strong></div></li></ol>',
  );
});

await test('a wrapped sentence, a note beside a file and a nested file keep their meaning', () => {
  const html = flow(
    addFigureFlows(
      picture(
        'cards',
        card(
          '<text x="1" y="1">Empty result —</text><text data-continues x="1" y="2">a file with headers</text>' +
            '<text class="course-figure__file" x="1" y="3">specs/</text><text x="9" y="3">rules</text>' +
            '<text class="course-figure__file" x="2" y="4">spec.md</text>',
        ),
      ),
    ),
  );
  assert.ok(html.startsWith('<ul '));
  assert.ok(
    html.includes('<span><span>Empty result —</span> <span>a file with headers</span></span>'),
  );
  assert.ok(html.includes('<span><code>specs/</code> <span>rules</span></span>'));
  assert.ok(html.includes('<span data-depth="1"><code>spec.md</code></span>'));
});

await test('a card that opens a panel is a button of the same panel', () => {
  const pick =
    '<g role="button" data-pick="an" aria-controls="pane-an" aria-pressed="false"><rect/><text x="1" y="1">Analyst</text></g>';
  assert.ok(
    flow(addFigureFlows(picture('cards', pick))).includes(
      '<button class="course-figure__card" type="button" data-pick="an" aria-controls="pane-an" aria-pressed="false"><span>Analyst</span></button>',
    ),
  );
});

await test('an arrow that goes back ends the list with the name of its card', () => {
  const title = '<text class="course-figure__title" x="1" y="1">Context</text>';
  const back = (id: string): string =>
    picture(
      'steps',
      `<g id="start"><rect/>${title}<text x="1" y="2">in one place</text></g>` +
        `<g><text data-returns="${id}" x="5" y="9">new signals</text></g>`,
    );
  assert.ok(
    flow(addFigureFlows(back('start'))).endsWith(
      '<li><div class="course-figure__caption"><span>new signals</span></div>' +
        '<div class="course-figure__card course-figure__card--return"><strong>Context</strong></div></li></ol>',
    ),
  );
  assert.throws(() => addFigureFlows(back('lost')), /does not exist: lost/u);
});

await test('a diagram that cannot give a phone view stops the build', () => {
  const build = (html: string) => () => addFigureFlows(html);
  assert.throws(build(picture('steps', '<text x="1" y="1">Alone</text>')), /has no cards/u);
  assert.throws(
    build(picture('steps', card('<text x="1" y="1">Step</text>') + '<text x="1" y="9">on</text>')),
    /leads nowhere/u,
  );
  assert.throws(
    build(picture('steps', card('<text transform="rotate(9)" x="1" y="1">Turned</text>'))),
    /Turn the group/u,
  );
  assert.throws(
    build(picture('steps', card('<text/>')).replace('</div>', '')),
    /its own viewport/u,
  );
});

const PENDING = new URL('./pending-figures/', import.meta.url);

/** Title ids of the diagrams that still scroll sideways on a phone. A file goes away with its last id. */
const pendingFigures = async (): Promise<string[]> => {
  const names = existsSync(PENDING) ? await readdir(PENDING) : [];
  const lists = await Promise.all(names.map((name) => readFile(new URL(name, PENDING), 'utf8')));
  return lists.flatMap((list) => {
    const ids: unknown = JSON.parse(list);
    assert.ok(Array.isArray(ids));
    return ids.map(String);
  });
};

const DIAGRAM =
  /<div class="course-figure__viewport[^>]*>\s*(<svg\b[^]*?<\/svg>)\s*<\/div>(<([ou]l) class="course-figure__flow"[^]*?<\/\3>)?/gu;

const diagramsOf = (html: string): { id: string; svg: string; list: string }[] =>
  [...html.matchAll(DIAGRAM)].map(([, svg = '', list = '']) => ({
    id: /\saria-labelledby="([^\s"]+)/u.exec(svg)?.[1] ?? 'a diagram without a title',
    svg,
    list,
  }));

/** Labels of the picture that its phone view does not have. */
const lostLabels = ({ svg, list }: { svg: string; list: string }): string[] => {
  const shown = new Set(withoutTags(list, '\n').split('\n'));
  return elementBodies(svg, 'text')
    .flatMap((label) => label.split(/<[^>]*>/u))
    .map((label) => label.trim())
    .filter((label) => label && !shown.has(label));
};

await test('every wide diagram has a phone view with all its labels, in every language', async () => {
  const site = await planLearningSite();
  const pending = (await pendingFigures()).sort();
  for (const language of ['ru', 'en', 'he']) {
    const diagrams = site
      .filter(({ path }) => path.startsWith(`${language}/`) && path.endsWith('.html'))
      .flatMap((entry) => ('content' in entry ? diagramsOf(entry.content) : []));
    const ready = diagrams.filter(({ list }) => list);
    assert.ok(ready.length > 0, `${language}: the phone views are found`);
    assert.deepEqual(
      diagrams
        .filter(({ list }) => !list)
        .map(({ id }) => id)
        .sort(),
      pending,
      `${language}: diagrams without a phone view`,
    );
    assert.deepEqual(
      ready
        .map((diagram) => ({ id: diagram.id, lost: lostLabels(diagram) }))
        .filter(({ lost }) => lost.length),
      [],
      `${language}: labels that a phone does not show`,
    );
  }
});
