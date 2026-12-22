import { readFile } from 'node:fs/promises';
import { extname } from 'node:path';

import { build, type Plugin } from 'esbuild';

type BundleOptions = Readonly<{ minify?: boolean; target?: string }>;

/**
 * esbuild reads files itself, past the module hooks. This reader is the one of the current edition, so
 * a bundle made for the Russian site has the Russian text (scripts/i18n/edition/).
 */
const readSources: Plugin = {
  name: 'course-edition',
  setup: (bundler) => {
    bundler.onLoad({ filter: /\.(?:ts|js|json)$/, namespace: 'file' }, async ({ path }) =>
      path.includes('/node_modules/')
        ? undefined
        : {
            contents: await readFile(path, 'utf8'),
            loader: extname(path) === '.json' ? 'json' : extname(path) === '.js' ? 'js' : 'ts',
          },
    );
  },
};

/** Bundle a browser TypeScript entry into one classic script as the site build serves it. */
export const bundleBrowserScript = async (
  absWorkingDir: string,
  entryPoint: string,
  { minify = false, target = 'es2022' }: BundleOptions = {},
): Promise<string> => {
  const result = await build({
    absWorkingDir,
    entryPoints: [entryPoint],
    bundle: true,
    platform: 'browser',
    format: 'iife',
    target,
    charset: 'utf8',
    minify,
    write: false,
    legalComments: 'none',
    plugins: [readSources],
  });
  return result.outputFiles[0]!.text;
};
