// Shared rules plus this repository's folder and immutability guardrails.
import type { Rule, Scope } from "eslint";
import { defineConfig } from "eslint/config";
import { createFolderStructure, projectStructurePlugin } from "eslint-plugin-project-structure";

import { standardEslintConfig } from "./standards/eslint.ts";

const folderStructureConfig = createFolderStructure({
  projectRoot: import.meta.dirname,
  structure: [
    { name: ".dependency-cruiser.ts" },
    { name: "knip.ts" },
    { name: "{kebab-case}.config.ts" },
    {
      name: "src",
      children: [{ name: "{kebab-case}.ts" }],
    },
    {
      name: "scripts",
      children: [{ name: "{kebab-case}.ts" }],
    },
    {
      name: "test",
      children: [{ name: "{kebab-case}.test.ts" }],
    },
    {
      name: "e2e",
      children: [{ name: "{kebab-case}.test.ts" }],
    },
  ],
  longPathsInfo: false,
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
const standard = standardEslintConfig({
  rootDir: import.meta.dirname,
  configFiles: [
    "eslint.config.ts",
    "knip.ts",
    ".dependency-cruiser.ts",
    "prettier.config.ts",
    "stylelint.config.ts",
    "vite.config.ts",
    "playwright.config.ts",
  ],
});
// A later entry replaces the whole list, so repeat the standard selectors for tests.
const testSelectors = standard
  .filter(({ files }) => files?.includes("**/*.test.ts"))
  .flatMap(({ rules }) => {
    const entry = rules?.["no-restricted-syntax"];
    return Array.isArray(entry) ? entry.slice(1) : [];
  });

export default defineConfig([
  {
    ignores: [
      "dist/**",
      "coverage/**",
      "playwright-report/**",
      "test-results/**",
      "projectStructure.cache.json",
      "standards/**",
    ],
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
    plugins: { "project-structure": projectStructurePlugin },
    rules: {
      "functional/no-loop-statements": "error",
      "functional/no-let": "error",
      "functional/immutable-data": "error",
      "project-structure/folder-structure": ["error", folderStructureConfig],
    },
  },
]);
