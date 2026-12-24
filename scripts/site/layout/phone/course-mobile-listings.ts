import assert from 'node:assert/strict';

import type { Page } from 'puppeteer-core';

// Named steps keep the check from passing when either kind of listing disappears.
/** A listing may hug its text, but not shrink to a sliver of the column. */
const MIN_EXAMPLE_SHARE = 0.5;

const pairedSteps: Record<string, number[]> = {
  'guides/s1-git.html': [5],
  'guides/s2-review.html': [2, 7],
  'guides/s3-openspec.html': [6, 7, 8, 9],
  'guides/d1-delivery.html': [2],
  'guides/s4-product.html': [10],
  'guides/s4-team.html': [4],
  'guides/s4a-new.html': [5],
  'guides/s4b-legacy.html': [6],
};

// The branch commands live in the collapsed extras; the visible step keeps the merge request action.
const assertBranchCommands = async (page: Page, file: string, width: number): Promise<void> => {
  const label = `B12: ${file} #step-03 at ${width}px`;
  const result = await page.$eval('#step-03', (step) => {
    const extras = step.querySelector<HTMLDetailsElement>('details.step-additional')!;
    const wasOpen = extras.open;
    extras.open = true;
    const edges = (el: Element) => {
      const { left, right } = el.getBoundingClientRect();
      return { left, right };
    };
    const items = [...extras.querySelectorAll('ol > li')];
    const request = step.querySelector('.step-actions > li:last-child')!;
    const found = {
      extras: edges(extras),
      listings: items.map((item) => [...item.querySelectorAll('pre')].map(edges)),
      request: request.textContent,
      requestHasListing: Boolean(request.querySelector('.terminal-copy, pre')),
    };
    extras.open = wasOpen;
    return found;
  });
  assert.match(result.request, /GitLab.*?New\s+merge\s+request/isu, `${label}, merge request`);
  assert.equal(result.requestHasListing, false, `${label}, merge request has no command`);
  const boxes = result.listings.flat();
  const first = boxes[0];
  assert.ok(first && boxes.length >= 10, `${label}: branch commands must exist`);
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

const assertListingEdges = async (
  page: Page,
  file: string,
  route: string,
  width: number,
): Promise<void> => {
  for (const number of pairedSteps[route] ?? []) {
    const step = `#step-${String(number).padStart(2, '0')} .step-instructions`;
    const bounds = await page.$eval(step, (instructions) => {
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
    const first = bounds.commands[0];
    const example = bounds.examples[0];
    const label = `B12: ${file} ${step} at ${width}px`;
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
  }
  if (route === 'guides/i4-accept.html') await assertBranchCommands(page, file, width);
  if (route === 'guides/p2-git.html') {
    // Step 1 has the stable standalone intent.md example in both locales; its title is translated.
    const solo = await page.$eval('#step-01 .step-instructions', (instructions) => {
      const list = instructions.querySelector('.step-actions')!.getBoundingClientRect();
      const example = instructions.querySelector(':scope > .step-example')!;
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
    const expectedLocale = file.startsWith('he/') ? 'he' : file.startsWith('en/') ? 'en' : 'ru';
    assert.equal(solo.locale, expectedLocale, `B12: ${file} uses its own locale`);
    assert.equal(
      solo.direction,
      expectedLocale === 'he' ? 'rtl' : 'ltr',
      `B12: ${file} sets the direction used to align the standalone intent example`,
    );
    assert.equal(solo.commands, 0);
    assert.ok(
      Math.abs(solo.startOffset) < 1 && solo.endOffset > -1 && solo.share > MIN_EXAMPLE_SHARE,
      `B12: ${file} standalone intent.md example at ${width}px: ${JSON.stringify(solo)}`,
    );
  }
};

const assertChangePlanTable = async (page: Page): Promise<void> => {
  const bounds = await page.$eval(
    '.intent-plan-table-scroll[role="region"][aria-label]',
    (wrapper) => {
      const id = wrapper.querySelector('table tbody tr:first-child td:first-child')!;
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
  const expectedLabel =
    bounds.locale === 'en'
      ? /^Change Plan:/u
      : bounds.locale === 'ru'
        ? /^План изменений:/u
        : /\S/u;
  assert.match(
    bounds.label ?? '',
    expectedLabel,
    `B22: the table region label matches ${bounds.locale}`,
  );
  assert.equal(bounds.overflow, 'auto');
  assert.equal(bounds.tabIndex, '0');
  assert.ok(bounds.scroll > bounds.viewport, 'B22: the change plan scrolls inside its region');
  assert.equal(bounds.document, 390);
  assert.equal(bounds.id, 'change-1');
  assert.equal(bounds.fragments, 1, 'B22: the identifier stays on one line');
  assert.ok(bounds.textWidth > 0 && bounds.cellWidth + 0.5 >= bounds.textWidth);
};

export const assertLessonLayout = async (
  page: Page,
  file: string,
  route: string,
  width: number,
  expectsFilm: boolean,
): Promise<void> => {
  if (route === 'guides/examples/intent-plan/strong-intent.html' && width === 390)
    await assertChangePlanTable(page);
  if (route === 'guides/p1-zachem.html' && [390, 1440].includes(width)) {
    const diagram = await page.$eval('svg[aria-labelledby~="intro-9-title"]', (svg) => ({
      drawn: svg.checkVisibility(),
      listed: svg.ownerDocument.querySelector('#intro-9-title-flow')?.checkVisibility() ?? false,
      viewport: svg.parentElement!.clientWidth,
      scroll: svg.parentElement!.scrollWidth,
    }));
    if (width === 1440) {
      assert.ok(diagram.drawn && !diagram.listed, 'A6: a wide screen shows the drawing');
      assert.ok(diagram.scroll <= diagram.viewport + 1, 'A6: the whole route fits at 1440 px');
    } else {
      assert.ok(!diagram.drawn && diagram.listed, 'A6: a phone shows the route as a list');
    }
  }
  if (width === 1440) {
    await page.setViewport({ width, height: 900 });
    if (expectsFilm) await page.waitForSelector('.lesson-goal > #lesson-video:not([hidden])');
    if (await page.$('body[data-stage] main.grid#guide-content')) {
      const top = await page.$eval(
        // The metarepository lesson has no numbered steps: it starts with its first section.
        '#work-steps .step-list > li:first-child, body[data-stage="metarepo"] #purpose',
        (step) => step.getBoundingClientRect().top + scrollY,
      );
      assert.ok(
        top < 1800,
        `${file}: first step starts at ${top}px, below the second 900px screen`,
      );
    }
    await page.setViewport({ width, height: 1000 });
  }
  if (route === 'guides/p4-metarepository.html' && [390, 1440].includes(width)) {
    const tableWidth = width === 1440 ? 1280 : 390;
    await page.setViewport({ width: tableWidth, height: 900 });
    const cells = await page.$$eval('.meta-table tbody td', (nodes) =>
      nodes.map((cell) => ({
        width: cell.clientWidth,
        overflow: cell.scrollWidth - cell.clientWidth,
      })),
    );
    assert.ok(cells.length > 0, 'p4 contains its table');
    for (const cell of cells)
      assert.ok(
        cell.overflow <= 1 && cell.width >= 150,
        `p4: clipped or narrow cell at ${tableWidth}px`,
      );
    const hasHint = await page.$eval('.meta-table-hint', (hint) => hint.checkVisibility());
    assert.equal(hasHint, tableWidth === 390, 'only a scrolling table says that it scrolls');
    await page.setViewport({ width, height: 1000 });
  }
  if ([390, 1024, 1440].includes(width)) await assertListingEdges(page, file, route, width);
};
