#!/usr/bin/env node
// Builds kit/sketches.js (window.SKETCHES = { name: "<svg…>" }) from assets/sketches/*.svg.
//   node tools/build-sketches.ts           -> kit/sketches.js
// node tools/build-sketches.ts --sheet[=name.png] -> also a sheet overview assets/sketches/<name> (default contact-sheet.png; headless Chrome, path in $CHROME)
import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { existsSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { basename, dirname, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const dir = `${root}/assets/sketches`;
const names = () => {
  const ledger = resolve(root, '../../.prepared-files.json');
  const film = basename(dirname(root));
  let ignored: Record<string, string> | undefined;
  if (existsSync(ledger)) {
    try {
      ignored = JSON.parse<{ legacySketches?: Record<string, Record<string, string>> }>(
        readFileSync(ledger, 'utf8'),
      ).legacySketches?.[film];
    } catch (error) {
      if (!(error instanceof SyntaxError)) throw error;
      throw new Error('Повреждён учёт общих файлов. Выполните npm run video:prepare.', {
        cause: error,
      });
    }
  }
  const manifest = resolve(root, '../../_shared/sketch-sets.json');
  const declared =
    ignored && existsSync(manifest)
      ? JSON.parse<Record<string, Record<string, string>>>(readFileSync(manifest, 'utf8'))[film]
      : null;
  return readdirSync(dir)
    .filter((f) => f.endsWith('.svg'))
    .filter((f) => {
      if (!ignored?.[f] || Object.hasOwn(declared ?? {}, f)) return true;
      const hash = createHash('sha256')
        .update(readFileSync(resolve(dir, f)))
        .digest('hex');
      return hash !== ignored[f];
    })
    .map((f) => f.slice(0, -4))
    .sort();
};
const minify = (s: string) => s.replace(/>\s+</g, '><').trim();

/** The text of kit/sketches.js comes from "sketch name, SVG path" pairs in the given order. */
export const bundle = (sketches: [name: string, file: string][]): string =>
  '/* GENERATED: node tools/build-sketches.ts from assets/sketches/*.svg. Do not edit by hand. */\n' +
  'window.SKETCHES = {\n' +
  sketches
    .map(
      ([name, file]) =>
        `${JSON.stringify(name)}: ${JSON.stringify(minify(readFileSync(file, 'utf8')))}`,
    )
    .join(',\n') +
  '\n};\n';
export const sketchesJs = (): string => bundle(names().map((n) => [n, `${dir}/${n}.svg`]));

function sheet(file: string) {
  const tmp = `${dir}/.contact-sheet.html`;
  const order = ['intro-idea', 'ch-computer', 'ch-gitlab', 'merge', 'team-done', 'thinking']; // sheet order 3×2 by storyline
  const available = names();
  const cells = [
    ...order.filter((n) => available.includes(n)),
    ...available.filter((n) => !order.includes(n)),
  ]
    .map((n) => `<div><img src="${n}.svg"></div>`)
    .join('');
  writeFileSync(
    tmp,
    `<!doctype html><meta charset="utf-8"><style>html,body{margin:0;background:#0f1115}body{width:1920px;height:1080px;box-sizing:border-box;padding:48px;display:grid;grid-template-columns:repeat(3,1fr);gap:24px;align-content:center}div{background:#171a21;border-radius:16px;overflow:hidden}img{display:block;width:100%;aspect-ratio:4/3}</style>${cells}`,
  );
  const envChrome = process.env.CHROME;
  const chrome =
    envChrome === undefined || envChrome === ''
      ? '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome'
      : envChrome;
  try {
    execFileSync(
      chrome,
      [
        '--headless=new',
        '--disable-gpu',
        '--use-mock-keychain',
        '--hide-scrollbars',
        '--window-size=1920,1080',
        `--screenshot=${dir}/${file}`,
        pathToFileURL(tmp).href,
      ],
      { stdio: 'ignore' },
    );
  } finally {
    rmSync(tmp, { force: true });
  }
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  writeFileSync(`${root}/kit/sketches.js`, sketchesJs());
  console.log(`kit/sketches.js: ${names().length} скетчей`);
  const arg = process.argv.find((a) => a.startsWith('--sheet'));
  if (arg) {
    const sheetArg = arg.split('=')[1];
    const file = sheetArg === undefined || sheetArg === '' ? 'contact-sheet.png' : sheetArg;
    sheet(file);
    console.log(`assets/sketches/${file}`);
  }
}

declare const JSON: { parse<T>(text: string): T; stringify: JSON['stringify'] };
