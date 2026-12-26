import assert from 'node:assert/strict';

import type { Page } from 'puppeteer-core';

// A listing may hug its text, but not shrink to a sliver of the column.
const MIN_EXAMPLE_SHARE = 0.5;
const CELL_TOLERANCE = 0.5;
const MIN_CELL_WIDTH = 150;
const FIRST_STEP_TOP = 1800;
const MIN_BRANCH_COMMANDS = 10;
const PHONE_WIDTH = 390;
const TABLET_WIDTH = 1024;
const DESKTOP_WIDTH = 1440;
const META_DESKTOP_WIDTH = 1280;
const VIEWPORT_HEIGHT = 900;
const DESKTOP_HEIGHT = 1000;

// Named steps keep the check from passing when either kind of listing disappears.
/** Route and its step numbers where commands and examples come in pairs, numbered as on the page. */
const PAIRED_STEPS: readonly (readonly [route: string, steps: string])[] = [
  ['guides/s1-git.html', '5'],
  ['guides/s2-review.html', '2, 7'],
  ['guides/s3-openspec.html', '6, 7, 8, 9'],
  ['guides/d1-delivery.html', '2'],
  ['guides/s4-product.html', '10'],
  ['guides/s4-team.html', '4'],
  ['guides/s4a-new.html', '5'],
  ['guides/s4b-legacy.html', '6'],
];
const toSteps = (list: string): number[] => list.split(', ').map(Number);
const pairedSteps: Record<string, number[]> = Object.fromEntries(
  PAIRED_STEPS.map(([route, steps]) => [route, toSteps(steps)]),
);

interface Edges {
  left: number;
  right: number;
}

interface BranchCommandsResult {
  extras: Edges;
  listings: Edges[][];
  request: string | null;
  requestHasListing: boolean;
}

const assertBranchCommandResult = (result: BranchCommandsResult, label: string): void => {
  assert.match(
    result.request ?? '',
    /GitLab.*?New\s+merge\s+request/isu,
    `${label}, merge request`,
  );
  assert.equal(result.requestHasListing, false, `${label}, merge request has no command`);
  const boxes = result.listings.flat();
  const first = boxes[0];
  assert.ok(first && boxes.length >= MIN_BRANCH_COMMANDS, `${label}: branch commands must exist`);
  assert.equal(result.listings.at(-1)?.length, 0, `${label}: the last item has no command`);
  for (const box of boxes) {
    assert.ok(
      box.right > box.left &&
        box.left >= result.extras.left &&
        box.right <= result.extras.right &&
        Math.abs(box.left - first.left) < 1 &&
        Math.abs(box.right - first.right) < 1,
      `${label}: ${JSON.stringify(result)}`,
    );
  }
};

// The branch commands live in the collapsed extras; the visible step keeps the merge request action.
const assertBranchCommands = async (page: Page, file: string, width: number): Promise<void> => {
  const label = `B12: ${file} #step-03 at ${width}px`;
  const result = await page.$eval('#step-03', (step) => {
    const extras = step.querySelector<HTMLDetailsElement>('details.step-additional');
    if (!extras) throw new Error('step 3 has no collapsed extras');
    const wasOpen = extras.open;
    extras.open = true;
    const edges = (el: Element) => {
      const { left, right } = el.getBoundingClientRect();
      return { left, right };
    };
    const items = [...extras.querySelectorAll('ol > li')];
    const request = step.querySelector('.step-actions > li:last-child');
    if (!request) throw new Error('step 3 has no action item');
    const found = {
      extras: edges(extras),
      listings: items.map((item) => [...item.querySelectorAll('pre')].map(edges)),
      request: request.textContent,
      requestHasListing: Boolean(request.querySelector('.terminal-copy, pre')),
    };
    extras.open = wasOpen;
    return found;
  });
  assertBranchCommandResult(result, label);
};

interface StepBounds {
  commands: Edges[];
  examples: Edges[];
}

const assertPairedStepBounds = (bounds: StepBounds, label: string): void => {
  const first = bounds.commands[0];
  const example = bounds.examples[0];
  assert.ok(first && example, `${label}: commands and example must exist`);
  // Commands stand under the text of their list item, examples under the text of the step.
  for (const [boxes, edge] of [
    [bounds.commands, first],
    [bounds.examples, example],
  ] as const)
    for (const box of boxes)
      assert.ok(
        box.right > box.left &&
          Math.abs(box.left - edge.left) < 1 &&
          Math.abs(box.right - edge.right) < 1,
        `${label}: ${JSON.stringify(bounds)}`,
      );
};

interface ListingContext {
  readonly page: Page;
  readonly file: string;
  readonly route: string;
  readonly width: number;
}

