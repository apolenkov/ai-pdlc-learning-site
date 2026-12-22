// Course ESLint: the shared code standard, the site folder layout and course-only checks.
import type { Rule, Scope } from 'eslint';
import { defineConfig, globalIgnores } from 'eslint/config';
import globals from 'globals';

import legacy01 from './eslint-legacy.config.json' with { type: 'json' };
import legacy02 from './eslint-legacy-02.config.json' with { type: 'json' };
import legacy03 from './eslint-legacy-03.config.json' with { type: 'json' };
import legacy04 from './eslint-legacy-04.config.json' with { type: 'json' };
import legacy05 from './eslint-legacy-05.config.json' with { type: 'json' };
import legacy06 from './eslint-legacy-06.config.json' with { type: 'json' };
import legacy07 from './eslint-legacy-07.config.json' with { type: 'json' };
import legacy08 from './eslint-legacy-08.config.json' with { type: 'json' };
import legacy09 from './eslint-legacy-09.config.json' with { type: 'json' };
import legacy10 from './eslint-legacy-10.config.json' with { type: 'json' };
import legacy11 from './eslint-legacy-11.config.json' with { type: 'json' };
import legacy12 from './eslint-legacy-12.config.json' with { type: 'json' };
import { standardEslintConfig } from './standards/eslint.ts';
import { layoutConfig } from './standards/layout.ts';
import { testSyntaxRules } from './standards/test-syntax.ts';

const NAMED_EXPORT = { selector: 'ExportDefaultDeclaration', message: 'Use a named export.' };
const SCENE_GLOBALS: Readonly<Record<string, 'readonly'>> = {
  t: 'readonly',
  F: 'readonly',
  tl: 'readonly',
  el: 'readonly',
  gsap: 'readonly',
};
const MAX_MODULE_LINES = 500;
// Files of the film project run as timers and animations in the browser; their names come from the page.
const VIDEO_GLOB = 'video/**/*.{js,jsx,mjs,cjs,ts,tsx}';
// Tool settings and scene loaders read a default export; every other module exports by name.
const CONFIG_FILES = [
  'eslint.config.ts',
  '.dependency-cruiser.ts',
  'knip.ts',
  'knip.config.ts',
  'prettier.config.ts',
  'stylelint.config.ts',
  'playwright.config.ts',
  'commitlint.config.ts',
  'scripts/gates/test-run-reporter.ts',
  'video/block-0/pilot-en/prepare.ts',
  'video/block-map/pilot-en/prepare.ts',
  'video/block-r1/pilot-en/prepare.ts',
  'video/landing-route/pilot-en/prepare.ts',
];

// Rules with legacy violations are off only in the listed old files; new and edited files follow the full standard.
const LEGACY_PARTS = [
  legacy01,
  legacy02,
  legacy03,
  legacy04,
  legacy05,
  legacy06,
  legacy07,
  legacy08,
  legacy09,
  legacy10,
  legacy11,
  legacy12,
];
const legacyEntries = LEGACY_PARTS.flatMap((part) => Object.entries(part.rules));
const legacyRuleNames = [...new Set(legacyEntries.map(([rule]) => rule))];
const legacyLayers = legacyRuleNames.map((rule) => {
  const files = legacyEntries.filter(([name]) => name === rule).flatMap(([, list]) => list);
  const rules: Record<string, 'off'> = {};
  rules[rule] = 'off';
  return { files, rules };
});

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
    // Third-party animation library, copied into the film assets as is.
    '**/gsap.min.js',
    // Generated copies are materialized by video:prepare from the shared film sources; those sources are checked.
    'video/*/film/tools/{bb-probe,build-index,build-map,build-poster,build-sketches,json2js,make-people,scene,snap,sync-dur,synth-alignment,test-build,test-header,test-kit,test-sketch,test-vo-gaps,vo-gaps,vo-normalize,voice,words,wrap-scene}.ts',
    'video/*/film/mix-ducked.ts',
    'video/intent-overview/film/tools/make-vtt.ts',
    'video/landing-before-after/film/tools/make-vtt.ts',
    'video/landing-enabling/film/tools/make-vtt.ts',
    'video/landing-hero/film/tools/make-vtt.ts',
    'video/landing-overview/film/tools/make-vtt.ts',
    'video/landing-team-long/film/tools/make-vtt.ts',
    'video/pdlc-guide-short/film/tools/make-vtt.ts',
  ]),
  ...layoutConfig({ rootDir: import.meta.dirname }),
  ...standardEslintConfig({
    rootDir: import.meta.dirname,
    browserGlobals: globals.browser,
    literalIgnorePaths: ['video/**'],
    configFiles: CONFIG_FILES,
  }),
  ...legacyLayers,
  {
    // The hash-pinned shared standard copy is never edited here; its own repository checks these rules.
    files: ['standards/verify-hash.ts'],
    rules: {
      '@typescript-eslint/no-unsafe-argument': 'off',
      '@typescript-eslint/no-unsafe-assignment': 'off',
      '@typescript-eslint/no-unsafe-call': 'off',
      '@typescript-eslint/no-unsafe-member-access': 'off',
      '@typescript-eslint/no-unsafe-return': 'off',
      '@typescript-eslint/restrict-template-expressions': 'off',
    },
  },
  {
    // Every checked TypeScript file belongs to the ESLint program named in standards.local.json.
    files: ['**/*.{ts,tsx,mts,cts}'],
    languageOptions: {
      parserOptions: {
        project: './tsconfig.eslint.json',
        projectService: false,
        tsconfigRootDir: import.meta.dirname,
      },
    },
  },
  {
    // The source videos draw storyboard seconds and coordinates into the scene script.
    files: [VIDEO_GLOB],
    languageOptions: { globals: SCENE_GLOBALS },
  },
  {
    // Course tests also reject silent test bodies and test registrations without a function.
    files: ['**/*.test.ts'],
    plugins: { 'test-body': { rules: { function: testBody } } },
    rules: {
      'test-body/function': 'error',
      'no-restricted-syntax': ['error', NAMED_EXPORT, ...testSyntaxRules, emptyTestRule],
    },
  },
  {
    // Keep modules cohesive within the existing physical-line budget.
    files: ['**/*.{ts,tsx}'],
    rules: {
      'max-lines': ['error', { max: MAX_MODULE_LINES, skipBlankLines: false, skipComments: false }],
    },
  },
]);
