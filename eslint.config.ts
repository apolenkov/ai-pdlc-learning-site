import js from '@eslint/js';
import { defineConfig, globalIgnores } from 'eslint/config';
import type { Rule, Scope } from 'eslint';
import sonarjs from 'eslint-plugin-sonarjs';
import globals from 'globals';
import tseslint from 'typescript-eslint';

import { testSyntaxRules } from './standards/test-syntax.ts';

// sonarjs looks for assertions only in files that import an assertion library, and only in the second argument.
const emptyTestRule = {
  selector:
    'CallExpression:matches([callee.name=/^(test|it)$/], [callee.property.name=/^(test|it)$/], [callee.callee.object.name=/^(test|it)$/][callee.callee.property.name=/^(each|for)$/]) > :function > BlockStatement[body.length=0]',
  message: 'Do not leave a test body empty; assert the behaviour or remove the test.',
};

// A test call without a function passes silently; sonarjs and the empty body rule miss it.
const REGISTRATION = [
  '[callee.name=/^(test|it)$/]',
  '[callee.object.name=/^(t|tc|context|test|it)$/][callee.property.name=/^(test|it)$/]',
  '[callee.callee.object.name=/^(test|it)$/][callee.callee.property.name=/^(each|for)$/]',
].join(', ');
const DATA = new Set(['ArrayExpression', 'Literal', 'ObjectExpression', 'TemplateLiteral']);
// The node type under `as` and `satisfies`, which the ESTree types do not list.
const typeUnder = (node: object): string => {
  if ('expression' in node && typeof node.expression === 'object' && node.expression !== null) {
    return typeUnder(node.expression);
  }
  return 'type' in node ? String(node.type) : '';
};
const variableOf = (scope: Scope.Scope | null, name: string): Scope.Variable | undefined =>
  scope === null ? undefined : (scope.set.get(name) ?? variableOf(scope.upper, name));
// A name declared as plain data, such as const options = { timeout: 1 }, is no body.
const isData = (scope: Scope.Scope, name: string): boolean => {
  const definition = variableOf(scope, name)?.defs[0];
  if (definition?.type !== 'Variable') return false;
  const { init } = definition.node;
  return Boolean(init) && DATA.has(typeUnder(init ?? {}));
};
const REFERENCES = new Set(['MemberExpression', 'CallExpression']);
const isNamedBody = (argument: object, scope: Scope.Scope): boolean =>
  'name' in argument && argument.name !== 'undefined' && !isData(scope, String(argument.name));
// The body is an inline function, or a reference after the title.
const isBody = (argument: object, index: number, scope: Scope.Scope): boolean => {
  const type = 'type' in argument ? String(argument.type) : '';
  if (type.endsWith('FunctionExpression')) return true;
  if (type === 'Identifier') return index > 0 && isNamedBody(argument, scope);
  return index > 0 && REFERENCES.has(type);
};
const testBody: Rule.RuleModule = {
  meta: { type: 'problem', schema: [] },
  create: (context) => ({
    [`CallExpression:matches(${REGISTRATION})`]: (node: Rule.Node) => {
      if (node.type !== 'CallExpression') return;
      const scope = context.sourceCode.getScope(node);
      if (node.arguments.some((argument, index) => isBody(argument, index, scope))) return;
      const message = 'Give every test a function body; without one node:test reports a pass.';
      context.report({ node, message });
    },
  }),
};

export default defineConfig([
  // Keep the course rules below. The full preset migration is tracked in standards.local.json.
  {
    files: ['**/*.test.ts'],
    plugins: { 'test-body': { rules: { function: testBody } } },
    rules: {
      'test-body/function': 'error',
      'no-restricted-syntax': ['error', ...testSyntaxRules, emptyTestRule],
      // Reject weak tests: a repeated title, a test without assertions and a constant assertion.
      'sonarjs/no-duplicate-test-title': 'error',
      'sonarjs/assertions-in-tests': 'error',
      'sonarjs/no-trivial-assertions': 'error',
    },
  },
  // Dependencies, generated files and nested checkouts would duplicate or misattribute source diagnostics.
  globalIgnores([
    'node_modules/**',
    'dist/**',
    '.cache/**',
    '.worktrees/**',
    '.scratch/**',
    'output/**',
    // Each stage folder is a former repository with its own ESLint configuration, run by its own check.
    'stages/**',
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
    // Typed rules require a matching tsconfig.eslint.json project entry. The comment check also covers standalone snippets.
    files: [
      'scripts/**/*.{ts,js,mjs,cjs}',
      '.lefthook/**/*.ts',
      'video/**/*.ts',
      'standards/sdlc-analysis-standard/examples/product-meta/tools/product-cli.ts',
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
      // A limit of 10 flags 218 existing functions. Cap each function at 20 paths.
      complexity: ['error', 20],
      // A 300-line cap splits 74 existing modules. Keep cohesive files within 500 physical lines.
      'max-lines': ['error', { max: 500, skipBlankLines: false, skipComments: false }],
      // A 30-line cap flags 539 functions. Count setup IIFEs too so wrappers cannot evade the 100-line cap.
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
