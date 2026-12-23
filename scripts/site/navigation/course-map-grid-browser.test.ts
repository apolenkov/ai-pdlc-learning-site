import assert from 'node:assert/strict';
import test from 'node:test';

import type { Page } from 'puppeteer-core';

import { openBuiltSitePage } from '../pages/browser-test-support.ts';

type StepGeometry = Readonly<{
  stepWidth: number;
  bodyX: number;
  bodyY: number;
  bodyWidth: number;
  metaX: number;
  metaY: number;
  headingLeft: number;
  headingRight: number;
  headingBottom: number;
  listX: number;
  listY: number;
}>;

const readGeometry = (page: Page): Promise<StepGeometry> =>
  page.evaluate(() => {
    const step = document.querySelector<HTMLElement>('#course-map .course-map__step');
    const group = document.querySelector<HTMLElement>('#course-map .course-map__group');
    const heading = group?.querySelector<HTMLElement>('h3');
    const list = group?.querySelector<HTMLElement>('.course-map__list');
    const body = step?.querySelector<HTMLElement>('.course-map__body');
    const meta = step?.querySelector<HTMLElement>('.course-map__meta');
    if (!step || !group || !heading || !list || !body || !meta)
      throw new Error('The course map row is incomplete');
    const box = (element: HTMLElement) => element.getBoundingClientRect();
    const stepBox = box(step);
    const bodyBox = box(body);
    const metaBox = box(meta);
    const headingBox = box(heading);
    const listBox = box(list);
    return {
      stepWidth: stepBox.width,
      bodyX: bodyBox.x,
      bodyY: bodyBox.y,
      bodyWidth: bodyBox.width,
      metaX: metaBox.x,
      metaY: metaBox.y,
      headingLeft: headingBox.left,
      headingRight: headingBox.right,
      headingBottom: headingBox.bottom,
      listX: listBox.x,
      listY: listBox.y,
    };
  });

await test('course map rows keep their layout at 1440, 1024 and 390 px', async (t) => {
  const { origin, page } = await openBuiltSitePage(t, 'course-map-grid-');
  for (const width of [1440, 1024, 390]) {
    await page.setViewport({ width, height: 900 });
    await page.goto(`${origin}/en/guides/index.html`, { waitUntil: 'networkidle0' });
    const geometry = await readGeometry(page);
    const overflow = await page.evaluate(
      () => document.documentElement.scrollWidth - window.innerWidth,
    );
    assert.ok(overflow <= 1, `${width} px: horizontal overflow ${overflow} px`);
    assert.ok(geometry.stepWidth > 300, `${width} px: row has room for its text`);
    if (width >= 1024) {
      assert.ok(
        geometry.listX >= geometry.headingRight - 1,
        `${width} px: row starts beside the group heading`,
      );
      assert.ok(
        Math.abs(geometry.listY - geometry.headingBottom) < 40,
        `${width} px: row heading is on the same band`,
      );
    } else {
      assert.ok(
        Math.abs(geometry.listX - geometry.headingLeft) < 2 &&
          geometry.listY >= geometry.headingBottom - 1,
        `${width} px: row starts under the group heading`,
      );
    }
    if (width >= 1280) {
      assert.ok(geometry.metaX > geometry.bodyX + geometry.bodyWidth, 'meta sits right of body');
      const edges = await page.$$eval('#course-map .course-map__meta', (cells) =>
        cells.map((cell) => Math.round(cell.getBoundingClientRect().right)),
      );
      assert.equal(
        new Set(edges).size,
        1,
        `${width} px: branches end at the edge of the other rows`,
      );
    } else {
      assert.ok(
        Math.abs(geometry.metaX - geometry.bodyX) < 2 && geometry.metaY > geometry.bodyY,
        `${width} px: meta sits under the body`,
      );
    }
  }
});

type RowMarkState = Readonly<{
  marks: number;
  bodies: number;
  metaLines: number;
  passed: number;
  title: boolean;
  markHiddenFromReader: boolean;
  passedDisplay: string;
}>;

const readRowStates = (page: Page): Promise<readonly RowMarkState[]> =>
  page.evaluate(() =>
    [...document.querySelectorAll<HTMLElement>('#course-map [data-route-id]')].map((row) => {
      const sign = row.querySelector<HTMLElement>('.course-map__passed');
      return {
        marks: row.querySelectorAll('.course-map__mark').length,
        bodies: row.querySelectorAll('.course-map__body').length,
        metaLines: row.querySelectorAll('.course-map__meta').length,
        passed: row.querySelectorAll('.course-map__passed').length,
        title: row.querySelector('h4 a') !== null,
        markHiddenFromReader:
          row.querySelector('.course-map__mark')?.getAttribute('aria-hidden') === 'true',
        passedDisplay: sign ? getComputedStyle(sign).display : 'missing',
      };
    }),
  );

await test('every map row has a place for the passed mark and shows it only with data-passed', async (t) => {
  const { origin, page } = await openBuiltSitePage(t, 'course-map-marks-');
  await page.setViewport({ width: 1440, height: 900 });
  await page.goto(`${origin}/en/guides/index.html`, { waitUntil: 'networkidle0' });
  const before = await readRowStates(page);
  assert.ok(before.length >= 10, 'map rows were rendered');
  for (const row of before) {
    assert.equal(row.marks, 1);
    assert.equal(row.bodies, 1);
    assert.equal(row.metaLines, 1);
    assert.equal(row.passed, 1);
    assert.equal(row.title, true);
    assert.equal(row.markHiddenFromReader, true, 'the marker is decorative for a reader');
    assert.equal(row.passedDisplay, 'none', 'a passed sign is hidden before the mark');
  }
  const marked = await page.evaluate(() => {
    const row = document.querySelector<HTMLElement>('#course-map [data-route-id]');
    if (!row) throw new Error('No map row');
    const sign = row.querySelector<HTMLElement>('.course-map__passed');
    const mark = row.querySelector<HTMLElement>('.course-map__mark');
    if (!sign || !mark) throw new Error('No passed sign');
    const shown = () => getComputedStyle(sign).display !== 'none';
    row.setAttribute('data-passed', 'false');
    const falseShown = shown();
    row.setAttribute('data-passed', '');
    const markBox = mark.getBoundingClientRect();
    const signBox = sign.getBoundingClientRect();
    const result = {
      falseShown,
      visible: shown(),
      check: sign.querySelector('svg')?.checkVisibility() ?? false,
      text: sign.querySelector('.course-map__sr')?.textContent?.trim() ?? '',
      markVisibility: getComputedStyle(mark).visibility,
      sameCell: Math.abs(markBox.x - signBox.x) < 1 && Math.abs(markBox.y - signBox.y) < 1,
    };
    row.removeAttribute('data-passed');
    return {
      ...result,
      hiddenAgain: shown(),
      markRestored: getComputedStyle(mark).visibility,
    };
  });
  assert.equal(marked.falseShown, false, 'data-passed=false keeps the sign hidden');
  assert.equal(marked.visible, true, 'data-passed reveals the sign');
  assert.equal(marked.check, true, 'the sign has a visible check mark');
  assert.equal(marked.text, 'Passed', 'the sign carries screen-reader text');
  assert.equal(marked.markVisibility, 'hidden', 'the passed sign replaces the step marker');
  assert.equal(marked.sameCell, true, 'the passed sign takes the marker cell');
  assert.equal(marked.hiddenAgain, false, 'removing the attribute hides the sign again');
  assert.equal(marked.markRestored, 'visible', 'removing the attribute restores the marker');
});
