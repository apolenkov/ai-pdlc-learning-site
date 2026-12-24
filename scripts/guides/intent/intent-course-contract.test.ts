import '../../i18n/edition/russian.ts';

import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import test from 'node:test';

import { buildRoute, routeLabel } from '../../../docs/pages/sdlc-development/route-strip/model.ts';
import { nextStep } from '../../../docs/pages/sdlc-development/route-strip/path.ts';
import { STEPS_INTENT } from '../../../docs/pages/sdlc-development/route-strip/steps.ts';
import { readPageSource } from '../../site/build/pages/page-parts.ts';
import { pageOutputPaths } from '../../site/build/pages/pages-route-manifest.ts';
import {
  INTENT_INDEX,
  INTENT_MAP_PART,
  readCourseNames,
  readIntentMapPart,
  readIntentPageSource,
  renderCourseMap,
  renderRouteSteps,
  ROUTE_STEPS,
} from '../../site/navigation/course-map/course-map.ts';
import { assertMapSteps } from '../../site/navigation/course-names/course-names-contract-fixtures.ts';
import { guideContent } from '../guide-content.ts';

const root = resolve(import.meta.dirname, '../../..');
const readSource = (path: string): Promise<string> => readFile(resolve(root, path), 'utf8');
const i4Sources = [
  'docs/pages/sdlc-development/guides/content/stage-intent/stage-i4.ts',
  'docs/pages/sdlc-development/guides/content/stage-intent/stage-i4-acceptance.ts',
];
const readI4 = async () => (await Promise.all(i4Sources.map(readSource))).join('\n');
const NBSP = '\u00a0';
const plain = (text: string): string => text.replaceAll(NBSP, ' ');

await test('intent course is registered under the name «Намерение и план»', async () => {
  const names = await readCourseNames();
  assert.ok(names.courses);
  assert.ok(names.courses.intent);
  assert.equal(names.courses.intent.title, `Намерение и${NBSP}план`);
  assert.equal(names.courses.intent.page, 'intent.html');
  assert.deepEqual(names.courses, {
    analysis: { title: names.courseTitle, page: 'index.html' },
    intent: { title: `Намерение и${NBSP}план`, page: 'intent.html' },
  });
});

await test('intent strip labels use «Намерение и план · Шаг N · название» without «из N»', async () => {
  const names = await readCourseNames();
  const route = buildRoute(names, {}, 'intent');
  assert.deepEqual(
    route.map((step) => step.id),
    ['0', '0a', 'sdd', 'metarepo', 'i1', 'i2', 'i3', 'i4'],
  );
  for (const step of route.filter((entry) => entry.id.startsWith('i'))) {
    const label = routeLabel(step);
    assert.ok(
      label.startsWith(`Намерение и${NBSP}план${NBSP}· Шаг${NBSP}${step.number}${NBSP}· `),
      `course step format: ${label}`,
    );
    assert.ok(!/из[ \u00a0]\d/u.test(label), `no «из N» in ${label}`);
  }
});

await test('intent course has no visible codes, «план работ», «три отметки», «должен/обязан»', async () => {
  const names = await readCourseNames();
  const route = buildRoute(names, {}, 'intent');
  const labels = route.map((step) => routeLabel(step)).join('\n');
  assert.ok(!/[НСП]1/u.test(labels), 'no Н1/С1/П1 codes in intent strip');
  const sources = await Promise.all(
    [
      'docs/pages/sdlc-development/guides/content/stage-intent/stage-i1.ts',
      'docs/pages/sdlc-development/guides/content/stage-intent/stage-i2.ts',
      'docs/pages/sdlc-development/guides/content/stage-intent/stage-i3.ts',
      ...i4Sources,
    ].map(readSource),
  );
  const text = plain(sources.join('\n')).toLowerCase();
  for (const banned of ['план работ', 'три отметки', 'должен', 'обязан']) {
    assert.ok(!text.includes(banned), `banned phrase in intent texts: ${banned}`);
  }
});

await test('intent guides are staged, chained i1→i2→i3→i4→analysis, and listed for output', () => {
  for (const id of ['i1', 'i2', 'i3', 'i4'] as const) {
    assert.ok(guideContent.stages[id], `stage ${id} is registered`);
    assert.ok(
      !('next' in guideContent.stages[id]),
      `${id}: the path is the only transition source`,
    );
  }
  for (const [from, to] of [
    ['i1', 'i2'],
    ['i2', 'i3'],
    ['i3', 'i4'],
  ] as const)
    assert.equal(nextStep(STEPS_INTENT, from)?.id, to);
  for (const page of [
    'guides/intent.html',
    'guides/i1-effect.html',
    'guides/i2-bounds.html',
    'guides/i3-plan.html',
    'guides/i4-accept.html',
  ] as const) {
    assert.ok((pageOutputPaths as readonly string[]).includes(page), `${page} is published`);
  }
});

