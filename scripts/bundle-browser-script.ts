import { build } from 'esbuild';

/** Bundle a browser TypeScript entry into one classic script as the site build serves it. */
export const bundleBrowserScript = async (
  absWorkingDir: string,
  entryPoint: string,
): Promise<string> => {
  const result = await build({
    absWorkingDir,
    entryPoints: [entryPoint],
    bundle: true,
    platform: 'browser',
    format: 'iife',
    target: 'es2022',
    charset: 'utf8',
    write: false,
    legalComments: 'none',
  });
  return result.outputFiles[0]!.text;
};
