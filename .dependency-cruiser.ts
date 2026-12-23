import type {
  IConfiguration,
  IForbiddenRuleType,
  IRegularForbiddenRuleType,
} from 'dependency-cruiser';

import { standardLayerRules } from './standards/layout.ts';

// Same test and node_modules patterns as the shared code-without-tests layer.
const TEST_CODE = String.raw`(?:\.(?:test|check|spec|fixtures?|cases)\.[cm]?[jt]sx?$|(?:^|/)(?:testing|tests?|__tests__|e2e|[^/]+\.test)/|^requirements/)`;
const NODE_MODULES_PATH = '(?:^|/)node_modules/';

const exactPath = (path: string): string => `^${path.replaceAll('.', '\\.')}$`;

// Own cycle rule: any import cycle fails, including a cycle through type-only imports.
const cycleRule: IRegularForbiddenRuleType = {
  name: 'no-circular',
  severity: 'error',
  comment: 'Import cycles make modules impossible to load and test in isolation.',
  from: {},
  to: { circular: true },
};

const libLowestRule: IRegularForbiddenRuleType = {
  name: 'lib-lowest',
  severity: 'error',
  comment: 'lib is the bottom layer: it imports no other folder of the repository.',
  from: {
    path: '^(tools|scripts)/lib/',
    pathNot: `${TEST_CODE}|${exactPath('scripts/lib/edition-file.ts')}|${exactPath('scripts/lib/browser-test-support.ts')}`,
  },
  to: { dependencyTypes: ['local'], pathNot: '^$1/lib/' },
};

// The two lib helpers keep lib-lowest for every import except the exact targets listed in standards.local.json.
const editionFileRule: IRegularForbiddenRuleType = {
  name: 'lib-lowest:edition-file',
  severity: 'error',
  comment: 'lib is the bottom layer: edition-file imports only the listed edition helpers.',
  from: { path: exactPath('scripts/lib/edition-file.ts') },
  to: {
    dependencyTypes: ['local'],
    pathNot: '^scripts/lib/|^scripts/i18n/edition/(?:hooks|source)\\.ts$',
  },
};

const browserTestSupportRule: IRegularForbiddenRuleType = {
  name: 'lib-lowest:browser-test-support',
  severity: 'error',
  comment:
    'lib is the bottom layer: browser-test-support imports only the listed site build modules.',
  from: { path: exactPath('scripts/lib/browser-test-support.ts') },
  to: {
    dependencyTypes: ['local'],
    pathNot: '^scripts/lib/|^scripts/site/build/(?:build-learning-pages|preview-pages)\\.ts$',
  },
};

const codeWithoutTestsRule: IRegularForbiddenRuleType = {
  name: 'code-without-tests',
  severity: 'error',
  comment: 'Working code imports no test, no test helper and no data of a test.',
  from: {
    pathNot: `${TEST_CODE}|${exactPath('scripts/video/sound/voice-synthesis-test-support.ts')}`,
  },
  to: { path: TEST_CODE, pathNot: NODE_MODULES_PATH },
};

// The test support module imports only the one shared fixture file named in standards.local.json.
const voiceSynthesisSupportRule: IRegularForbiddenRuleType = {
  name: 'code-without-tests:voice-synthesis',
  severity: 'error',
  comment: 'Working code imports no test, no test helper and no data of a test.',
  from: { path: exactPath('scripts/video/sound/voice-synthesis-test-support.ts') },
  to: {
    path: TEST_CODE,
    pathNot: `${NODE_MODULES_PATH}|${exactPath('scripts/video/captions/video-captions-generators.test/shared-films.ts')}`,
  },
};

const legacyLayerRules: IForbiddenRuleType[] = standardLayerRules
  .filter((rule) => rule.name !== 'no-circular')
  .flatMap((rule) => {
    if (rule.name === 'lib-lowest') return [libLowestRule, editionFileRule, browserTestSupportRule];
    if (rule.name === 'code-without-tests')
      return [codeWithoutTestsRule, voiceSynthesisSupportRule];
    return [rule];
  });

const config: IConfiguration = {
  forbidden: [
    cycleRule,
    ...legacyLayerRules,
    {
      name: 'browser-code-not-to-node-scripts',
      severity: 'error',
      comment:
        'Code under docs/pages ships to the browser and may import build-time scripts only for types.',
      from: { path: '^docs/pages' },
      to: { path: '^(scripts|standards)/', dependencyTypesNot: ['type-only'] },
    },
    {
      name: 'not-to-test-from-production',
      severity: 'error',
      comment: 'Production modules must not depend on test files.',
      from: { pathNot: '\\.test\\.[cm]?[jt]s$|-test-support\\.ts$' },
      to: { path: '\\.test\\.[cm]?[jt]s$' },
    },
    {
      name: 'not-to-private-or-generated',
      severity: 'error',
      comment:
        'Public sources must not reach into build output or folders outside the repository: private material lives there (docs/BOUNDARIES.md).',
      from: {},
      // A linked worktree finds its packages in the node_modules of the main copy, above the project.
      to: { path: '^(dist|coverage|\\.worktrees)/|^\\.\\./', pathNot: '(^|/)node_modules/' },
    },
    {
      name: 'browser-code-not-to-node-core',
      severity: 'error',
      comment: 'Browser code cannot use Node built-ins.',
      from: { path: '^docs/pages' },
      to: { dependencyTypes: ['core'] },
    },
    {
      name: 'not-to-unresolvable',
      severity: 'error',
      from: {},
      to: { couldNotResolve: true },
    },
  ],
  options: {
    // Check imports into installed packages, leaving their internal dependency graphs to their maintainers.
    doNotFollow: { path: 'node_modules' },
    // ESM-only packages (eslint/config, typescript-eslint, eslint-plugin-functional, imported by
    // standards/eslint.ts) expose files only through their "exports" map, which the resolver
    // consults once these enhanced-resolve options name it.
    enhancedResolveOptions: {
      exportsFields: ['exports'],
      conditionNames: ['import', 'require', 'node', 'default'],
    },
    tsPreCompilationDeps: true,
    tsConfig: { fileName: 'tsconfig.pages.json' },
  },
};

export default config;
