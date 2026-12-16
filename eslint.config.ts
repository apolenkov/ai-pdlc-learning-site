import js from '@eslint/js';
import { defineConfig, globalIgnores } from 'eslint/config';
import sonarjs from 'eslint-plugin-sonarjs';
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
  ]),
  {
    files: ['**/*.{ts,tsx}'],
    languageOptions: { parser: tseslint.parser },
    plugins: { sonarjs },
    linterOptions: { noInlineConfig: true },
    rules: {
      // Only quote Russian text matched by code. Explain the match on the first line.
      'sonarjs/comment-regex': [
        'error',
        {
          regularExpression: String.raw`^(?!.*allow-cyrillic: \S)[\s\S]*[\u0400-\u04FF]`,
          message:
            'Write comments in English. For Russian lookup text, give an allow-cyrillic: reason on the first line.',
        },
      ],
    },
  },
  {
    files: [
      'scripts/**/*.{ts,js,mjs,cjs}',
      '.lefthook/**/*.ts',
      'video/**/*.ts',
      'standards/sdlc-analysis-standard/checks/**/*.{ts,js,mjs,cjs}',
      'docs/pages/sdlc-development/**/*.ts',
      '*.config.ts',
      '.dependency-cruiser.ts',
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
