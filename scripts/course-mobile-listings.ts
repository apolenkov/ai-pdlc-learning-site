import assert from 'node:assert/strict';
import type { Page } from 'puppeteer-core';

// Named steps keep the check from passing when either kind of listing disappears.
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
    for (const box of [...bounds.commands, ...bounds.examples]) {
      assert.ok(
        box.right > box.left &&
          Math.abs(box.left - first.left) < 1 &&
          Math.abs(box.right - first.right) < 1,
        `${label}: ${JSON.stringify(bounds)}`,
      );
    }
  }
  if (route === 'guides/i4-accept.html') await assertBranchCommands(page, file, width);
  if (route === 'guides/p2-git.html') {
    // Step 1 has the stable standalone intent.md example in both locales; its title is translated.
    const solo = await page.$eval('#step-01 .step-instructions', (instructions) => {
      const list = instructions.querySelector('.step-actions')!.getBoundingClientRect();
      const example = instructions.querySelector(':scope > .step-example')!;
      const { left, right } = example.getBoundingClientRect();
      const style = getComputedStyle(example);
      const span = Math.min(list.width, parseFloat(style.maxInlineSize));
      const start =
        getComputedStyle(instructions).direction === 'rtl' ? list.right - span : list.left;
      return {
        commands: instructions.querySelectorAll('.terminal-copy').length,
        framed: parseFloat(style.borderInlineStartWidth) > 0,
        locale: document.documentElement.lang,
        direction: getComputedStyle(instructions).direction,
        left,
        right,
        expectedLeft: start,
        expectedRight: start + span,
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
      solo.framed &&
        Math.abs(solo.left - solo.expectedLeft) < 1 &&
        Math.abs(solo.right - solo.expectedRight) < 1,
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
      width: svg.getBoundingClientRect().width,
      viewport: svg.parentElement!.clientWidth,
      scroll: svg.parentElement!.scrollWidth,
    }));
    if (width === 1440) {
      assert.ok(diagram.scroll <= diagram.viewport + 1, 'A6: the whole route fits at 1440 px');
    } else {
      assert.equal(diagram.width, 1040, 'A6: the route keeps its readable width on a phone');
      assert.ok(
        diagram.scroll > diagram.viewport,
        'A6: the narrow viewport scrolls inside the figure',
      );
    }
  }
  if (width === 1440) {
    await page.setViewport({ width, height: 900 });
    if (expectsFilm) await page.waitForSelector('.lesson-goal > #lesson-video:not([hidden])');
    if (await page.$('body[data-stage] main.grid#guide-content')) {
      const top = await page.$eval(
        '#work-steps .step-list > li:first-child',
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
        display: getComputedStyle(cell).display,
        label: getComputedStyle(cell, '::before').content,
      })),
    );
    assert.ok(cells.length > 0, 'p4 contains its labelled table');
    for (const cell of cells) {
      assert.ok(
        cell.overflow <= 1 && cell.width > 180,
        `p4: clipped or narrow cell at ${tableWidth}px`,
      );
      assert.equal(cell.display, tableWidth === 390 ? 'block' : 'table-cell');
      if (tableWidth === 390) assert.ok(!['none', 'normal', '""'].includes(cell.label));
    }
    await page.setViewport({ width, height: 1000 });
  }
  if ([390, 1024, 1440].includes(width)) await assertListingEdges(page, file, route, width);
};
