import '../../i18n/edition/russian.ts';

import assert from 'node:assert/strict';
import { cp, mkdir, readFile, rm, stat, writeFile } from 'node:fs/promises';
import { dirname, join } from 'node:path';
import { test } from 'node:test';
import { runInNewContext } from 'node:vm';

import { routeLabel } from '../../../docs/pages/sdlc-development/guides/renderer/common.ts';
import route from '../../../docs/pages/sdlc-development/guides/route-steps.json' with { type: 'json' };
import { buildLearningSite } from '../../site/build/build-learning-pages.ts';
import { escapeHtml } from '../../site/navigation/site-navigation-contract.ts';
import { bundleTestScript } from '../../site/pages/browser-test-support.ts';
import { addGuideVideo, ALL_GUIDE_VIDEOS, GUIDE_VIDEO_DIR, sha256 } from './guide-video.ts';
import type { VideoSpec } from './guide-video-spec.ts';
import { fixture, mp4 } from './guide-video-test-support.ts';

const nextPages: Record<string, string[]> = {
  'p1-zachem.html': ['p2-git.html'],
  'p2-git.html': ['p3-sdd.html'],
  'p3-sdd.html': ['p4-metarepository.html'],
  'p4-metarepository.html': ['s1-git.html'],
  's1-git.html': ['s2-review.html'],
  's2-review.html': ['s3-openspec.html'],
  's3-openspec.html': ['s4-team.html'],
  's4-team.html': ['s4-product.html'],
  's4-product.html': ['a1-architecture.html', 's4a-new.html', 's4b-legacy.html'],
  's4a-new.html': ['a1-architecture.html'],
  's4b-legacy.html': ['a1-architecture.html'],
  'd1-delivery.html': ['t1-testing.html'],
  't1-testing.html': ['r1-release.html'],
  'r1-release.html': ['o1-observation.html'],
  'o1-observation.html': ['index.html#course-map'],
  'index.html': ['p1-zachem.html'],
  'i1-effect.html': ['i2-bounds.html'],
  'i2-bounds.html': ['i3-plan.html'],
  'i3-plan.html': ['i4-accept.html'],
  'i4-accept.html': ['p1-zachem.html', 's1-git.html'],
  'intent.html': ['i1-effect.html'],
};

const pageName = (spec: VideoSpec): string => spec.page.split('/').at(-1) ?? spec.page;

const prepareVideo = async (spec: VideoSpec, root: string): Promise<void> => {
  const file = `${spec.extra?.id ?? pageName(spec)}.mp4`;
  await mkdir(dirname(join(root, spec.manifest)), { recursive: true });
  for (const path of [spec.vtt, spec.chapters]) await cp(path, join(root, path));
  await writeFile(join(root, GUIDE_VIDEO_DIR, file), mp4);
  await writeFile(
    join(root, spec.manifest),
    JSON.stringify({ file, sha256: sha256(mp4), size: mp4.length, url: 'https://example.test' }),
  );
};

const overlayLabelOf = (spec: VideoSpec): string => {
  if (spec.extra?.id === 'dark')
    return 'Дополнение к подготовке · SDD и OpenSpec · Перспектива: фабрика';
  const step = route.find((entry) => spec.page === `guides/${entry.href}`);
  return step ? routeLabel(step) : 'Видео: карта курса';
};

const customLinkLabel = (spec: VideoSpec, href: string): string | undefined => {
  if (spec.page === 'guides/i4-accept.html') {
    const labels: Readonly<Record<string, string>> = {
      'p1-zachem.html': 'Подготовка к анализу',
      's1-git.html': 'У меня есть замысел 1 — перейти к шагу 1',
    };
    return labels[href];
  }
  return href === 'index.html#course-map' ? 'Карта курса' : undefined;
};

const optionalLink = (spec: VideoSpec, href: string): boolean =>
  spec.page === 'guides/s4-product.html' && (href === 's4a-new.html' || href === 's4b-legacy.html');

const expectedLinkLabel = (spec: VideoSpec, href: string): string => {
  const custom = customLinkLabel(spec, href);
  if (custom !== undefined) return custom;
  const next = route.find((entry) => entry.href === href);
  const label = next ? escapeHtml(routeLabel(next).replace(/^Шаг/u, 'шаг')) : 'К карте курса';
  return optionalLink(spec, href) ? `${label} (по желанию)` : label;
};

const innerText = (html: string): string => html.replace(/<[^>]+>/gu, '');

const assertOverlayLinks = async (spec: VideoSpec, out: string, overlay: string): Promise<void> => {
  const links = [...overlay.matchAll(/<a href="([^"]+)">([\s\S]*?)<\/a>/gu)];
  assert.deepEqual(
    links.map((link) => link[1]),
    nextPages[spec.page.slice('guides/'.length)],
  );
  if (spec.page === 'guides/s4-product.html')
    assert.equal(overlay.match(/\(по желанию\)/gu)?.length, 2);
  for (const [, href = '', inner = ''] of links) {
    const path = href.split('#')[0] ?? '';
    assert.ok((await stat(join(out, 'guides', path))).isFile(), `${href} exists`);
    assert.equal(innerText(inner), expectedLinkLabel(spec, href), `${spec.page}: ${href}`);
  }
  const courseEnd = spec.page === 'guides/o1-observation.html';
  assert.ok(overlay.includes(courseEnd ? 'Конец курса' : 'Дальше — '), spec.page);
  if (links.length >= 2) assert.ok(overlay.includes(' или '), spec.page);
};

