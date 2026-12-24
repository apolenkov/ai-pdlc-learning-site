#!/usr/bin/env node
// Bumpers come from scenes.json.
// TODO after course registration: take the team and video title from course-names.json
// (the course "Intent and Plan" is not registered yet, the file belongs to W4 —
// the names live in this film's scenes.json/meta.json).
// In step 1 there are no overlay bumpers: the title is drawn inside scene 0, the "Next" plate inside scene 5.
import assert from 'node:assert/strict';
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const PART_DURATION = 2; // the part title card sits over the first phrase of the part (overlay in scenes.json)
const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
type TitleScene = {
  kind: 'title';
  id: string;
  of: number;
  step: number;
  duration: number;
  header: { mode: string; total: number };
  n?: never;
  title: string;
};
type Scene = TitleScene | { kind?: never; n: number | string; title?: string };
const manifest = (JSON.parse as (source: string) => Scene[])(
  readFileSync(`${root}/scenes.json`, 'utf8'),
);
const titles = manifest.filter((s) => s.kind === 'title');
const J = (value: unknown) =>
  JSON.stringify(value).replace(
    /[<>&\u2028\u2029]/g,
    (char) => `\\u${char.charCodeAt(0).toString(16).padStart(4, '0')}`,
  );

// Two lines for a long title; keep non-breaking spaces inside phrases.
const split = (text: string, max: number) => {
  if (text.length <= max) return [text];
  const mid = text.length / 2;
  const sp = [...text.matchAll(/ /g)]
    .map((m) => m.index)
    .sort((a, b) => Math.abs(a - mid) - Math.abs(b - mid))[0];
  return sp == null ? [text] : [text.slice(0, sp), text.slice(sp + 1)];
};

// One line under the title: adds something new, does not repeat the title's words; no team name.
const LEADS: Record<number, string> = {
  1: 'Проблема, эффект, границы',
  2: 'Готовое решение и три пропуска',
  3: 'Слова пользователя, срок проверки',
  4: 'Пишет владелец, одобрение одно',
};

// By default the card is visible from the first frame (no empty frame at 00:00 of the file or parts); TITLE_ANIMATED=1 enables the appearance.
const STATIC = process.env.TITLE_ANIMATED !== '1';

function body(t: TitleScene) {
  const D = PART_DURATION;
  assert.equal(t.duration, D, `scenes.json: duration заставки ${t.id}`);
  assert.equal(t.header?.mode, 'parts');
  assert.equal(t.header?.total, 4);
  const title = manifest.find((s) => s.n === t.of)?.title;
  assert(typeof title === 'string' && title.trim(), `Нет названия сцены ${t.of}`);
  const big = `Часть ${t.step}`; // no "of N" counter (owner's decision)
  const lines = split(title, 34);
  return `<template id="scene-${t.id}-template">
  <div data-composition-id="scene-${t.id}" data-width="1920" data-height="1080" data-duration="${D}">
    <script>
      (function () {
        /* ГЕНЕРИРУЕТСЯ: node tools/build-titles.ts. Руками не править. */
        window.ALIGN = window.ALIGN || {};
        window.ALIGN[${J(t.id)}] = { characters: [], character_start_times_seconds: [], character_end_times_seconds: [] };
        const S = Kit.scene(${J(t.id)});
        const DURATION = ${D};
        const center = (k) => { k.el.style.left = "96px"; k.el.style.width = "1728px"; k.el.style.textAlign = "center"; return k; };
        /* заставка: без шапки и рейла (шапка повторяла бы титул), только крупный титул */
        const s1 = S.stage();
        /* заставка лежит поверх начала сцены: сплошной фон скрывает то, что под ней */
        const cover = document.createElement("div"); cover.style.cssText = "position:absolute;inset:0;background:var(--k-bg)"; s1.prepend(cover);
        ${STATIC ? 'gsap.set(s1, { autoAlpha: 1 });' : 'S.tl.fromTo(s1, { autoAlpha: 0 }, { autoAlpha: 1, duration: 0.25, ease: "power2.out", immediateRender: false }, 0);'}
        center(Kit.kinetic(S, { parent: s1, x: 0, y: 290, size: 120, color: "var(--k-accent)", text: ${J(big)}, at: ${STATIC ? 0 : 0.1}, stagger: ${STATIC ? 0 : 0.06}, dur: ${STATIC ? 0.01 : 0.5} }));
        ${lines.map((line, i) => `center(Kit.kinetic(S, { parent: s1, x: 0, y: ${530 + i * 100}, size: 72, text: ${J(line)}, at: ${STATIC ? 0 : 0.2}, stagger: ${STATIC ? 0 : 0.03}, dur: ${STATIC ? 0 : 0.5} }));`).join('\n        ')}
        ${LEADS[t.of] ? `center(Kit.kinetic(S, { parent: s1, x: 0, y: ${530 + lines.length * 100 + 40}, size: 48, color: "var(--k-text-2)", text: ${J(LEADS[t.of])}, at: ${STATIC ? 0 : 0.5}, stagger: ${STATIC ? 0 : 0.02}, dur: ${STATIC ? 0.01 : 0.5} }));` : ''}
        S.tl.to(s1, { autoAlpha: 0, duration: 0.3, ease: "power2.in" }, DURATION - 0.3);
        S.finish(DURATION);
      })();
    </script>
  </div>
</template>
`;
}

mkdirSync(`${root}/compositions`, { recursive: true });
for (const t of titles) {
  writeFileSync(`${root}/compositions/scene-${t.id}.html`, body(t));
  writeFileSync(`${root}/compositions/scene-${t.id}.meta.json`, JSON.stringify(t) + '\n');
}
console.log(`записано заставок: ${titles.length}`);
