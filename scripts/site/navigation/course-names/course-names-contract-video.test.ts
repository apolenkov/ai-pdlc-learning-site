import '../../../i18n/edition/russian.ts';

import assert from 'node:assert/strict';
import { copyFile, mkdir, mkdtemp, readdir, readFile, rm } from 'node:fs/promises';
import { dirname, resolve } from 'node:path';
import test from 'node:test';

import courseNames from '../../../../docs/pages/sdlc-development/course-names.json' with { type: 'json' };
import {
  buildRoute,
  routeLabel,
  routeState,
} from '../../../../docs/pages/sdlc-development/route-strip/model.ts';
import { nextTargets } from '../../../../docs/pages/sdlc-development/route-strip/path.ts';
import { stepsOfPart } from '../../../../docs/pages/sdlc-development/route-strip/steps.ts';
import {
  renderStrip,
  STEPS,
  STEPS_INTENT,
} from '../../../../docs/pages/sdlc-development/route-strip/strip.ts';
import { guideContent } from '../../../guides/guide-content.ts';
import {
  type GuideFooter,
  renderGuide,
} from '../../../guides/learner-guide/learner-guide-test-support.ts';
import { readPageSource } from '../../build/pages/page-parts.ts';
import {
  codeOf,
  COURSE_MAP_PAGES,
  pageOf,
  readCourseNames,
  renderCourseMap,
  renderRouteSteps,
  ROUTE_STEPS,
  spliceCourseMap,
} from '../course-map/course-map.ts';
import { assertMapSteps, execFileAsync, isRecord, root } from './course-names-contract-fixtures.ts';

const numbered = buildRoute(courseNames, {});
const intentNumbered = buildRoute(courseNames, {}, 'intent');
const labelOf = (id: string, short = true) =>
  routeLabel(
    (id.startsWith('i') ? intentNumbered : numbered).find((step) => step.id === id)!,
    short,
  );
const intentPrev: Record<string, string | null> = { i1: 'metarepo', i2: 'i1', i3: 'i2', i4: 'i3' };
const NUMBERLESS_PART_TITLES = new Set(['block-sdd', 'block-0']); // title cards without "Part N"

await test('video title generation keeps part numbers without totals and reproduces committed overlays', async (t) => {
  await mkdir(resolve(root, '.cache'), { recursive: true });
  const fixture = await mkdtemp(resolve(root, '.cache/course-names-'));
  t.after(() => rm(fixture, { recursive: true, force: true }));
  for (const block of (await readdir(resolve(root, 'video'))).filter(
    (name) => name.startsWith('block-') && name !== 'block-map',
  )) {
    await t.test(block, async () => {
      const film = `video/${block}/film`;
      const scenesRaw = await readFile(resolve(root, film, 'scenes.json'), 'utf8').catch(
        (): null => null,
      );
      if (!scenesRaw) return;
      const scenes: unknown = JSON.parse(scenesRaw);
      assert.ok(Array.isArray(scenes) && scenes.every(isRecord));
      const titles = scenes.filter((scene) => scene.kind === 'title');
      if (titles.length === 0) return;
      for (const file of [`${film}/scenes.json`, `${film}/tools/build-titles.ts`]) {
        await mkdir(dirname(resolve(fixture, file)), { recursive: true });
        await copyFile(resolve(root, file), resolve(fixture, file));
      }
      await execFileAsync(process.execPath, [resolve(fixture, film, 'tools/build-titles.ts')], {
        cwd: root,
      });
      const sceneFiles = (await readdir(resolve(fixture, film, 'compositions'))).filter((file) =>
        file.endsWith('.html'),
      );
      assert.equal(sceneFiles.length, titles.length, 'each part needs a title overlay');
      for (const scene of titles) {
        assert.ok(typeof scene.id === 'string' && typeof scene.step === 'number');
        const file = `compositions/scene-${scene.id}.html`;
        const html = await readFile(resolve(fixture, film, file), 'utf8');
        const text = [...html.matchAll(/text: ("(?:\\.|[^"\\])*")/gu)].map((match) => {
          const value: unknown = JSON.parse(match[1]!);
          assert.ok(typeof value === 'string');
          return value;
        });
        const numberless = NUMBERLESS_PART_TITLES.has(block);
        // Part number without a dangling separator; numberless films show the title only.
        if (!numberless) assert.equal(text[0], `Часть ${scene.step}`, `${block}/${scene.id}: part`);
        const title: unknown = scenes.find((item) => item.n === scene.of)?.title;
        assert.ok(typeof title === 'string');
        assert.ok(
          text
            .slice(numberless ? 0 : 1)
            .join(' ')
            .startsWith(title),
          `${block}/${scene.id}: preserve the part title`,
        );
        if (numberless) assert.ok(!text.some((l) => /^Часть\s/u.test(l)), `${block}/${scene.id}`);
        assert.doesNotMatch(html, / из [0-9]/u, `${block}/${scene.id}: no obsolete totals`);
        assert.equal(
          html,
          await readFile(resolve(root, film, file), 'utf8'),
          `${block}/${file}: regenerate committed compositions`,
        );
      }
    });
  }
});

