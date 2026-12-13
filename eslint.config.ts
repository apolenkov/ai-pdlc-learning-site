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
  {
    // Film tools moved from .mjs with the program unchanged: the type rules apply in full, the shape
    // rules (function size, complexity, unused code) would need a rewrite and stay off.
    files: ['video/**/*.ts'],
    ignores: [
      // TypeScript before the move: the full rules stay.
      'video/_shared/film-copies.ts',
      'video/_shared/pilot-en/align-local-narration.ts',
      'video/_shared/pilot-en/mux-batch.test.ts',
      'video/_shared/pilot-en/mux-batch.ts',
      'video/_shared/pilot-en/prepare.ts',
      'video/_shared/pilot-en/wave.ts',
      'video/_shared/tools/duck-analysis.ts',
      'video/_shared/tools/duck-audio.ts',
      'video/_shared/tools/duck-chart.ts',
      'video/_shared/tools/duck.ts',
      'video/_shared/tools/voice-only-p6.ts',
      'video/_shared/tools/voice-only-plan.ts',
      'video/_shared/tools/voice-only.ts',
      'video/block-0/film/assets/rec/retime-scene-01.test.ts',
      'video/block-0/film/assets/rec/retime-scene-01.ts',
      'video/block-0a/film/assets/rec/retime-engine.test.ts',
      'video/block-0a/film/assets/rec/retime-engine.ts',
      'video/block-0a/film/assets/rec/retime-recordings.ts',
      'video/block-0a/film/assets/rec/retime-scene-01.ts',
      'video/block-0a/film/assets/rec/retime-scenes-02-03-04.ts',
      'video/block-0a/film/assets/rec/retime-scenes-05-14.ts',
      'video/block-map/pilot-en/retime.ts',
      'video/block-r1/pilot-en/retime.ts',
      'video/landing-overview-sections/film/work/section-removal/edit-sources-json.ts',
      'video/landing-overview-sections/film/work/section-removal/edit-sources.ts',
    ],
    rules: {
      complexity: 'off',
      'max-lines-per-function': 'off',
      'no-regex-spaces': 'off',
      'prefer-const': 'off',
      'preserve-caught-error': 'off',
      '@typescript-eslint/no-unused-vars': 'off',
    },
  },
  // What the moved code did before and still does, by file name (generated copies included).
  {
    files: [
      'video/**/{test-build,test-header,test-vo-build,test-prep-685,test-voice,capture}.ts',
      'video/voice-intent.test.ts',
    ],
    rules: { '@typescript-eslint/no-floating-promises': 'off' },
  },
  {
    files: ['video/**/test-sketch.ts'],
    rules: { '@typescript-eslint/restrict-template-expressions': 'off' },
  },
  { files: ['video/**/voice.ts'], rules: { 'no-unsafe-finally': 'off' } },
  {
    files: ['video/block-r1/pilot-en/prepare.ts', 'video/block-team/film/tools/test-voice.ts'],
    rules: { '@typescript-eslint/no-unsafe-type-assertion': 'off' },
  },
]);
