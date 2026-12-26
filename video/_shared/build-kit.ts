#!/usr/bin/env node
// Building kit.js from the shared parts: video/_shared/kit/parts/*.js → video/<film>/film/kit/kit.js.
// node video/_shared/build-kit.ts writes the generated copies
// node video/_shared/build-kit.ts --check only verifies (code 1 on mismatch)
// Which films get generated is set by the lane lists in video/_shared/kit/targets/lane-*.txt
// (four to five films per lane). A film's variant (B/C/D/E/F/G) is set by the line in
// video/_shared/kit/targets/films.json: "<film>": { "variant": "B" }; with no line, variant A = the reference.
// Generated copies are not kept in Git: `npm run video:prepare` lays them out.
// Variants are line-by-line patches over the reference in video/_shared/kit/variants/<variant>.json, so that
// every published copy reproduces byte for byte. Policy and lanes — video/_shared/KIT.md;
// the inventory of generated copies — video/_shared/kit/targets/INVENTORY.md.
import { createHash } from 'node:crypto';
import { existsSync, mkdirSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const here = dirname(fileURLToPath(import.meta.url));
// Build and check directories; tests replace them with a fixture in a temp directory.
export const ROOT = {
  video: resolve(here, '..'),
  parts: resolve(here, 'kit/parts'),
  variants: resolve(here, 'kit/variants'),
  targets: resolve(here, 'kit/targets'),
};
const sha256 = (text: string) => createHash('sha256').update(text).digest('hex');
// The build wraps the parts in one closure; each part alone is valid JavaScript, so the linter reads it.
const CLOSURE = {
  open: `/* Набор компонентов «Студия» для HyperFrames. Детерминирован: нет Math.random, Date.now, fetch.
   Подключается в корне (index.html) после gsap. API: window.Kit. Подробности в kit/README.md. */
(function () {
`,
  close: '})();\n',
};
// Part order is fixed: the build joins them inside the closure.
export const PARTS = ['01-core.js', '02-text.js', '03-editor.js', '04-screen.js', '05-stage.js'];
// Body without the banner is the reference copy of kit.js, variant A (most common and newest as of 19.10: 13 of 30).
// Don't change the constant: per-film tweaks come back as variants (kit/variants), not as edits to the parts.
export const REFERENCE_SHA256 = 'e82edd4ba7b44f05aa3070a2047e2221ba4e980f4cb9387664b0cee98d24d181';
export const BANNER =
  '/* СГЕНЕРИРОВАНО из video/_shared/kit/parts/*.js (node video/_shared/build-kit.ts). Руками не править. */\n';
// Lane list lines: list file → film. Comments and blank lines are skipped.
const listEntries = (root = ROOT) =>
  readdirSync(root.targets)
    .filter((file) => file.endsWith('.txt'))
    .sort()
    .flatMap((file) =>
      readFileSync(resolve(root.targets, file), 'utf8')
        .split('\n')
        .map((line) => line.trim())
        .filter((line) => line && !line.startsWith('#'))
        .map((film) => ({ file, film })),
    );
export const laneFiles = (root = ROOT) =>
  readdirSync(root.targets)
    .filter((file) => file.endsWith('.txt'))
    .sort();
export const targets = (root = ROOT) =>
  [...new Set(listEntries(root).map((entry) => entry.film))].sort();
export const configPath = (root = ROOT) => resolve(root.targets, 'films.json');
const configs = (root = ROOT): Record<string, { variant?: string; bodySha256?: string }> =>
  existsSync(configPath(root)) ? JSON.parse(readFileSync(configPath(root), 'utf8')) : {};
const filmConfig = (film: string, root = ROOT) => configs(root)[film] ?? {};
// Film config: { "variant": "B", "bodySha256": "…" } — sha of the published copy (without banner).
// With no line the film is generated from the reference (variant A), its sha is REFERENCE_SHA256.
export const variantOf = (film: string, root = ROOT) => filmConfig(film, root).variant ?? 'A';
const loadVariant = (name: string, root = ROOT): { hunks: Hunk[]; bodySha256: string } => {
  const file = resolve(root.variants, `${name}.json`);
  if (!existsSync(file)) throw new Error(`нет варианта ${name} (${file})`);
  return JSON.parse(readFileSync(file, 'utf8'));
};
export const variantNames = (root = ROOT) =>
  readdirSync(root.variants)
    .filter((file) => file.endsWith('.json'))
    .map((file) => file.slice(0, -'.json'.length))
    .sort();
export const body = (root = ROOT) =>
  [
    CLOSURE.open,
    ...PARTS.map((part) => readFileSync(resolve(root.parts, part), 'utf8')),
    CLOSURE.close,
  ].join('');
export const bodySha256 = (root = ROOT) => sha256(body(root));
// Variant hunks are line replacements in the reference body: { start (1-based), remove: [...], add: [...] }.
export const applyHunks = (text: string, hunks: Hunk[]) => {
  const lines = text.split('\n');
  let offset = 0;
  hunks.forEach((hunk, i) => {
    const at = hunk.start - 1 + offset;
    const got = lines.slice(at, at + hunk.remove.length);
    if (got.length !== hunk.remove.length || got.some((line, j) => line !== hunk.remove[j]))
      throw new Error(`хунк ${i + 1} (строка ${hunk.start}) не совпал с эталоном`);
    lines.splice(at, hunk.remove.length, ...hunk.add);
    offset += hunk.add.length - hunk.remove.length;
  });
  return lines.join('\n');
};
export const bodyFor = (variant: string, root = ROOT) =>
  variant === 'A' ? body(root) : applyHunks(body(root), loadVariant(variant, root).hunks);
export const variantBodySha = (variant: string, root = ROOT) =>
  variant === 'A' ? REFERENCE_SHA256 : loadVariant(variant, root).bodySha256;
export const expectedBodySha = (film: string, root = ROOT) =>
  filmConfig(film, root).bodySha256 ?? variantBodySha(variantOf(film, root), root);
export const generatedBody = (film: string, root = ROOT) => bodyFor(variantOf(film, root), root);
export const generated = (film: string, root = ROOT) => BANNER + generatedBody(film, root);
export const targetDir = (film: string, root = ROOT) => resolve(root.video, film, 'film/kit');
// The lane list is the only place where a film gets a generated copy: a duplicate means two
// owners and a silent order choice, so a duplicate is a mismatch, not a reason to deduplicate.
const listProblems = (root = ROOT) => {
  const out = [];
  const first = new Map<string, string>();
  for (const { file, film } of listEntries(root)) {
    const seen = first.get(film);
    if (seen)
      out.push(`targets/${file}: ролик ${film} указан дважды (первый раз — targets/${seen})`);
    else first.set(film, file);
  }
  return out;
};
// A config with no line in the lists is an orphan: the film isn't generated and nobody verifies its variant body.
const orphanConfigs = (root = ROOT) => {
  const listed = new Set(targets(root));
  return Object.keys(configs(root))
    .filter((film) => !listed.has(film))
    .sort()
    .map((film) => `targets/films.json: ролик ${film} не указан ни в одном списке полос`);
};
// The check doesn't trust the lists alone: a copy with a banner outside the lists is a forgotten generated film.
const strayCopies = (root = ROOT) => {
  const listed = new Set(targets(root));
  return readdirSync(root.video)
    .filter((film) => !listed.has(film))
    .filter((film) => {
      const file = resolve(root.video, film, 'film/kit/kit.js');
      return existsSync(file) && readFileSync(file, 'utf8').includes(BANNER);
    })
    .sort()
    .map(
      (film) =>
        `${film}: film/kit/kit.js помечен сгенерированным, но ролика нет ни в одном списке полос`,
    );
};
// fatal: edited parts, a broken variant or config — no copies may be written until the cause is resolved.
// All variants are always checked (A and every kit/variants/<X>.json), even if no films of that
// variant are in the lane lists yet: a broken variant must fail --check at once, not after migration.
export const kitFatal = (root = ROOT) => {
  const out = [];
  for (const variant of ['A', ...variantNames(root)]) {
    const where =
      variant === 'A' ? 'video/_shared/kit/parts' : `video/_shared/kit/variants/${variant}.json`;
    try {
      const want = variantBodySha(variant, root);
      if (typeof want !== 'string') {
        out.push(`${where}: нет bodySha256`);
        continue;
      }
      const got = sha256(bodyFor(variant, root));
      if (got !== want)
        out.push(
          variant === 'A'
            ? `${where}: тело сборки не совпадает с эталоном (${got})`
            : `${where}: тело варианта не совпадает с bodySha256 (${got})`,
        );
    } catch (error) {
      out.push(`${where}: вариант не применяется (${(error! as { message?: string }).message})`);
    }
  }
  for (const film of targets(root)) {
    try {
      const variant = variantOf(film, root);
      const config = filmConfig(film, root);
      if (film in configs(root)) {
        // A film config must pin the published copy's sha: without it the test can't tell drift.
        if (typeof config.bodySha256 !== 'string')
          out.push(`${film}: в конфиге targets/films.json нет bodySha256`);
        else if (config.bodySha256 !== variantBodySha(variant, root))
          out.push(`${film}: sha ролика в конфиге не совпадает с sha варианта ${variant}`);
      }
      const got = sha256(generatedBody(film, root));
      if (got !== expectedBodySha(film, root))
        out.push(`${film}: тело варианта ${variant} не совпадает с sha ролика (${got})`);
    } catch (error) {
      out.push(
        `${film}: вариант ${variantOf(film, root)} не применяется (${(error! as { message?: string }).message})`,
      );
    }
  }
  return out;
};
// A copy that doesn't exist yet (fresh clone) isn't a mismatch: kitFatal checks the variant body.
export const kitDrift = (root = ROOT) => {
  const out = [
    ...listProblems(root),
    ...orphanConfigs(root),
    ...strayCopies(root),
    ...kitFatal(root),
  ];
  for (const film of targets(root)) {
    if (out.some((line) => line.startsWith(`${film}:`))) continue;
    const file = resolve(targetDir(film, root), 'kit.js');
    if (existsSync(file) && readFileSync(file, 'utf8') !== generated(film, root))
      out.push(`${film}: film/kit/kit.js отличается от сборки частей`);
  }
  return out;
};

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const fatal = kitFatal();
  if (fatal.length) {
    for (const line of fatal) console.error(line);
    console.error('сборка остановлена: сверьте части и варианты (video/_shared/KIT.md).');
    process.exit(1);
  }
  const found = kitDrift();
  if (process.argv.includes('--check')) {
    for (const line of found) console.error(line);
    console.log(
      found.length
        ? 'порождаемые kit.js расходятся с частями'
        : `порождаемые kit.js совпадают с частями (${targets().length})`,
    );
    process.exit(found.length ? 1 : 0);
  }
  for (const film of targets()) {
    const dir = targetDir(film);
    const content = generated(film);
    if (
      !existsSync(resolve(dir, 'kit.js')) ||
      readFileSync(resolve(dir, 'kit.js'), 'utf8') !== content
    ) {
      mkdirSync(dir, { recursive: true });
      writeFileSync(resolve(dir, 'kit.js'), content);
      console.log(`обновлено ${film}/film/kit/kit.js`);
    }
  }
  const left = kitDrift();
  if (left.length) {
    for (const line of left) console.error(line);
    console.error('после записи копии всё ещё расходятся с частями.');
    process.exit(1);
  }
  console.log(`порождаемые kit.js совпадают с частями (${targets().length})`);
}

type Hunk = { start: number; remove: string[]; add: string[] };

declare const JSON: { parse<T>(text: string): T; stringify: JSON['stringify'] };