const assertPairedSteps = async (context: ListingContext): Promise<void> => {
  for (const number of pairedSteps[context.route] ?? []) {
    const step = `#step-${String(number).padStart(2, '0')} .step-instructions`;
    const bounds = await context.page.$eval(step, (instructions) => {
      const edges = (el: Element) => {
        const { left, right } = el.getBoundingClientRect();
        return { left, right };
      };
      return {
        commands: [...instructions.querySelectorAll('.terminal-copy > pre')].map(edges),
        examples: [
          ...instructions.querySelectorAll(':scope > .step-example:not(.terminal-copy) > pre'),
        ].map(edges),
      };
    });
    assertPairedStepBounds(bounds, `B12: ${context.file} ${step} at ${context.width}px`);
  }
};

interface SoloExample {
  commands: number;
  locale: string;
  direction: string;
  startOffset: number;
  endOffset: number;
  share: number;
}

const expectedLocaleOf = (file: string): string => {
  if (file.startsWith('he/')) return 'he';
  if (file.startsWith('en/')) return 'en';
  return 'ru';
};

const assertSoloExampleValues = (solo: SoloExample, context: ListingContext): void => {
  const expectedLocale = expectedLocaleOf(context.file);
  assert.equal(solo.locale, expectedLocale, `B12: ${context.file} uses its own locale`);
  assert.equal(
    solo.direction,
    expectedLocale === 'he' ? 'rtl' : 'ltr',
    `B12: ${context.file} sets the direction used to align the standalone intent example`,
  );
  assert.equal(solo.commands, 0);
  assert.ok(
    Math.abs(solo.startOffset) < 1 && solo.endOffset > -1 && solo.share > MIN_EXAMPLE_SHARE,
    `B12: ${context.file} standalone intent.md example at ${context.width}px: ${JSON.stringify(solo)}`,
  );
};

const assertSoloExample = async (context: ListingContext): Promise<void> => {
  const solo = await context.page.$eval('#step-01 .step-instructions', (instructions) => {
    const actions = instructions.querySelector('.step-actions');
    if (!actions) throw new Error('step 1 has no action list');
    const list = actions.getBoundingClientRect();
    const example = instructions.querySelector(':scope > .step-example');
    if (!example) throw new Error('step 1 has no standalone example');
    const { left, right } = example.getBoundingClientRect();
    const { direction } = getComputedStyle(instructions);
    const isRightToLeft = direction === 'rtl';
    return {
      commands: instructions.querySelectorAll('.terminal-copy').length,
      locale: document.documentElement.lang,
      direction,
      startOffset: isRightToLeft ? list.right - right : left - list.left,
      endOffset: isRightToLeft ? left - list.left : list.right - right,
      share: (right - left) / list.width,
    };
  });
  assertSoloExampleValues(solo, context);
};

const assertListingEdges = async (context: ListingContext): Promise<void> => {
  await assertPairedSteps(context);
  if (context.route === 'guides/i4-accept.html')
    await assertBranchCommands(context.page, context.file, context.width);
  if (context.route === 'guides/p2-git.html') await assertSoloExample(context);
};

interface ChangePlanBounds {
  overflow: string;
  tabIndex: string | null;
  scroll: number;
  viewport: number;
  document: number;
  id: string;
  fragments: number;
  textWidth: number;
  cellWidth: number;
  locale: string;
  label: string | null;
}

const expectedChangePlanLabel = (locale: string): RegExp => {
  if (locale === 'en') return /^Change Plan:/u;
  if (locale === 'ru') return /^План изменений:/u;
  return /\S/u;
};

const assertChangePlanBounds = (bounds: ChangePlanBounds): void => {
  assert.match(
    bounds.label ?? '',
    expectedChangePlanLabel(bounds.locale),
    `B22: the table region label matches ${bounds.locale}`,
  );
  assert.equal(bounds.overflow, 'auto');
  assert.equal(bounds.tabIndex, '0');
  assert.ok(bounds.scroll <= bounds.viewport + 1, 'B22: a row of the change plan is a card');
  assert.equal(bounds.document, PHONE_WIDTH);
  assert.equal(bounds.id, 'change-1');
  assert.equal(bounds.fragments, 1, 'B22: the identifier stays on one line');
  assert.ok(bounds.textWidth > 0 && bounds.cellWidth + CELL_TOLERANCE >= bounds.textWidth);
};

const assertChangePlanTable = async (page: Page): Promise<void> => {
  const bounds = await page.$eval(
    '.intent-plan-table-scroll[role="region"][aria-label]',
    (wrapper) => {
      const id = wrapper.querySelector('table tbody tr:first-child td:first-child');
      if (!id) throw new Error('the change plan table has no first cell');
      const range = document.createRange();
      range.selectNodeContents(id);
      const style = getComputedStyle(id);
      return {
        overflow: getComputedStyle(wrapper).overflowX,
        tabIndex: wrapper.getAttribute('tabindex'),
        scroll: wrapper.scrollWidth,
        viewport: wrapper.clientWidth,
        document: document.documentElement.scrollWidth,
        id: id.textContent.trim(),
        fragments: range.getClientRects().length,
        textWidth: range.getBoundingClientRect().width,
        cellWidth: id.clientWidth - parseFloat(style.paddingLeft) - parseFloat(style.paddingRight),
        locale: wrapper.ownerDocument.documentElement.lang,
        label: wrapper.getAttribute('aria-label'),
      };
    },
  );
  assertChangePlanBounds(bounds);
};

