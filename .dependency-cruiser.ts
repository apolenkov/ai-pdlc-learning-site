import type { IConfiguration, IRegularForbiddenRuleType } from 'dependency-cruiser';

import { standardLayerRules } from './standards/layout.ts';

// Own cycle rule: any import cycle fails, including a cycle through type-only imports.
const cycleRule: IRegularForbiddenRuleType = {
  name: 'no-circular',
  severity: 'error',
  comment: 'Import cycles make modules impossible to load and test in isolation.',
  from: {},
  to: { circular: true },
};

const sharedLayerRules = standardLayerRules.filter((rule) => rule.name !== 'no-circular');

const config: IConfiguration = {
  forbidden: [
    cycleRule,
    ...sharedLayerRules,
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
