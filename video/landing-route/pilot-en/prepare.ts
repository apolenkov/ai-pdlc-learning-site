declare const JSON: Pick<typeof globalThis.JSON, 'stringify'> & {
  parse<T = unknown>(text: string): T;
};
import { execFileSync } from 'node:child_process';
import { copyFile, readFile, writeFile } from 'node:fs/promises';
import { join } from 'node:path';

export default async function prepare(target: string, _source: string, capture: string) {
  if (!capture)
    throw new Error('Pass the directory containing the English page.jpg and rects.json');
  const geometry = await readFile(join(capture, 'rects.json'), 'utf8');
  const { height, rects }: { height: number; rects: Record<string, object> } = JSON.parse(geometry);
  if (
    !Number.isInteger(height) ||
    !rects?.sdlc ||
    !rects?.intent ||
    !rects?.analysis ||
    !rects?.help
  ) {
    throw new Error('The English landing capture has no usable section geometry');
  }
  await copyFile(join(capture, 'page.jpg'), join(target, 'assets/page/page.jpg'));
  await writeFile(join(target, 'assets/page/rects.json'), geometry);
  const kit = join(target, 'kit/pagewin.js');
  await writeFile(
    kit,
    (await readFile(kit, 'utf8')).replace(
      /\/\*RECTS\*\/.*?\/\*END\*\//s,
      `/*RECTS*/${JSON.stringify(rects)}/*END*/`,
    ),
  );
  const css = join(target, 'kit/pagewin.css');
  await writeFile(
    css,
    (await readFile(css, 'utf8')).replace(
      /^(\.pw-(?:layer|img) \{[^}]*?height: )\d+px;/gm,
      `$1${height}px;`,
    ),
  );
  execFileSync(process.execPath, [join(target, 'tools/wrap-scene.ts')], { stdio: 'inherit' });
}
