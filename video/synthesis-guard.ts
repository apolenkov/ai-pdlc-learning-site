// Check before voiceover: paid synthesis and scene overwrite only with explicit flags.
// Writes nothing and makes no network calls; the refusal comes as one error covering all films at once.
import { existsSync, readFileSync } from 'node:fs';

// A pair counts as ready only if both files exist and are non-empty.
const pairOk = (pair: Pair) => {
  try {
    return (
      Boolean(pair?.mp3 && pair?.alignment) &&
      existsSync(pair.mp3) &&
      existsSync(pair.alignment) &&
      readFileSync(pair.mp3).length > 0 &&
      readFileSync(pair.alignment).length > 0
    );
  } catch {
    return false;
  }
};

const exists = (path: string) => {
  try {
    return Boolean(path) && existsSync(path);
  } catch {
    return false;
  }
};

const sameBytes = (a: string, b: string) => {
  try {
    return readFileSync(a).equals(readFileSync(b));
  } catch {
    return false;
  }
};

// Alignment is compared after JSON.parse + JSON.stringify: indentation does not matter.
const sameAlignment = (a: string, b: string) => {
  try {
    return (
      JSON.stringify(JSON.parse(readFileSync(a, 'utf8'))) ===
      JSON.stringify(JSON.parse(readFileSync(b, 'utf8')))
    );
  } catch {
    return false;
  }
};

// A scene diverges if its file exists and the block would be regenerated or the block files differ.
const sceneDiffers = (block: Block, blockMissing: boolean) => {
  const scene = block.scene;
  if (!scene) return false;
  const mp3Exists = exists(scene.mp3);
  const alignExists = exists(scene.alignment);
  if (!mp3Exists && !alignExists) return false;
  if (blockMissing) return true;
  if (mp3Exists && !sameBytes(block.v3.mp3, scene.mp3)) return true;
  if (alignExists && !sameAlignment(block.v3.alignment, scene.alignment)) return true;
  return false;
};

/**
 * Checks films and blocks: [{ name, blocks: [{ id, v3: {mp3, alignment}, raw?, scene: {mp3,
 * alignment} }] }]. Returns true if synthesis is needed (some blocks lack voiceover or --force was
 * passed). Without an allowing flag it throws one error with all films at once.
 */
export const checkSynthesis = ({
  films,
  synthesize = false,
  overwriteScenes = false,
  force = false,
}: {
  films: { name: string; blocks: Block[] }[];
  synthesize?: boolean;
  overwriteScenes?: boolean;
  force?: boolean;
}) => {
  if (!Array.isArray(films)) throw new Error('synthesis-guard: нужен список роликов');
  const parts = [];
  let needsSynthesis = false;
  for (const film of films) {
    const missingIds = [];
    const sceneIds = [];
    for (const block of film.blocks) {
      const missing = !pairOk(block.v3) || (block.raw !== undefined && !pairOk(block.raw));
      if (missing) {
        needsSynthesis = true;
        missingIds.push(block.id);
      }
      if (sceneDiffers(block, missing)) sceneIds.push(block.id);
    }
    if (missingIds.length && !synthesize && !force)
      parts.push(`${film.name}: блоки ${missingIds.join(', ')} — нужен --synthesize`);
    if (sceneIds.length && !overwriteScenes && !force)
      parts.push(
        `${film.name}: сцены ${sceneIds.join(', ')} — нужен --overwrite-scenes (заменит эти записи)`,
      );
  }
  if (force) return true;
  if (parts.length) throw new Error(`озвучка не начата: ${parts.join('; ')}`);
  return needsSynthesis;
};

type Pair = { mp3: string; alignment: string };
type Block = { id: string | number; v3: Pair; raw?: Pair; scene?: Pair };
