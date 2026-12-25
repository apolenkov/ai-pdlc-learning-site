#!/usr/bin/env node
// Reel title card and player poster are built from poster.json ({ kicker, title, lead?, sketch?, brand?, filmBrand? }).
// node tools/build-poster.ts -> compositions/scene-poster.html, filmBrand overrides brand for the reel frame.
// node tools/build-poster.ts --snapshot -> same reel composition plus player poster snapshots in work/poster/.
// "brand": false drops the "● AI PDLC Learning" label from the player poster and, if filmBrand is unset, from the reel frame.
// The card lies as an overlay over the reel start (build-index.ts includes it if compositions/scene-poster.html exists), adds no time:
// holds for HOLD seconds, then smoothly dissolves into the dark scene.
import { execFileSync } from 'node:child_process';
import { copyFileSync, cpSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

export const POSTER_DURATION = 2.6;
const HOLD = 1.9;
const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const cfg: Record<string, unknown> & { sketch?: string } = JSON.parse(
  readFileSync(`${root}/poster.json`, 'utf8'),
);
for (const key of ['kicker', 'title'])
  if (typeof cfg[key] !== 'string' || !cfg[key].trim())
    throw new Error(`poster.json: нужно поле ${key}`);
// Built-in "route" sketch for reels without their own sketches: a chain of stations, the last one accented.
const POSTER_ACCENT = '#ff7a59';
const POSTER_INK = '#eef0f3';
const ROUTE = (() => {
  const pts: { x: number; y: number }[] = [
    [60, 380],
    [190, 300],
    [320, 340],
    [450, 240],
    [580, 280],
    [710, 180],
    [840, 140],
  ].map(([x = 0, y = 0]) => ({ x, y }));
  const line = pts.map(({ x, y }, i) => `${i ? 'L' : 'M'} ${x} ${y}`).join(' ');
  const dots = pts
    .map(
      ({ x, y }, i) =>
        `<circle cx="${x}" cy="${y}" r="${i === pts.length - 1 ? 26 : 18}" stroke="${i === pts.length - 1 ? POSTER_ACCENT : POSTER_INK}" stroke-width="4"/>`,
    )
    .join('');
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 900 480" fill="none" stroke-linecap="round" stroke-linejoin="round"><path d="${line}" stroke="#a3a9b4" stroke-width="4" stroke-dasharray="2 14"/>${dots}<path d="M 40 440 L 880 440" stroke="#a3a9b4" stroke-width="3"/></svg>`;
})();
const J = (value: unknown) =>
  JSON.stringify(value).replace(
    /[<>&\u2028\u2029]/g,
    (char) => `\\u${char.charCodeAt(0).toString(16).padStart(4, '0')}`,
  );

// Site palette (docs/pages/sdlc-development/catalog.html): paper #f4f1e8, ink #1f2d2a, muted #5f6863, line #d6d0c4, green #216650, amber #965b0d, blue #3f6f88; literals, not variables: the scene root inherits no variables.
const posterHtml = (brand: unknown) => `<template id="scene-poster-template">
  <div data-composition-id="scene-poster" data-width="1920" data-height="1080" data-duration="${POSTER_DURATION}">
    <style>
      [data-composition-id="scene-poster"] .p-card { position: absolute; inset: 0; background: #f4f1e8; overflow: hidden; }
      [data-composition-id="scene-poster"] .p-grid { position: absolute; inset: 0; background-image: linear-gradient(rgba(31, 45, 42, 0.05) 1px, transparent 1px), linear-gradient(90deg, rgba(31, 45, 42, 0.05) 1px, transparent 1px); background-size: 64px 64px; }
      [data-composition-id="scene-poster"] .p-frame { position: absolute; left: 64px; top: 64px; width: 1792px; height: 952px; border: 2px solid #d6d0c4; border-radius: 36px; background: rgba(255, 253, 248, 0.72); }
      [data-composition-id="scene-poster"] .p-kicker { position: absolute; left: 128px; top: 150px; width: 840px; font-size: 34px; font-weight: 800; letter-spacing: 0.08em; text-transform: uppercase; color: #216650; }
      [data-composition-id="scene-poster"] .p-rule { position: absolute; left: 128px; top: 214px; width: 120px; height: 6px; border-radius: 3px; background: #965b0d; }
      [data-composition-id="scene-poster"] .p-title { position: absolute; left: 128px; top: 290px; width: 860px; font-size: 92px; font-weight: 800; line-height: 1.08; letter-spacing: -0.02em; color: #1f2d2a; text-wrap: balance; }
      [data-composition-id="scene-poster"] .p-lead { position: absolute; left: 128px; width: 820px; font-size: 40px; line-height: 1.3; color: #5f6863; }
      [data-composition-id="scene-poster"] .p-brand { position: absolute; left: 128px; top: 900px; display: flex; align-items: center; gap: 14px; font-size: 32px; font-weight: 700; color: #5f6863; }
      [data-composition-id="scene-poster"] .p-brand i { display: block; width: 18px; height: 18px; border-radius: 50%; background: #216650; }
      [data-composition-id="scene-poster"] .p-sketch { position: absolute; left: 1000px; top: 270px; width: 780px; }
      [data-composition-id="scene-poster"] .p-sketch svg { display: block; width: 100%; height: auto; overflow: visible; }
      [data-composition-id="scene-poster"] .p-sketch [stroke="#eef0f3"] { stroke: #1f2d2a; }
      [data-composition-id="scene-poster"] .p-sketch [stroke="#a3a9b4"], [data-composition-id="scene-poster"] .p-sketch [stroke="#8e96a3"] { stroke: #8a938d; }
      [data-composition-id="scene-poster"] .p-sketch [stroke="#3ccf91"] { stroke: #216650; }
      [data-composition-id="scene-poster"] .p-sketch [stroke="#ff7a59"] { stroke: #965b0d; }
      [data-composition-id="scene-poster"] .p-sketch [stroke="#7cc4ff"] { stroke: #3f6f88; }
    </style>
    <script>
      (function () {
        window.ALIGN = window.ALIGN || {};
        window.ALIGN.poster = { characters: [], character_start_times_seconds: [], character_end_times_seconds: [] };
        const S = Kit.scene("poster");
        const el = (cls, text) => { const d = document.createElement("div"); d.className = cls; if (text != null) d.textContent = text; S.root.appendChild(d); return d; };
        const card = el("p-card");
        card.appendChild(Object.assign(document.createElement("div"), { className: "p-grid" }));
        card.appendChild(Object.assign(document.createElement("div"), { className: "p-frame" }));
        el("p-kicker", ${J(cfg.kicker)}); el("p-rule");
        el("p-title", ${J(cfg.title)});
        ${cfg.lead ? `const lead = el("p-lead", ${J(cfg.lead)}); lead.style.top = "640px";` : ''}
        ${brand === false ? '' : `const brand = el("p-brand"); brand.innerHTML = "<i></i>AI PDLC Learning";`}
        ${cfg.sketch ? `const sk = el("p-sketch"); sk.innerHTML = ${cfg.sketch === 'route' ? J(ROUTE) : `(window.SKETCHES || {})[${J(cfg.sketch)}] || ""`}; if (!sk.innerHTML) throw new Error(${J(`scene-poster: нет скетча ${cfg.sketch}`)});` : ''}
        /* постер лежит поверх начала ролика намеренно: текст постера помечаем для layout-гейта HyperFrames */
        for (const cls of ["p-kicker", "p-title", "p-lead", "p-brand"]) S.root.querySelectorAll("." + cls).forEach((e) => e.setAttribute("data-layout-allow-overlap", ""));
        /* статичная карточка с первого кадра; затем плавное растворение в тёмную сцену */
        const all = [...S.root.children];
        S.tl.to(all, { autoAlpha: 0, duration: ${(POSTER_DURATION - HOLD).toFixed(2)}, ease: "power2.inOut" }, ${HOLD});
        S.finish(${POSTER_DURATION});
      })();
    </script>
  </div>
</template>
`;
mkdirSync(`${root}/compositions`, { recursive: true });
writeFileSync(`${root}/compositions/scene-poster.html`, posterHtml(cfg.filmBrand ?? cfg.brand));
console.log('записана compositions/scene-poster.html');

if (process.argv.includes('--snapshot')) {
  const dir = `${root}/work/poster`;
  rmSync(dir, { recursive: true, force: true });
  mkdirSync(dir, { recursive: true });
  for (const d of ['kit', 'compositions'])
    cpSync(`${root}/${d}`, `${dir}/${d}`, {
      recursive: true,
      filter: (src) => !/\/compositions\/scene-(?!poster)/.test(src),
    });
  writeFileSync(`${dir}/compositions/scene-poster.html`, posterHtml(cfg.brand));
  mkdirSync(`${dir}/assets`, { recursive: true });
  cpSync(`${root}/assets/fonts`, `${dir}/assets/fonts`, { recursive: true });
  copyFileSync(`${root}/assets/gsap.min.js`, `${dir}/assets/gsap.min.js`);
  for (const f of ['hyperframes.json', 'meta.json']) copyFileSync(`${root}/${f}`, `${dir}/${f}`);
  writeFileSync(
    `${dir}/index.html`,
    `<!doctype html>
<html lang="ru" data-resolution="landscape"><head><meta charset="UTF-8" /><meta name="viewport" content="width=1920, height=1080" />
<link rel="stylesheet" href="kit/tokens.css" /><link rel="stylesheet" href="kit/components.css" /><link rel="stylesheet" href="kit/sketch.css" />
<script src="assets/gsap.min.js"></script><script>window.KIT_TERMS = {};</script><script src="kit/kit.js"></script><script src="kit/sketches.js"></script><script src="kit/sketch.js"></script>
<style>* { margin: 0; padding: 0; box-sizing: border-box; } html, body { width: 1920px; height: 1080px; overflow: hidden; background: var(--k-bg); } #root { position: relative; width: 1920px; height: 1080px; overflow: hidden; background: var(--k-bg); }</style></head>
<body><div id="root" data-composition-id="main" data-start="0" data-duration="${POSTER_DURATION}" data-width="1920" data-height="1080">
<div id="scene-poster" class="clip" data-composition-id="scene-poster" data-composition-src="compositions/scene-poster.html" data-start="0" data-duration="${POSTER_DURATION}" data-track-index="1"></div></div>
<script>window.__timelines = window.__timelines || {}; const tl = gsap.timeline({ paused: true }); tl.to({}, { duration: ${POSTER_DURATION} }, 0); window.__timelines["main"] = tl;</script></body></html>
`,
  );
  const hf = [
    '--yes',
    'hyperframes@0.8.164',
    'snapshot',
    '--at',
    '0,2.3',
    '-o',
    `${root}/snapshots/poster`,
  ];
  mkdirSync(`${root}/snapshots`, { recursive: true });
  execFileSync('npx', hf, {
    cwd: dir,
    stdio: 'inherit',
    env: { ...process.env, HYPERFRAMES_NO_TELEMETRY: '1', HYPERFRAMES_SKIP_SKILLS: '1' },
  });
}

declare const JSON: {
  parse(text: string): Record<string, unknown> & { sketch?: string };
  stringify: JSON['stringify'];
};
