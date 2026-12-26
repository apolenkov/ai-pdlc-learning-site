#!/usr/bin/env node
// People and agent-robot sketches for landing reels, in the course-film style.
// node video/_shared/tools/build/make-people.ts <film dir> → <film>/assets/sketches/*.svg (then: node tools/build-sketches.ts in film).
// People come from ready course sketches block-0 (strokes class="s" pathLength="1"), the robot and pairs are assembled from them.
import { copyFileSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const here = dirname(fileURLToPath(import.meta.url));
const src = resolve(here, '../../../block-0/film/assets/sketches');
const out = resolve(process.argv[2] ?? '.', 'assets/sketches');
mkdirSync(out, { recursive: true });

const WHITE = '#eef0f3',
  GREY = '#a3a9b4',
  OK = '#3ccf91',
  ACC = '#ff7a59';
const r1 = (n: number) => Math.round(n * 10) / 10;
const stroke = (d: string, color = WHITE, w = 4) =>
  `<path class="s" pathLength="1" stroke="${color}" stroke-width="${w}" d="${d}"/>`;
const svg = (w: number, h: number, body: string) =>
  `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${w} ${h}" fill="none" stroke-linecap="round" stroke-linejoin="round">${body}</svg>\n`;

// strokes of a ready course sketch: array of <path …/> strings in source order
const paths = (name: string) =>
  [...readFileSync(`${src}/${name}.svg`, 'utf8').matchAll(/<path class="s"[^>]*\/>/g)].map(
    (m) => m[0],
  );
const pick = (all: string[], ...ranges: [number, number][]) =>
  ranges.flatMap(([a, b]) => all.slice(a, b + 1));
// shift and scale: recompute stroke width so it stays the same on screen
const place = (tags: string[], tx: number, ty: number, s = 1, mirror = false) =>
  `<g transform="translate(${r1(tx)} ${r1(ty)}) scale(${mirror ? -s : s} ${s})">` +
  tags
    .map((t) =>
      t.replace(/stroke-width="([\d.]+)"/, (_, w: number) => `stroke-width="${r1(w / s)}"`),
    )
    .join('') +
  '</g>';
const recolor = (tags: string[], from: string, to: string) =>
  tags.map((t) => t.replace(`stroke="${from}"`, `stroke="${to}"`));

const rrect = (x: number, y: number, w: number, h: number, r: number) =>
  `M ${r1(x + r)} ${r1(y)} H ${r1(x + w - r)} Q ${r1(x + w)} ${r1(y)} ${r1(x + w)} ${r1(y + r)} V ${r1(y + h - r)} Q ${r1(x + w)} ${r1(y + h)} ${r1(x + w - r)} ${r1(y + h)} H ${r1(x + r)} Q ${r1(x)} ${r1(y + h)} ${r1(x)} ${r1(y + h - r)} V ${r1(y + r)} Q ${r1(x)} ${r1(y)} ${r1(x + r)} ${r1(y)} Z`;
const circle = (x: number, y: number, r: number) =>
  `M ${r1(x - r)} ${r1(y)} A ${r} ${r} 0 1 0 ${r1(x + r)} ${r1(y)} A ${r} ${r} 0 1 0 ${r1(x - r)} ${r1(y)} Z`;

// agent = terminal window (owner's decision 17.10 21:15): one line, no face; frame, title bar with two dots, green ">_".
// (x,y) is top left, k is scale (window 96×100 at k=1); keep stroke thickness constant on screen
function terminal(x: number, y: number, k = 1, w = 4) {
  const W = 96 * k,
    H = 100 * k,
    t = (n: number) => r1(n * k);
  return (
    stroke(rrect(x, y, W, H, 12 * k), WHITE, w) +
    stroke(`M ${x} ${r1(y + 24 * k)} H ${r1(x + W)}`, GREY, w * 0.75) +
    stroke(circle(x + t(14), y + t(12), 2.5 * k), GREY, w * 0.75) +
    stroke(circle(x + t(26), y + t(12), 2.5 * k), GREY, w * 0.75) +
    stroke(
      `M ${r1(x + 18 * k)} ${r1(y + 48 * k)} L ${r1(x + 34 * k)} ${r1(y + 62 * k)} L ${r1(x + 18 * k)} ${r1(y + 76 * k)}`,
      OK,
      w * 1.2,
    ) +
    stroke(`M ${r1(x + 44 * k)} ${r1(y + 78 * k)} H ${r1(x + 68 * k)}`, OK, w * 1.2)
  );
}

// --- robot at a desk (right, facing left); furniture from ch-gitlab, drawing coordinate system 640×480
const gl = paths('ch-gitlab');
const furnitureRight = pick(gl, [29, 34]); // chair, desk, laptop
const robotAtDesk = () => terminal(506, 196); // window hovers above the chair where the seated person would be

const floor = pick(gl, [35, 35]);
const docs = pick(gl, [41, 47]);

// "analyst + agent" pair: person on the left (course), robot on the right, a draft flies between them along an arc
const person = pick(gl, [0, 16]);
const owner = pick(gl, [17, 34]);
const pairAnalyst =
  place(person, 0, 0) +
  place(furnitureRight, 0, 0) +
  place(floor, 0, 0) +
  robotAtDesk() +
  place(docs, 0, 0);
// "owner + agent" pair: robot on the left (mirrored), person on the right; above the person an orange decision "checkmark"
const check = recolor(pick(gl, [36, 37]), '#7cc4ff', ACC);
const pairOwner =
  `<g transform="translate(640 0) scale(-1 1)">${furnitureRight.join('')}</g>` +
  terminal(38, 196) +
  place(owner, 0, 0) +
  place(floor, 0, 0) +
  place(check, 440, 0) +
  place(docs, 0, 0);

// person at a computer (course, ch-computer) and the robot at the desk's left edge reads the same files
const cc = paths('ch-computer');
const pairStart =
  place(pick(cc, [0, 24]), 0, 0) +
  stroke('M 24 434 H 616', GREY, 3) +
  terminal(44, 172) +
  stroke('M 56 274 H 128 M 66 274 V 434', GREY, 3);

// --- rows: linear figures from team-done (three standing people)
const td = paths('team-done');
const stand = [pick(td, [0, 8]), pick(td, [9, 18]), pick(td, [19, 30])]; // x 42–97 / 146–205 / 259–317, y 99–440
const FW = 1728,
  FH = 150,
  FS = 0.4,
  FX = [69.5, 175.5, 288]; // center of each figure in source coordinates
const at = <T>(rows: T[], i: number, what: string): T => {
  const value = rows[i];
  if (value === undefined) throw new Error(`make-people: нет ${what} ${i}`);
  return value;
};
const figure = (kind: number, cx: number, top: number, s = FS) =>
  place(at(stand, kind, 'фигура'), cx - at(FX, kind, 'центр') * s, top - 100 * s, s);
const ground = (cx: number, y: number, w = 108) =>
  stroke(`M ${r1(cx - w / 2)} ${y} H ${r1(cx + w / 2)}`, GREY, 3);
const cxAt = (i: number, n: number) => r1((FW / n) * (i + 0.5));
const rowFigures = (n: number) =>
  svg(
    FW,
    FH,
    [...Array<unknown>(n)]
      .map((_, i) => figure(i % 3, cxAt(i, n), 4) + ground(cxAt(i, n), r1(4 + 336 * FS)))
      .join(''),
  );

const files = {
  'pair-analyst': svg(640, 480, pairAnalyst),
  'pair-owner': svg(640, 480, pairOwner),
  'pair-start': svg(640, 480, pairStart),
  'row-people': rowFigures(7),
  'roles-6': rowFigures(6),
  'roles-8': rowFigures(8),
  // row of agents above the people: one robot above each stage
  'row-robots': svg(
    FW,
    100,
    [...Array<unknown>(7)].map((_, i) => terminal(cxAt(i, 7) - 24, 40, 0.5, 3)).join(''),
  ),
};
for (const [n, body] of Object.entries(files)) writeFileSync(`${out}/${n}.svg`, body);
// ready course sketches needed in the scenes (copied into the reel directory)
for (const n of [
  'intro-idea',
  'thinking',
  'ch-computer',
  'ch-gitlab',
  'merge',
  'team-done',
  'was-apart',
])
  copyFileSync(`${src}/${n}.svg`, `${out}/${n}.svg`);
console.log(`${Object.keys(files).length} новых + 7 курсовых → ${out}`);
