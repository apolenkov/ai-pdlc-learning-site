import js from '@eslint/js';
import { defineConfig, globalIgnores } from 'eslint/config';
import globals from 'globals';
import tseslint from 'typescript-eslint';

export default defineConfig([
  globalIgnores([
    'node_modules/**',
    'dist/**',
    '.cache/**',
    '.worktrees/**',
    '.scratch/**',
    'output/**',
    // Film scripts that were TypeScript before the film tools moved to it and were never linted.
    'video/_shared/tools/mix-ducked.ts',
    'video/_shared/tools/sfx-gate.ts',
    'video/_shared/tools/sfx-last-word.ts',
    'video/_shared/tools/sfx-mix.ts',
    'video/_shared/tools/sfx-receipt.ts',
    'video/_shared/variants/et-film-long/mix-ducked.ts',
    'video/{et-film-long,landing-overview-long2}/film/mix-ducked.ts',
    'video/block-p4/film/mockups/build.ts',
    'video/block-p4/film/mockups/check-source.ts',
    'video/landing-pdlc/film/tools/build-scenes.ts',
    'video/landing-route/pilot-en/capture.ts',
    'video/landing-route/film/tools/shoot-page.ts',
  ]),
  {
    files: [
      'scripts/**/*.{ts,js,mjs,cjs}',
      'video/_shared/film-copies.ts',
      'video/_shared/tools/voice-only*.ts',
      'video/_shared/tools/duck*.ts',
      'video/_shared/pilot-en/*.ts',
      'video/block-0/film/assets/rec/*.ts',
      'video/block-0a/film/assets/rec/*.ts',
      'video/block-map/pilot-en/*.ts',
      'video/block-r1/pilot-en/*.ts',
      'video/**/*.ts',
      'video/landing-overview-sections/film/work/section-removal/*.ts',
      'standards/sdlc-analysis-standard/checks/**/*.{ts,js,mjs,cjs}',
      'docs/pages/sdlc-development/**/*.ts',
      '*.config.ts',
    ],
    extends: [js.configs.recommended, tseslint.configs.recommendedTypeChecked],
    languageOptions: {
      globals: { ...globals.node, ...globals.browser },
      parserOptions: { project: './tsconfig.eslint.json', tsconfigRootDir: import.meta.dirname },
    },
    linterOptions: { noInlineConfig: true, reportUnusedDisableDirectives: 'error' },
    rules: {
      '@typescript-eslint/no-floating-promises': ['error', { ignoreVoid: false }],
      '@typescript-eslint/no-unsafe-type-assertion': 'error',
      '@typescript-eslint/ban-ts-comment': [
        'error',
        {
          'ts-ignore': true,
          'ts-nocheck': true,
          'ts-expect-error': true,
          'ts-check': false,
        },
      ],
      complexity: ['error', 20],
      'max-lines': ['error', { max: 500, skipBlankLines: false, skipComments: false }],
      'max-lines-per-function': [
        'error',
        {
          max: 100,
          skipBlankLines: false,
          skipComments: false,
          IIFEs: true,
        },
      ],
    },
  },
]);
