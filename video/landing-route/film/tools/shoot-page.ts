// Landing frame for the "page window" template: page snapshot and rectangles of its parts
//   node tools/shoot-page.ts <url> [film dir]
// The film has one English picture for both voices, so <url> is the published English home page
// Width 1664 CSS at DPR 2 → assets/page/page.jpg (3328 px). Coordinates in assets/page/rects.json — in units
// kit/pagewin.js: x = CSS + 128 (page sits in the 1920 frame with 128 offset), y = CSS. Page height
// script writes into kit/pagewin.css. Animations disabled so the frame doesn't depend on the snapshot moment
// The film figure is left out of the shot: the film does not show its own player
import { writeFileSync, readFileSync, mkdirSync } from 'node:fs';
import { resolve, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import puppeteer from 'puppeteer-core';
import { findChrome } from '../../../../scripts/lib/find-chrome.ts';

const url = process.argv[2];
if (!url) throw new Error('usage: shoot-page.ts <url> [film dir]');
const film = resolve(process.argv[3] ?? resolve(dirname(fileURLToPath(import.meta.url)), '..'));
const W = 1664,
  X0 = 128;

// name → selector of one rect; [selector, count] gives one rect per match and fails on another number of them:
// the scenes take list items by their place, so a changed page must stop the shot.
// { from, to } spans from the top of the first element to the bottom of the last one.
type Part = string | [string, number] | { from: string; to: string };
const PARTS: Record<string, Part> = {
  nav: '[data-global-nav]',
  hero: { from: '.poster h1', to: '.poster .poster__actions' },
  navLinks: ['[data-global-nav] a[data-nav-item]', 4],
  sdlc: '#sdlc',
  nodes: ['#sdlc .stage__mark', 8],
  agents: ['#sdlc .stage__agent', 8],
  roles: ['#sdlc .stage__role', 8],
  ctas: ['#sdlc .stage__links a:first-child', 7],
  chips: ['#sdlc .stage__out', 8],
  intent: '#intent',
  intentCards: ['#intent .row', 1],
  analysis: '#analysis',
  analysisCards: ['#analysis .row', 1],
  help: '#help',
  helpCards: ['#help .row', 4],
};

const browser = await puppeteer.launch({
  executablePath: await findChrome(),
  headless: true,
  args: ['--hide-scrollbars'],
});
try {
  const page = await browser.newPage();
  await page.setViewport({ width: W, height: 1000, deviceScaleFactor: 2 });
  await page.emulateMediaFeatures([{ name: 'prefers-reduced-motion', value: 'reduce' }]);
  await page.goto(url, { waitUntil: 'networkidle0' });
  await page.addStyleTag({
    content:
      '*,*::before,*::after{animation:none!important;transition:none!important} .hero-media{display:none!important}',
  });
  await page.evaluate(() => document.fonts.ready);
  const height = await page.evaluate(() => document.documentElement.scrollHeight);
  const measured = await page.evaluate(
    (parts: Record<string, Part>, x0: number) => {
      const one = (selector: string): DOMRect => {
        const found = document.querySelector(selector);
        if (!found) throw new Error('shoot-page: нет элемента ' + selector);
        return found.getBoundingClientRect();
      };
      const box = (r: DOMRect) => ({
        x: Math.round(r.left + x0),
        y: Math.round(r.top + scrollY),
        w: Math.round(r.width),
        h: Math.round(r.height),
      });
      const out: Record<string, unknown> = {};
      for (const [k, v] of Object.entries(parts)) {
        if (typeof v === 'string') out[k] = box(one(v));
        else if ('from' in v) {
          const { left, top } = one(v.from);
          const { right, bottom } = one(v.to);
          out[k] = box(new DOMRect(left, top, right - left, bottom - top));
        } else {
          const [selector, count] = v;
          const list = [...document.querySelectorAll(selector)];
          if (list.length !== count)
            throw new Error(`shoot-page: ${selector} — ${list.length}, ждём ${count}`);
          out[k] = list.map((e) => box(e.getBoundingClientRect()));
        }
      }
      return out;
    },
    PARTS,
    X0,
  );
  const rects = { page: { x: X0, y: 0, w: W, h: height }, ...measured };
  mkdirSync(resolve(film, 'assets/page'), { recursive: true });
  const shot = await page.screenshot({ fullPage: true, type: 'jpeg', quality: 90 });
  writeFileSync(resolve(film, 'assets/page/page.jpg'), shot);
  writeFileSync(
    resolve(film, 'assets/page/rects.json'),
    JSON.stringify({ url, width: W, height, rects }, null, 1) + '\n',
  );
  const kit = resolve(film, 'kit/pagewin.js');
  writeFileSync(
    kit,
    readFileSync(kit, 'utf8').replace(
      /\/\*RECTS\*\/.*?\/\*END\*\//s,
      `/*RECTS*/${JSON.stringify(rects)}/*END*/`,
    ),
  );
  const css = resolve(film, 'kit/pagewin.css');
  writeFileSync(
    css,
    readFileSync(css, 'utf8').replace(
      /^(\.pw-(?:layer|img) \{[^}]*?height: )\d+px;/gm,
      `$1${height}px;`,
    ),
  );
  console.log(
    `page.jpg ${W * 2}×${height * 2}, rects: ${Object.keys(rects).length}, pagewin.css height ${height}`,
  );
} finally {
  await browser.close();
}
