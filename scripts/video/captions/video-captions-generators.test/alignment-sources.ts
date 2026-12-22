import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';

import { filmCopies } from '../../../../video/_shared/film-copies.ts';

/**
 * Voice sources block-0 and block-map (assets/vo/block-*): block sets from which build-vo
 * assembles the committed scene-*.alignment.json files. block-0 copies the block byte-for-byte, so
 * only the scene is in Git, while video:prepare lays out the block (film-copies-voice.json).
 * block-map normalizes timings (the text is the same).
 */
const BLOCK_0 = ['0', '0b', '0m', '3', '6'];

const SOURCE_ALIGNMENTS: Record<string, { dir: string; blocks: string[] }> = {
  'block-map': {
    dir: 'video/block-map/film/assets/vo',
    blocks: ['0', '0m', '1', '2', '3', '4', '5', '6'],
  },
};

/** Alignment JSON: the characters array (speech) is identical in the source and the scene. */
const charactersOf = (json: string): string => {
  const found = /"characters":\s*(\[[^\]]*\])/u.exec(json);
  assert.ok(found !== null, 'alignment без поля characters');
  return found[1] ?? '';
};

const checkCopiedBlocks = (tracked: Set<string>): void => {
  const dir = 'video/block-0/film/assets/vo';
  const copies = new Map(filmCopies().map((copy) => [`video/${copy.path}`, copy.source]));
  for (const block of BLOCK_0) {
    const source = copies.get(`${dir}/block-${block}.alignment.json`);
    const scene = `${dir}/scene-${block}.alignment.json`;
    assert.ok(tracked.has(scene), `ролик block-0: нет ${scene}`);
    assert.ok(
      source?.endsWith(`/${scene}`),
      `ролик block-0: block-${block} не берётся из scene-${block}`,
    );
  }
};

export const checkAlignmentSources = async (tracked: Set<string>): Promise<void> => {
  checkCopiedBlocks(tracked);
  for (const [name, spec] of Object.entries(SOURCE_ALIGNMENTS)) {
    const expected = spec.blocks.map((block) => `${spec.dir}/block-${block}.alignment.json`).sort();
    const files = [...tracked]
      .filter((path) => path.startsWith(`${spec.dir}/block-`) && path.endsWith('.alignment.json'))
      .sort();
    assert.deepEqual(files, expected, `ролик ${name}: набор голосовых alignment в Git разошёлся`);
    for (const block of spec.blocks) {
      const scene = `video/${name}/film/assets/vo/scene-${block}.alignment.json`;
      assert.ok(tracked.has(scene), `ролик ${name}: нет ${scene}`);
      const [sourceRaw, sceneRaw] = await Promise.all([
        readFile(`${spec.dir}/block-${block}.alignment.json`, 'utf8'),
        readFile(scene, 'utf8'),
      ]);
      assert.equal(
        charactersOf(sourceRaw),
        charactersOf(sceneRaw),
        `ролик ${name}: текст block-${block} разошёлся с закоммиченным alignment`,
      );
    }
  }
};
