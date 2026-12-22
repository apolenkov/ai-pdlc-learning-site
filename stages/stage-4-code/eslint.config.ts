// Type-aware shared rules and the service repository layout.
import type { Rule, Scope } from "eslint";
import { defineConfig } from "eslint/config";
import {
  createFolderStructure,
  projectStructureParser,
  projectStructurePlugin,
} from "eslint-plugin-project-structure";

import { standardEslintConfig } from "./standards/eslint.ts";

const configFiles = [
  "eslint.config.ts",
  "knip.ts",
  ".dependency-cruiser.ts",
  "prettier.config.ts",
  "stylelint.config.ts",
  "vite.config.ts",
  "playwright.config.ts",
];

const folderStructure = createFolderStructure({
  projectRoot: import.meta.dirname,
  structureRoot: ".",
  structure: [
    // Folders with TypeScript: names and test files follow the project convention.
    { name: "src", children: [{ name: "{kebab-case}.ts" }] },
    { name: "scripts", children: [{ name: "{kebab-case}.ts" }] },
    { name: "test", children: [{ name: "{kebab-case}.test.ts" }] },
    { name: "e2e", children: [{ name: "{kebab-case}.test.ts" }] },
    // Root TypeScript config files.
    { name: "(eslint|prettier|vite|playwright).config.ts" },
    { name: ".dependency-cruiser.ts" },
    { name: "knip.ts" },
    // Other root files and folders (docs, workflows, OpenSpec pointer) keep their own layout.
    { name: ".agents", children: [] },
    { name: "standards", children: [] },
    { name: "REPORT-standard.md" },
    // Linked worktrees store their Git directory pointer in a root file.
    { name: ".git" },
    { name: ".gitattributes" },
    { name: ".githooks", children: [] },
    { name: ".github", children: [] },
    { name: ".gitignore" },
    { name: ".gitlab", children: [] },
    { name: ".ls-lint.yml" },
    { name: ".nvmrc" },
    { name: ".prettierignore" },
    { name: "AGENTS.md" },
    { name: "CHANGELOG.md" },
    { name: "CONTRIBUTING.md" },
    { name: "cspell-words.txt" },
    { name: "cspell.json" },
    { name: "DESIGN.en.md" },
    { name: "DESIGN.md" },
    { name: "LICENSE" },
    { name: "README.md" },
    { name: "REVIEW.md" },
    { name: "SECURITY.md" },
    { name: "ai", children: [] },
    { name: "docs", children: [] },
    { name: "index.html" },
    { name: "lychee.toml" },
    { name: "openspec", children: [] },
    { name: "package-lock.json" },
    { name: "package.json" },
    { name: "styles.css" },
    { name: "tsconfig.json" },
    { name: "tsconfig.node.json" },
  ],
});

// sonarjs looks for assertions only in some files, and only in the second argument.
const emptyTest = {
  selector:
    "CallExpression:matches([callee.name=/^(test|it)$/], [callee.property.name=/^(test|it)$/], [callee.callee.object.name=/^(test|it)$/][callee.callee.property.name=/^(each|for)$/]) > :function > BlockStatement[body.length=0]",
  message: "Do not leave a test body empty; assert the behaviour or remove the test.",
};
// A test call without a function passes silently; sonarjs and the empty body rule miss it.
const REGISTRATION = [
  "[callee.name=/^(test|it)$/]",
  "[callee.object.name=/^(t|tc|context|test|it)$/][callee.property.name=/^(test|it)$/]",
  "[callee.callee.object.name=/^(test|it)$/][callee.callee.property.name=/^(each|for)$/]",
].join(", ");
const DATA = new Set(["ArrayExpression", "Literal", "ObjectExpression", "TemplateLiteral"]);
// The node type under `as` and `satisfies`, which the ESTree types do not list.
const typeUnder = (node: object): string => {
  if ("expression" in node && typeof node.expression === "object" && node.expression !== null) {
    return typeUnder(node.expression);
  }
  return "type" in node ? String(node.type) : "";
};
const variableOf = (scope: Scope.Scope | null, name: string): Scope.Variable | undefined =>
  scope === null ? undefined : (scope.set.get(name) ?? variableOf(scope.upper, name));
// A name declared as plain data, such as const options = { timeout: 1 }, is no body.
const isData = (scope: Scope.Scope, name: string): boolean => {
  const definition = variableOf(scope, name)?.defs[0];
  if (definition?.type !== "Variable") return false;
  const { init } = definition.node;
  return Boolean(init) && DATA.has(typeUnder(init ?? {}));
};
const REFERENCES = new Set(["MemberExpression", "CallExpression"]);
const isNamedBody = (argument: object, scope: Scope.Scope): boolean =>
  "name" in argument && argument.name !== "undefined" && !isData(scope, String(argument.name));
// The body is an inline function, or a reference after the title.
const isBody = (argument: object, index: number, scope: Scope.Scope): boolean => {
  const type = "type" in argument ? String(argument.type) : "";
  if (type.endsWith("FunctionExpression")) return true;
  if (type === "Identifier") return index > 0 && isNamedBody(argument, scope);
  return index > 0 && REFERENCES.has(type);
};
const testBody: Rule.RuleModule = {
  meta: { type: "problem", schema: [] },
  create: (context) => ({
    [`CallExpression:matches(${REGISTRATION})`]: (node: Rule.Node) => {
      if (node.type !== "CallExpression") return;
      const scope = context.sourceCode.getScope(node);
      if (node.arguments.some((argument, index) => isBody(argument, index, scope))) return;
      const message = "Give every test a function body; without one node:test reports a pass.";
      context.report({ node, message });
    },
  }),
};
const standard = standardEslintConfig({ rootDir: import.meta.dirname, configFiles });
// A later entry replaces the whole list, so repeat the standard selectors for tests.
const testSelectors = standard
  .filter(({ files }) => files?.includes("**/*.test.ts"))
  .flatMap(({ rules }) => {
    const entry = rules?.["no-restricted-syntax"];
    return Array.isArray(entry) ? entry.slice(1) : [];
  });

export default defineConfig(
  {
    ignores: [
      "node_modules/**",
      "dist/**",
      "coverage/**",
      "test-results/**",
      "playwright-report/**",
      "projectStructure.cache.json",
      "standards/**",
    ],
  },
  {
    files: ["**"],
    languageOptions: { parser: projectStructureParser },
    plugins: { "project-structure": projectStructurePlugin },
    rules: { "project-structure/folder-structure": ["error", folderStructure] },
  },
  ...standard,
  {
    files: ["**/*.test.ts"],
    plugins: { "test-body": { rules: { function: testBody } } },
    rules: {
      "test-body/function": "error",
      "no-restricted-syntax": ["error", ...testSelectors, emptyTest],
    },
  },
  {
    files: ["**/*.ts"],
    // Keep browser and Node compiler programs separate while linting both with full type information.
    languageOptions: {
      parserOptions: {
        projectService: false,
        project: ["./tsconfig.json", "./tsconfig.node.json"],
      },
    },
    rules: {
      "functional/no-loop-statements": "error",
      "functional/no-let": "error",
      "functional/immutable-data": "error",
    },
  },
);
