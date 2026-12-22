import { readFileSync } from 'node:fs';
import { registerHooks } from 'node:module';
import { fileURLToPath } from 'node:url';

import { loadModule } from './load-module.ts';
import { EDITION, isCourseSource, localizedSource } from './source.ts';

/*
 * A module loaded with `?edition=ru` and everything it imports from the repository read the Russian
 * text. A test asks for the same with `import '…/i18n/edition/russian.ts'`.
 */
const QUERY = `?edition=${EDITION}`;
const MARKER = /^import '[^']*\/i18n\/edition\/russian\.ts';$/mu;
const ROOT = new URL('../../../', import.meta.url).href;
const FILE_SYSTEM = new Map([
  ['node:fs', new URL('./fs.ts', import.meta.url).href],
  ['node:fs/promises', new URL('./fs-promises.ts', import.meta.url).href],
]);

const marked = new Map<string, boolean>();
const isMarkedTest = (url: string): boolean => {
  if (!url.startsWith(ROOT) || !/\.test\.ts$/u.test(url)) return false;
  const known = marked.get(url) ?? MARKER.test(readFileSync(fileURLToPath(url), 'utf8'));
  marked.set(url, known);
  return known;
};

/** The build asks for both editions itself, so it is the same for a test of either. */
const isRepositoryModule = (url: string): boolean =>
  url.startsWith(ROOT) &&
  /\.(?:ts|js|json)$/u.test(url) &&
  !url.includes('/node_modules/') &&
  !url.includes('/scripts/i18n/edition/') &&
  !url.endsWith('/scripts/site/build/build-learning-pages.ts');

export const isRussianEdition = (url: string): boolean => url.endsWith(QUERY);

/** Kept on the global object: a test and the code it runs may load this file twice. */
const REGISTERED = 'courseEditionHooks';

/** Safe to call from every entry point: the hooks are registered once per process. */
export const registerEditionHooks = (): void => {
  if (Reflect.has(globalThis, REGISTERED)) return;
  Reflect.set(globalThis, REGISTERED, true);
  registerHooks({
    resolve: (specifier, context, next) => {
      const resolved = next(specifier, context);
      const parent = context.parentURL ?? '';
      if (!isRussianEdition(parent) && !isMarkedTest(parent)) return resolved;
      const fileSystem = FILE_SYSTEM.get(resolved.url);
      if (fileSystem) return { url: fileSystem, format: 'module-typescript', shortCircuit: true };
      return isRepositoryModule(resolved.url)
        ? { ...resolved, url: `${resolved.url}${QUERY}` }
        : resolved;
    },
    load: (url, context, next) => {
      if (!isRussianEdition(url)) return next(url, context);
      const loaded = next(url.slice(0, -QUERY.length), context);
      const path = fileURLToPath(url.slice(0, -QUERY.length));
      return isCourseSource(path) && loaded.source
        ? { ...loaded, source: localizedSource(path, readFileSync(path, 'utf8')) }
        : loaded;
    },
  });
};

/** A module of the course as the Russian edition runs it. */
export const importRussianEdition = async <Module>(url: string): Promise<Module> => {
  registerEditionHooks();
  return loadModule<Module>(`${url}${QUERY}`);
};