const assertOverlayShape = (spec: VideoSpec, html: string, overlay: string): void => {
  if (spec.playerTitle)
    assert.ok(
      html.includes(`data-player-title="${spec.playerTitle}"`),
      `${spec.manifest}: the slot player carries its own heading`,
    );
  const label = escapeHtml(overlayLabelOf(spec));
  const found = /class="lesson-video__corner"[^>]*>([^<]*)<\/div>/u.exec(overlay)?.[1];
  assert.equal(found, label, `${spec.manifest}: corner must match the menu`);
  assert.doesNotMatch(overlay, /lesson-video__intro/u);
  assert.match(overlay, /class="lesson-video__corner" aria-hidden="true" hidden/u);
  assert.match(overlay, /class="lesson-video__ending" hidden>/u);
};

const assertBuiltOverlay = async (spec: VideoSpec, out: string): Promise<void> => {
  const html = await readFile(join(out, spec.page), 'utf8');
  const id = `guide-video-overlay${spec.extra ? `-${spec.extra.id}` : ''}`;
  const overlay = new RegExp(`<template id="${id}">([\\s\\S]*?)</template>`, 'u').exec(html)?.[1];
  assert.ok(overlay, `${spec.manifest}: overlay is delivered on the built page`);
  assertOverlayShape(spec, html, overlay);
  await assertOverlayLinks(spec, out, overlay);
};

await test('all 18 built players use the menu label and link the next route, including branches and extras', async (t) => {
  const { root, out } = await fixture(true);
  t.after(() => rm(root, { recursive: true, force: true }));
  await buildLearningSite(out);
  assert.equal(ALL_GUIDE_VIDEOS.length, 18);
  for (const spec of ALL_GUIDE_VIDEOS) {
    await prepareVideo(spec, root);
    assert.equal(await addGuideVideo(out, root, spec), true);
  }
  for (const spec of ALL_GUIDE_VIDEOS) await assertBuiltOverlay(spec, out);
});

const overlayPlayer = async () => {
  const corner = { hidden: true };
  const link = {};
  const ending = { hidden: true, contains: (element: unknown) => element === link };
  const nodes: Record<string, unknown> = {
    '.lesson-video__corner': corner,
    '.lesson-video__ending': ending,
  };
  const document = {
    activeElement: {},
    querySelector: () => ({ content: { cloneNode: () => nodes } }),
  };
  const video = Object.assign(new EventTarget(), {
    currentTime: 5,
    parentElement: {
      append: () => undefined,
      querySelector: (selector: string) => nodes[selector],
    },
    focus: () => {
      document.activeElement = video;
    },
  });
  const bundle = await bundleTestScript(`${GUIDE_VIDEO_DIR}/player-overlay.ts`, 'overlay');
  runInNewContext(`${bundle}\noverlay.mountVideoOverlay(data, video);`, {
    document,
    video,
    data: { dataset: {} },
  });
  const state = () => ({ corner: !corner.hidden, ending: !ending.hidden });
  return { video, state, document, link };
};

await test('opening, seeks, ended hold and replay follow video events without exposing hidden links', async () => {
  const { video, state, document, link } = await overlayPlayer();
  const opening = { corner: false, ending: false };
  const playing = { corner: true, ending: false };
  const ended = { corner: false, ending: true };
  assert.deepEqual(state(), opening, 'poster at t=5 still shows the opening before first play');
  video.currentTime = 0;
  video.dispatchEvent(new Event('play'));
  video.currentTime = 2.99;
  video.dispatchEvent(new Event('timeupdate'));
  assert.deepEqual(state(), opening);
  video.currentTime = 3;
  video.dispatchEvent(new Event('timeupdate'));
  assert.deepEqual(state(), playing);
  video.dispatchEvent(new Event('pause'));
  assert.deepEqual(state(), playing);
  video.currentTime = 1;
  video.dispatchEvent(new Event('seeked'));
  assert.deepEqual(state(), opening);
  video.dispatchEvent(new Event('ended'));
  video.dispatchEvent(new Event('timeupdate'));
  assert.deepEqual(state(), ended);
  video.currentTime = 0;
  video.dispatchEvent(new Event('seeked'));
  assert.deepEqual(state(), ended, 'ending persists until replay');
  document.activeElement = link;
  video.dispatchEvent(new Event('play'));
  assert.deepEqual(state(), opening);
  assert.equal(
    document.activeElement,
    video,
    'replay returns focus from the hidden ending to video',
  );
});

await test('an extra film is labelled as the extra, not as the step whose page hosts it', async () => {
  const { guideVideoOverlay } = await import('./guide-video-overlay.ts');
  const dark = guideVideoOverlay('guides/p3-sdd.html', 'dark');
  assert.match(
    dark,
    /lesson-video__corner" aria-hidden="true" hidden>Дополнение к подготовке · SDD и OpenSpec · Перспектива: фабрика</u,
  );
  assert.match(dark, /<a href="p4-metarepository.html">Подготовка\u00a0· Мета-репозиторий/u);
  assert.match(
    guideVideoOverlay('guides/p3-sdd.html'),
    /aria-hidden="true" hidden>Подготовка\u00a0· SDD и OpenSpec</u,
  );
});
