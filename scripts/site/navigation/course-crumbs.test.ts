import '../../i18n/edition/russian.ts';

import assert from 'node:assert/strict';
import { test } from 'node:test';

import { mountCrumbs } from '../../../docs/pages/sdlc-development/route-strip/crumbs.ts';
import { planLearningSite } from '../build/build-learning-pages.ts';

const site = new Map(
  (await planLearningSite()).flatMap((entry): [string, string][] =>
    'content' in entry ? [[entry.path, entry.content]] : [],
  ),
);

const captured = (text: string, pattern: RegExp): string => {
  const value = pattern.exec(text)?.[1];
  assert.ok(value !== undefined, String(pattern));
  return value;
};

await test('published course maps show the path from the PDLC landing to the current course', () => {
  for (const [page, expected] of [
    ['intent', 'Намерение и план'],
    ['index', 'Анализ требований'],
  ] as const) {
    const html = site.get(`ru/guides/${page}.html`);
    assert.ok(html, page);
    const body = captured(html, /(<body\b[^>]*>)/u);
    const title = captured(html, /<title>([^<]+)<\/title>/u);
    const href = captured(html, /<a [^>]*data-global-home[^>]*href="([^"]*)"/u);
    const label = captured(html, /<a [^>]*data-global-home[^>]*>([^<]*)<\/a>/u);
    assert.doesNotMatch(html, /data-catalog-return|site-catalog-return/u);
    assert.equal((html.match(/data-nav-item="map"[^>]*href="\.\.\/#sdlc"/gu) ?? []).length, 1);
    let rendered = '';
    const place = captured(html, /<nav\b[^>]*data-global-nav[^>]*data-place="([^"]+)"/u);
    const stage = `menu-stage-${place.slice(0, 1)}`;
    const course = captured(html, new RegExp(`id="${stage}-learning" href="([^"]*)"`, 'u'));
    const elements = new Map<string, unknown>([
      ['[data-global-home]', { textContent: label, getAttribute: () => href }],
      [`#${stage}-learning`, { getAttribute: () => course }],
      [
        `#${stage}`,
        { textContent: captured(html, new RegExp(`<b id="${stage}">([^<]*)</b>`, 'u')) },
      ],
    ]);
    const nav = {
      classList: { contains: () => false },
      dataset: { place },
      querySelector: (selector: string) => elements.get(selector) ?? null,
      insertAdjacentHTML: (_position: string, markup: string) => {
        rendered = markup;
      },
    };
    const host = { contains: (node: unknown) => node === nav };
    const doc = {
      title,
      body: {
        dataset: {
          course: /data-course="([^"]+)"/u.exec(body)?.[1],
          stage: /data-stage="([^"]+)"/u.exec(body)?.[1],
        },
      },
      documentElement: { dataset: {} },
      getElementById: (id: string) => (html.includes(`id="${id}"`) ? {} : null),
      querySelector: (selector: string) => (selector === '[data-global-nav]' ? nav : host),
    };
    Reflect.apply(mountCrumbs, undefined, [doc]);
    assert.equal(
      /<li aria-current="page">([^<]*)<\/li>/u.exec(rendered)?.[1]?.replaceAll('\u00a0', ' '),
      expected,
      page,
    );
    assert.match(rendered, /<li>Карта<\/li>/u);
    assert.doesNotMatch(rendered, /<a\b[^>]*href="\.\.\/#sdlc"/u);
    // The stage names the page in the path, not the title of the page.
    doc.title = 'Проверка названия · AI PDLC Learning';
    Reflect.apply(mountCrumbs, undefined, [doc]);
    assert.doesNotMatch(rendered, /Проверка названия/u, page);
  }
});
