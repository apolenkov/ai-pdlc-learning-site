import { cp, mkdir, readFile, writeFile } from 'node:fs/promises';
import { basename, join, resolve, sep } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

import { type Changes, readSceneParts } from './scene-changes.ts';

const root = fileURLToPath(new URL('../../../', import.meta.url));
const [film, destination, capture] = process.argv.slice(2);
if (!film || !destination || !/^[a-z0-9-]+$/.test(film)) {
  throw new Error(
    'Usage: node video/_shared/pilot-en/prepare.ts <film> <new local working directory> [capture dir]',
  );
}
const target = resolve(destination);
if (target === root.slice(0, -1) || target.startsWith(root)) {
  throw new Error('Prepare the pilot outside the repository');
}
const video = join(root, 'video', film);
const pilot = join(video, 'pilot-en');
async function optional(path: string) {
  return readFile(path, 'utf8').catch((error: unknown) => {
    if (error instanceof Error && 'code' in error && error.code === 'ENOENT') return undefined;
    throw error;
  });
}
type Configure = (target: string, video: string, capture?: string) => Promise<void>;
function isConfigure(value: unknown): value is Configure {
  return typeof value === 'function';
}
const changes: Changes = {};
for (const { file, pairs } of await readSceneParts(pilot, film)) changes[file] = pairs;
await mkdir(target);
const generated = new Set(['.hyperframes', 'node_modules', 'renders', 'snapshots']);
await cp(join(video, 'film'), target, {
  recursive: true,
  dereference: true,
  filter: (path) => !generated.has(basename(path)),
});
for (const [file, replacements] of Object.entries(changes)) {
  const path = resolve(target, file);
  if (!path.startsWith(target + sep)) throw new Error(`Invalid pilot path: ${file}`);
  let text = await readFile(path, 'utf8');
  for (const [from, to] of replacements) {
    if (!text.includes(from)) throw new Error(`${file}: missing ${from}`);
    text = text.replaceAll(from, to);
  }
  if (file.startsWith('compositions/')) {
    text = text.replace(/^([ \t]*)Kit\.subtitles\(S,.*?\);[ \t]*/gm, '$1');
  }
  await writeFile(path, text);
}
const custom = join(pilot, 'prepare.ts');
const standard = new Set([
  'block-dark-factory',
  'block-delivery',
  'block-i1',
  'block-i2',
  'block-i3',
  'block-i4',
  'block-p4',
  'block-r2',
  'block-r3',
  'block-r4',
  'block-r4legacy',
  'block-r4new',
  'block-sdd',
  'block-team',
]);
const useTimeline = standard.has(film);
if (useTimeline || (await optional(custom))) {
  const url = useTimeline ? new URL('./timeline.ts', import.meta.url) : pathToFileURL(custom);
  const mod: unknown = await import(url.href);
  const configure: unknown =
    typeof mod === 'object' && mod !== null
      ? useTimeline && 'configureTimeline' in mod
        ? mod.configureTimeline
        : 'default' in mod
          ? mod.default
          : undefined
      : undefined;
  if (!isConfigure(configure)) throw new Error(`Invalid scene handler for ${film}`);
  await configure(target, video, capture);
}
const index = join(target, 'index.html');
const indexHtml = await readFile(index, 'utf8');
await writeFile(
  index,
  indexHtml.replace('lang="ru"', 'lang="en"').replaceAll(/<audio\b[^>]*>[\s\S]*?<\/audio>/gi, ''),
);
