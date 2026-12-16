// Shared check: the film's sources from sources-manifest.json are already restored to disk.
// Needed before the first write, copy or paid synthesis: a fresh clone has no mp3 yet.
import { existsSync, readFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const HERE = dirname(fileURLToPath(import.meta.url));
const ROOT = resolve(HERE, '..');

/** Manifest paths missing on disk; empty array if the film has no manifest. */
export const missingSources = (film: string, root = ROOT) => {
  const dir = resolve(root, 'video', film);
  const manifestPath = resolve(dir, 'sources-manifest.json');
  if (!existsSync(manifestPath)) return [];
  const manifest: { files: { path: string }[] } = JSON.parse(readFileSync(manifestPath, 'utf8'));
  const files = Array.isArray(manifest.files) ? manifest.files : [];
  return files
    .filter((file) => file && typeof file.path === 'string')
    .map((file) => file.path)
    .filter((path) => path && !existsSync(resolve(dir, 'film/assets', path)));
};

/**
 * Stops the run before writing/synthesis if the film was built from an archive that was never
 * downloaded.
 */
export const assertSourcesRestored = (film: string, root = ROOT) => {
  const missing = missingSources(film, root);
  if (!missing.length) return;
  const shown =
    missing.slice(0, 3).join(', ') + (missing.length > 3 ? `, … (${missing.length})` : '');
  throw new Error(
    `${film}: исходники озвучки не восстановлены — нет ${shown}. Сначала выполните npm run video:fetch-sources`,
  );
};

declare const JSON: { parse<T>(text: string): T; stringify: JSON['stringify'] };
