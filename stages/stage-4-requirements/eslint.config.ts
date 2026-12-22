// ESLint for the whole repository: the shared code standard (strict type-aware rules, security,
// functional style, English comments and test syntax), a stricter functional layer of this course,
// and project structure for the folders that hold TypeScript files.
import type { Rule, Scope } from "eslint";
import { defineConfig } from "eslint/config";
import { projectStructureParser, projectStructurePlugin } from "eslint-plugin-project-structure";

import { standardEslintConfig } from "./standards/eslint.ts";

const kebabTypeScriptFile = { name: "{kebab-case}.ts" };
const kebabTestFile = { name: "{kebab-case}.test.ts" };

const folderStructure = {
  projectRoot: import.meta.dirname,
  structure: [
    {
      name: "scripts",
      children: [
        { ...kebabTypeScriptFile },
        { name: "course", children: [kebabTypeScriptFile] },
        { name: "structure", children: [kebabTypeScriptFile] },
      ],
    },
    {
      name: "tests",
      children: [
        { name: "bootstrap", children: [kebabTestFile] },
        { name: "course", children: [kebabTestFile] },
        { name: "repository", children: [kebabTestFile] },
        { name: "fixtures", children: [kebabTypeScriptFile] },
      ],
    },
    { name: ".agents", children: [] },
    { name: ".dependency-cruiser.ts" },
    { name: ".editorconfig" },
    // Linked worktrees store their Git directory pointer in a root file.
    { name: ".git" },
    { name: ".gitattributes" },
    { name: ".githooks", children: [] },
    { name: ".github", children: [] },
    { name: ".gitignore" },
    { name: ".ls-lint.yml" },
    { name: ".nvmrc" },
    { name: ".openspec-store", children: [] },
    { name: ".prettierignore" },
    { name: "AGENTS.md" },
    { name: "CHANGELOG.md" },
    { name: "CONTEXT.md" },
    { name: "CONTRIBUTING.md" },
    { name: "cspell-words.txt" },
    { name: "cspell.json" },
    { name: "LICENSE" },
    { name: "README.en.md" },
    { name: "README.md" },
    { name: "REVIEW.md" },
    { name: "REPORT-standard.md" },
    { name: "SECURITY.md" },
    { name: "docs", children: [] },
    { name: "eslint.config.ts" },
    { name: "examples", children: [] },
    { name: "intent-template.md" },
    { name: "intents", children: [] },
    { name: "knip.ts" },
    { name: "openspec", children: [] },
    { name: "package-lock.json" },
    { name: "package.json" },
    { name: "prettier.config.ts" },
    { name: "product.yaml" },
    { name: "request-and-answers.md" },
    { name: "services.lock.yaml" },
    {
      name: "standards",
      // Copied verbatim from the shared code standard and checked by hash.
      children: [kebabTypeScriptFile, { name: "{kebab-case}.json" }, { name: "README.md" }],
    },
    { name: "standards.local.json" },
    { name: "tsconfig.json" },
  ],
  longPathsInfo: false,
};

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
const standard = standardEslintConfig({ rootDir: import.meta.dirname });
// A later entry replaces the whole list, so repeat the standard selectors for tests.
const testSelectors = standard
  .filter(({ files }) => files?.includes("**/*.test.ts"))
  .flatMap(({ rules }) => {
    const entry = rules?.["no-restricted-syntax"];
    return Array.isArray(entry) ? entry.slice(1) : [];
  });

export default defineConfig(
  {
    // Dependencies, tool caches and local outputs are generated outside the source tree.
    ignores: ["node_modules/**", ".workspace/**", "projectStructure.cache.json"],
  },
  {
    files: ["**"],
    languageOptions: { parser: projectStructureParser },
    plugins: { "project-structure": projectStructurePlugin },
    rules: {
      "project-structure/folder-structure": ["error", folderStructure],
    },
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
    // The shared standard is copied verbatim and checked by hash; the stricter course layer applies
    // to this repository's own code.
    ignores: ["standards/**"],
    rules: {
      // Stricter than the standard: no loops, no let even inside functions, no mutation.
      "functional/no-loop-statements": "error",
      "functional/no-let": "error",
      "functional/immutable-data": "error",
    },
  },
  {
    files: ["tests/repository/config.test.ts"],
    // standards.local.json: the test passes a plain-HTTP address to check that it is rejected.
    rules: { "sonarjs/no-clear-text-protocols": "off" },
  },
);