await test('the list of steps of each page is generated from route and matches the page plates and links', async () => {
  const names = await readCourseNames(root);
  // The catalogs of the menu and of the route differ only in a no-break space of a stage name.
  const spaced = (text: string): string => text.replaceAll('\u00a0', ' ');
  assert.equal(
    spaced(await readFile(resolve(root, ROUTE_STEPS), 'utf8')),
    spaced(await renderRouteSteps(names, root)),
    'route-steps.json: run node scripts/site/navigation/course-map/course-map.ts --write',
  );
  for (const part of ['preparation', 'intent', 'analysis'] as const) {
    const page = await readPageSource(resolve(root, COURSE_MAP_PAGES[part].page));
    assert.equal(
      page,
      spliceCourseMap(page, renderCourseMap(names, part)),
      `${part}: run node scripts/site/navigation/course-map/course-map.ts --write`,
    );
    assertMapSteps(
      page,
      names,
      stepsOfPart(part).map(({ id }) => id),
    );
    assert.doesNotMatch(page, /data-film=/u, `${part}: the films stay in the lessons`);
  }
  assert.deepEqual(
    names.route.filter((entry) => entry.course !== 'intent').map((entry) => entry.code),
    ['П1', 'П2', 'П3', 'П4', 'С1', 'С2', 'С3', 'С4-команда', 'С5', 'А1', 'Д1', 'Т1', 'В1', 'Н1'],
  );
  assert.deepEqual(
    names.route.filter((entry) => entry.course === 'intent').map((entry) => entry.code),
    ['И1', 'И2', 'И3', 'И4'],
  );
  assert.deepEqual(
    names.branches.map((branch) => branch.code),
    ['С4а', 'С4б'],
  );
  const analysis = await readPageSource(resolve(root, COURSE_MAP_PAGES.analysis.page));
  assert.match(analysis, /course-map__no">6а<\/span>/u, 'branch badge belongs to step six');
});

await test('the page footer names the code of the next page like the one of the previous page', async () => {
  const names = await readCourseNames();
  for (const id of Object.keys(guideContent.stages)) {
    const footer: GuideFooter = { nextHref: '', nextText: '', extraLinks: [] };
    await renderGuide(id, undefined, footer);
    const [target] = nextTargets(id.startsWith('i') ? STEPS_INTENT : STEPS, id);
    if (target?.step && !target.label) {
      const targetId = target.step.id;
      assert.ok(
        codeOf(names, targetId),
        `${id}: next page ${targetId} has a code in course-names.json`,
      );
      if (!names.branches.some((branch) => branch.of === id)) {
        const following = targetId.startsWith('i') ? intentNumbered : numbered;
        assert.equal(
          footer.nextText,
          `${routeLabel({ ...following.find((step) => step.id === targetId)!, title: names.guides[targetId]!.title }, true)} →`,
          'next link: code · title',
        );
      }
    } else if (target?.label) {
      assert.equal(footer.nextText, `${target.label} →`);
    }
    const current = names.route.findIndex((entry) => entry.id === id);
    // Analysis starts after the last lesson of intent, not after the preparation.
    const previous =
      id === '1'
        ? 'i4'
        : (names.branches.find((entry) => entry.id === id)?.of ??
          (id in intentPrev ? intentPrev[id] : names.route[current - 1]?.id));
    if (previous) {
      const label = `← ${labelOf(previous)}`;
      assert.ok(
        footer.extraLinks.some((link) =>
          link.includes(`id="prev-stage" rel="prev" href="${pageOf(names, previous)}">${label}`),
        ),
        'previous link: code · title',
      );
    }
  }
});

await test('the stage with branches offers every branch forward, in the strip and in the footer', async () => {
  const names = await readCourseNames();
  const footer: GuideFooter = { nextHref: '', nextText: '', extraLinks: [] };
  await renderGuide('3-star', undefined, footer);
  const strip = renderStrip(STEPS, routeState(STEPS, '3-star', new Set()), '3-star');
  assert.deepEqual(
    names.branches.map((branch) => [branch.code, branch.label]),
    [
      ['С4а', 'новый продукт'],
      ['С4б', 'действующий продукт'],
    ],
  );
  for (const branch of names.branches) {
    const href = pageOf(names, branch.id);
    const label = `${labelOf(branch.id)} →`;
    assert.ok(
      strip.includes(`class="course-route__dot" href="${href}"`),
      'the strip links every branch',
    );
    assert.ok(
      (footer.nextHref === href && footer.nextText === label) ||
        footer.extraLinks.some((link) => link.includes(`<a href="${href}">${label}</a>`)),
      'the footer links every branch',
    );
  }
  assert.match(
    strip,
    /course-route__edge--next" href="s4a-new\.html"/u,
    'the forward arrow leads to the first branch of step 6',
  );
});
