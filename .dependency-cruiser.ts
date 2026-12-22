import type { IConfiguration, IForbiddenRuleType } from 'dependency-cruiser';

import { standardLayerRules } from './standards/layout.ts';

// Legacy boundaries: the edition and browser test helpers stay in scripts/lib for now; their imports are counted in standards.local.json.
const legacyLayerRules: IForbiddenRuleType[] = standardLayerRules.map((rule) => {
  if (rule.name === 'lib-lowest') {
    return {
      ...rule,
      from: {
        ...rule.from,
        path: '^(tools|scripts)/lib/(?!(?:edition-file|browser-test-support)\\.ts$)',
      },
    };
  }
  if (rule.name === 'code-without-tests') {
    return {
      ...rule,
      from: {
        ...rule.from,
        pathNot: `${String(rule.from.pathNot)}|voice-synthesis-test-support\\.ts$`,
      },
    };
  }
  return rule;
});

const config: IConfiguration = {
  forbidden: [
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