await test('analysis consumers are unchanged: default route and labels stay stable', async () => {
  const names = await readCourseNames();
  const route = buildRoute(names, {});
  assert.deepEqual(
    route.map((step) => step.id),
    [
      '0',
      '0a',
      'sdd',
      'metarepo',
      '1',
      '2',
      '3',
      '4-team',
      '3-star',
      '4-new',
      '4-legacy',
      'architecture',
      'delivery',
      'testing',
      'release',
      'observation',
    ],
  );
  const labels = Object.fromEntries(route.map((step) => [step.id, routeLabel(step, true)]));
  const join = (...parts: string[]): string => parts.join(NBSP);
  const expected: Record<string, string> = {
    '0': join('Подготовка', '· Зачем меняем процесс'),
    '0a': join('Подготовка', '· Markdown, Git, GitLab'),
    sdd: join('Подготовка', '· SDD и OpenSpec'),
    metarepo: join('Подготовка', '· Метарепозиторий'),
    '1': join('1', '· Требования в Git'),
    '2': join('2', '· Проверяем и согласуем'),
    '3': join('3', '· Изменение в OpenSpec'),
    '4-team': join('4', '· Команда продукта'),
    '3-star': join('5', '· Контекст продукта'),
    '4-new': join('6а', '· Начинаем требования для нового продукта'),
    '4-legacy': join('6б', '· Описываем действующий продукт'),
    architecture: join('Разработка', '· Архитектура и дизайн'),
    delivery: join('Разработка', '· Практикум разработки'),
    testing: join('Проверка и выпуск', '· Тестирование и доказательства'),
    release: join('Проверка и выпуск', '· Решение о выпуске'),
    observation: join('Проверка и выпуск', '· Наблюдение за результатом'),
  };
  assert.deepEqual(labels, expected);
});

await test('the intent page has its name, its result and no second text about the course', async () => {
  const html = await readIntentPageSource(root);
  assert.match(html, /data-course="intent"/u);
  assert.match(html, /<!-- course-map:start -->/u);
  assert.match(plain(html), /<h1>Намерение и план<\/h1>/u);
  const goal = /<p class="head__goal">([^<]+)<\/p>/u.exec(html)?.[1] ?? '';
  assert.equal(
    plain(goal),
    'Опишете проблему, эффект и границы, составите план и получите одобрение владельца продукта.',
  );
  assert.doesNotMatch(
    html,
    /Уровень \d|Роли на|class="level|<table/u,
    'the levels and the roles are not told on the page of the lessons',
  );
});

await test('the levels of intent stay on their map, and the lessons promise no level', async () => {
  const map = await readPageSource('docs/pages/sdlc-development/intent-maturity-map.html');
  const mapLevels = [...map.matchAll(/<h3>([^<]+)<\/h3>/gu)].map((match) => match[1]!.trim());
  const names = ['Записано', 'Проверяемо', 'В репозитории с одобрением'];
  assert.deepEqual(
    mapLevels.filter((level) => names.includes(level)),
    names,
  );
  assert.doesNotMatch(plain(await readI4()), /достичь уровня|уровн[а-яё]* 3|maturity-map/u);
});

await test('the intent course verifies structure with the real linter and keeps the manual meaning check', async () => {
  const i4 = plain(await readI4());
  assert.ok(i4.includes('intent:lint'), 'step 4 names the real intent:lint command');
  assert.ok(i4.includes('--mode stage1'), 'the command runs in the stage-1 mode');
  assert.doesNotMatch(i4, /--mode analysis/u, 'the stage-1 course does not use the analysis mode');
  assert.match(
    i4,
    /<pre><code>npm run intent:lint -- [^<]*--mode stage1<\/code><\/pre>/u,
    'the command is one copyable terminal line',
  );
  assert.ok(
    i4.includes('intent lint passed (режим stage1)'),
    'the expected linter output is named',
  );
  assert.ok(
    i4.includes('standards/sdlc-analysis-standard'),
    'the working directory of the standard is named',
  );
  assert.match(i4, /чек-лист[а-яё]* смысла/u, 'the manual meaning checklist stays a separate item');
  assert.doesNotMatch(
    i4,
    /ручн[а-яё]* чек-лист[а-яё]* структуры/iu,
    'the manual structure checklist does not return in place of the linter',
  );
  const linked = [
    'docs/pages/sdlc-development/guides/content/stage-intent/stage-i2.ts',
    'docs/pages/sdlc-development/guides/examples/intent-plan/intent-template.md',
    'docs/pages/sdlc-development/guides/examples/intent-plan/weak-complete-intent.md',
  ];
  for (const file of linked) {
    const text = plain(await readSource(file));
    assert.match(
      text,
      /линтер[^]{0,600}i4-accept\.html/iu,
      `${file}: names the linter and links to the step 4 command`,
    );
    assert.doesNotMatch(
      text,
      /ручн[а-яё]* чек-лист[а-яё]* структуры/iu,
      `${file}: does not promise a manual structure checklist`,
    );
  }
});

