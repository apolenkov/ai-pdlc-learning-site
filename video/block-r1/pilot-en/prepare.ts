declare const JSON: Pick<typeof globalThis.JSON, 'stringify'> & {
  parse<T = unknown>(text: string): T;
};
import { readdir, readFile, writeFile } from 'node:fs/promises';
import { join } from 'node:path';

import { parse } from '@babel/parser';

const cyrillic = /[А-Яа-яЁё]/u;

// Keep the Russian recording's word anchors. Only the pilot's painted text is translated.
const timingCalls = new Set<string | undefined>([
  't',
  'tt',
  'end',
  'timeOf',
  'Error',
  'includes',
  'indexOf',
]);
const cuts = {
  '00': [7.1, 34.3333333333],
  '0b': [41.4333333333, 24.9666666667],
  '07': [242.3, 22.1333333333],
  '08': [264.4333333333, 19.0666666667],
};

type ScriptNode = {
  type?: string;
  start?: number | null;
  end?: number | null;
  arguments?: unknown[];
  callee?: { name?: string; property?: { name?: string } };
  key?: { value?: unknown };
  value?: unknown;
};
// The timing anchor line stays in the voicing language: it is used to locate the moment in the markup.
const isAnchor = (node: unknown, parent?: ScriptNode) =>
  (parent?.type === 'CallExpression' &&
    parent.arguments![0] === node &&
    timingCalls.has(parent.callee!.name ?? parent.callee!.property?.name)) ||
  (parent?.type === 'ObjectProperty' &&
    parent.key!.value === 'goalAnchor' &&
    parent.value === node);
function translateScript(source: string, translate: (text: string) => string) {
  const edits: [number, number, string][] = [];
  function visit(node: unknown, parent?: ScriptNode) {
    if (!node || typeof node !== 'object') return;
    const isText =
      (node as ScriptNode).type === 'StringLiteral' ||
      (node as ScriptNode).type === 'TemplateElement';
    if (isText && !isAnchor(node, parent)) {
      const raw = source.slice((node as ScriptNode).start!, (node as ScriptNode).end!);
      if (cyrillic.test(raw) && !raw.includes('Недостаточ')) {
        const english = translate(raw);
        edits.push([(node as ScriptNode).start!, (node as ScriptNode).end!, english]);
      }
    }
    for (const [key, value] of Object.entries(node)) {
      if (key === 'loc' || key === 'extra' || key.toLowerCase().includes('comments')) continue;
      if (Array.isArray(value)) value.forEach((child) => visit(child, node));
      else visit(value, node);
    }
  }
  visit(parse(source));
  for (const [from, to, text] of edits.sort((a, b) => b[0] - a[0])) {
    source = source.slice(0, from) + text + source.slice(to);
  }
  return source;
}

export default async function prepare(target: string, source: string) {
  const glossary = new Map(
    (await readFile(join(source, 'pilot-en/glossary.tsv'), 'utf8'))
      .trim()
      .split('\n')
      .map((line): [string, string] => {
        const [from = '', to = ''] = line.split('\t');
        return [from, to];
      }),
  );
  const pattern = new RegExp(
    [...glossary.keys()]
      .sort((a, b) => b.length - a.length)
      .map((key) => key.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'))
      .join('|'),
    'g',
  );
  const translate = (text: string) =>
    text
      .replace(pattern, (word) => glossary.get(word)!)
      .replace(/[«»]/g, '”')
      .replaceAll('1,5', '1.5');

  const compositions = join(target, 'compositions');
  for (const entry of await readdir(compositions)) {
    if (!entry.endsWith('.html')) continue;
    const path = join(compositions, entry);
    const english = (await readFile(path, 'utf8'))
      .replace(
        /(<script\b[^>]*>)([\s\S]*?)(<\/script\b[^>]*>)/gi,
        (_: string, open: string, script: string, close: string) =>
          open + translateScript(script, translate) + close,
      )
      .replace(/^\s*Kit\.subtitles\(S,.*?\);\s*$/gm, '');
    await writeFile(path, english);
  }

  const kit = join(target, 'kit/kit.js');
  await writeFile(
    kit,
    (await readFile(kit, 'utf8'))
      .replaceAll('частей', 'parts')
      .replaceAll('Часть', 'Part')
      .replaceAll('Готово', 'Done'),
  );

  const index = join(target, 'index.html');
  let html = (await readFile(index, 'utf8')).replace(
    /(window.KIT_SCENES = )(.+?);<\/script>/,
    (_: string, prefix: string, json: string) => {
      const scenes: Record<string, Record<string, string>> = JSON.parse(json);
      for (const scene of Object.values(scenes)) {
        for (const key of ['title', 'chapter']) {
          if (scene[key]) scene[key] = translate(scene[key]);
        }
      }
      return prefix + JSON.stringify(scenes) + '</script>';
    },
  );
  for (const [scene, [start, duration]] of Object.entries(cuts)) {
    const clip = new RegExp(
      `(id="scene-${scene}" class="clip"[^\\n]*?data-start=")[^"]+(" data-duration=")[^"]+`,
    );
    if (!clip.test(html)) throw new Error(`Missing scene ${scene}`);
    html = html.replace(clip, (_, a, b) => `${a}${start}${b}${duration}`);
  }
  await writeFile(index, html);
}