const isChangePlanTarget = (route: string, width: number): boolean =>
  route === 'guides/examples/intent-plan/strong-intent.html' && width === PHONE_WIDTH;

const isZachemTarget = (route: string, width: number): boolean =>
  route === 'guides/p1-zachem.html' && [PHONE_WIDTH, DESKTOP_WIDTH].includes(width);

const isMetaTableTarget = (route: string, width: number): boolean =>
  route === 'guides/p4-metarepository.html' && [PHONE_WIDTH, DESKTOP_WIDTH].includes(width);

const isListingWidth = (width: number): boolean =>
  [PHONE_WIDTH, TABLET_WIDTH, DESKTOP_WIDTH].includes(width);

const assertZachemDiagram = async (page: Page, width: number): Promise<void> => {
  const diagram = await page.$eval('svg[aria-labelledby~="intro-9-title"]', (svg) => {
    const frame = svg.parentElement;
    if (!frame) throw new Error('the intro diagram has no frame');
    return {
      drawn: svg.checkVisibility(),
      listed: svg.ownerDocument.querySelector('#intro-9-title-flow')?.checkVisibility() ?? false,
      viewport: frame.clientWidth,
      scroll: frame.scrollWidth,
    };
  });
  if (width === DESKTOP_WIDTH) {
    assert.ok(diagram.drawn && !diagram.listed, 'A6: a wide screen shows the drawing');
    assert.ok(diagram.scroll <= diagram.viewport + 1, 'A6: the whole route fits at 1440 px');
  } else {
    assert.ok(!diagram.drawn && diagram.listed, 'A6: a phone shows the route as a list');
  }
};

const assertDesktopLayout = async (
  page: Page,
  file: string,
  expectsFilm: boolean,
): Promise<void> => {
  await page.setViewport({ width: DESKTOP_WIDTH, height: VIEWPORT_HEIGHT });
  if (expectsFilm) await page.waitForSelector('.lesson-goal > #lesson-video:not([hidden])');
  if (await page.$('body[data-stage] main.grid#guide-content')) {
    const top = await page.$eval(
      // The metarepository lesson has no numbered steps: it starts with its first section.
      '#work-steps .step-list > li:first-child, body[data-stage="metarepo"] #purpose',
      (step) => step.getBoundingClientRect().top + scrollY,
    );
    assert.ok(
      top < FIRST_STEP_TOP,
      `${file}: first step starts at ${top}px, below the second 900px screen`,
    );
  }
  await page.setViewport({ width: DESKTOP_WIDTH, height: DESKTOP_HEIGHT });
};

const assertMetaTable = async (page: Page, width: number): Promise<void> => {
  const tableWidth = width === DESKTOP_WIDTH ? META_DESKTOP_WIDTH : PHONE_WIDTH;
  await page.setViewport({ width: tableWidth, height: VIEWPORT_HEIGHT });
  const cells = await page.$$eval('.meta-table tbody td', (nodes) =>
    nodes.map((cell) => ({
      width: cell.clientWidth,
      overflow: cell.scrollWidth - cell.clientWidth,
    })),
  );
  assert.ok(cells.length > 0, 'p4 contains its table');
  for (const cell of cells)
    assert.ok(
      cell.overflow <= 1 && cell.width >= MIN_CELL_WIDTH,
      `p4: clipped or narrow cell at ${tableWidth}px`,
    );
  const hasHint = await page.$eval('.meta-table-hint', (hint) => hint.checkVisibility());
  assert.equal(hasHint, false, 'a table of cards does not scroll and does not say so');
  await page.setViewport({ width, height: DESKTOP_HEIGHT });
};

export const assertLessonLayout = async (
  ...args: readonly [page: Page, file: string, route: string, width: number, expectsFilm: boolean]
): Promise<void> => {
  const [page, file, route, width, expectsFilm] = args;
  if (isChangePlanTarget(route, width)) await assertChangePlanTable(page);
  if (isZachemTarget(route, width)) await assertZachemDiagram(page, width);
  if (width === DESKTOP_WIDTH) await assertDesktopLayout(page, file, expectsFilm);
  if (isMetaTableTarget(route, width)) await assertMetaTable(page, width);
  if (isListingWidth(width)) await assertListingEdges({ page, file, route, width });
};