await test('the intent course page carries the generated intent map', async () => {
  const page = await readSource(INTENT_INDEX);
  assert.ok(
    !page.includes('<section class="course-map"'),
    'the generated map is a separate part, so the page stays below the size limit',
  );
  const slot = /<!-- course-map:start -->([^]*?)<!-- course-map:end -->/u.exec(page);
  assert.ok(slot, 'the hand-written page keeps the map slot between the markers');
  assert.match(
    slot[1]!,
    /^\s*<!--[^]*?-->\s*$/u,
    'only the generated-part note sits between the markers: the build replaces everything between them, so authored text there would disappear (scripts/site/build/build-learning-pages.ts)',
  );
  const names = await readCourseNames(root);
  const generated = renderCourseMap(names, 'intent');
  assert.equal(
    await readIntentMapPart(root),
    generated,
    `run: node scripts/site/navigation/course-map/course-map.ts --write (${INTENT_MAP_PART})`,
  );
  const intent = await readIntentPageSource(root);
  assert.equal(
    page.split('<!-- course-map:start -->').length - 1,
    1,
    'the hand-written page keeps exactly one map slot',
  );
  assertMapSteps(intent, names, ['i1', 'i2', 'i3', 'i4']);
  assert.doesNotMatch(intent, /data-film=/u, 'the films stay in the lessons');
});

await test('intent pages use the shared menu and mark the intent stage', async () => {
  const intentFiles = [
    'docs/pages/sdlc-development/guides/intent.html',
    'docs/pages/sdlc-development/guides/i1-effect.html',
    'docs/pages/sdlc-development/guides/i2-bounds.html',
    'docs/pages/sdlc-development/guides/i3-plan.html',
    'docs/pages/sdlc-development/guides/i4-accept.html',
  ];
  for (const file of intentFiles) {
    const html = await readSource(file);
    const nav = /<nav\b[^>]*data-global-nav[\s\S]*?<\/nav>/u.exec(html)?.[0] ?? '';
    assert.ok(nav, `${file} has the shared menu`);
    assert.match(
      nav,
      /data-nav-item="map"[^>]*href="__COURSE_ROOT__#sdlc"/u,
      `${file} returns to the map`,
    );
    const mark = file.endsWith('/intent.html') ? 'page' : 'location';
    const course = `id="menu-stage-1-learning"[^>]*aria-current="${mark}"`;
    assert.match(nav, new RegExp(course, 'u'), file);
    assert.match(nav, /id="menu-stage-2-learning"/u, `${file}: menu names analysis`);
    assert.doesNotMatch(html, /data-catalog-return|site-catalog-return/u, file);
    assert.ok(!html.includes('К карте PDLC'), `${file} has no second map link`);
  }
});

await test('intent course has no OS-specific note', async () => {
  const intent = await readIntentPageSource(root);
  assert.doesNotMatch(intent, /platform-note/u, 'no platform note on the intent course page');
  assert.doesNotMatch(
    intent,
    /Инструкции для Windows, Linux и macOS/u,
    'no OS remainder from the analysis course',
  );
  for (const file of [
    'docs/pages/sdlc-development/guides/i1-effect.html',
    'docs/pages/sdlc-development/guides/i2-bounds.html',
    'docs/pages/sdlc-development/guides/i3-plan.html',
    'docs/pages/sdlc-development/guides/i4-accept.html',
  ]) {
    const html = await readSource(file);
    assert.doesNotMatch(html, /Инструкции для Windows, Linux и macOS/u, file);
  }
});

await test('intent route minutes follow the release switch and are shown once the films are released', async (t) => {
  type RouteJson = { course?: string; seconds: number | null }[];
  const parse = (json: string): RouteJson => {
    const value: unknown = JSON.parse(json);
    assert.ok(Array.isArray(value));
    const steps: unknown[] = value;
    return steps.map((step) => {
      assert.ok(step && typeof step === 'object' && 'seconds' in step);
      const { seconds } = step;
      assert.ok(seconds === null || typeof seconds === 'number');
      const course = 'course' in step && typeof step.course === 'string' ? step.course : undefined;
      return course === undefined ? { seconds } : { course, seconds };
    });
  };
  const names = await readCourseNames();
  const minutesOf = (json: string): (number | null)[] =>
    parse(json)
      .filter((step) => step.course === 'intent')
      .map((step) => step.seconds);
  // The catalogs of the menu and of the route differ only in a no-break space of a stage name.
  const spaced = (text: string): string => text.replaceAll('\u00a0', ' ');
  assert.equal(
    spaced(await readSource(ROUTE_STEPS)),
    spaced(await renderRouteSteps(names)),
    'run: node scripts/site/navigation/course-map/course-map.ts --write',
  );
  // The films are off the pages now; with them the route carries the lengths of the manifests.
  process.env.FILMS_ON_PAGES = 'all';
  t.after(() => {
    delete process.env.FILMS_ON_PAGES;
  });
  const released = await renderRouteSteps(names);
  assert.ok(minutesOf(released).every((seconds) => (seconds ?? 0) > 0));
  // The gate is a switch, not dead code: with the films unreleased the intent minutes disappear again.
  const hidden = await renderRouteSteps(names, root, false);
  assert.deepEqual(minutesOf(hidden), [null, null, null, null]);
  // Analysis keeps its minutes.
  assert.ok(parse(released).some((step) => !step.course && (step.seconds ?? 0) > 0));
});
