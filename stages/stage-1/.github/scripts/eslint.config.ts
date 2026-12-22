// ESLint for .github/scripts: the same standard as the workspace, checked by type.
import js from "@eslint/js";
import type { Rule, Scope } from "eslint";
import { defineConfig } from "eslint/config";
import functional from "eslint-plugin-functional";
import { createFolderStructure, projectStructurePlugin } from "eslint-plugin-project-structure";
import security from "eslint-plugin-security";
import simpleImportSort from "eslint-plugin-simple-import-sort";
import sonarjs from "eslint-plugin-sonarjs";
import tseslint from "typescript-eslint";

const LATIN_IDENTIFIER = "^[A-Za-z_$][A-Za-z0-9_$]*$";
const MAX_COMPLEXITY = 5;
const MAX_PARAMS = 3;
// Tests that silently do not run: skip, only or todo as a modifier or an option, and a skip without a reason.
const runner = "/^(test|it|describe|suite)$/";
const testModifier = "/^(only|skip|todo)$/";
// Keep the two context modifier selectors from standards/test-syntax.ts in this standalone kit.
const TEST_MODIFIER_MESSAGE =
  "Do not use only or todo on tests; keep the test running or remove it.";
const MEMBER_CALL = "CallExpression[callee.type='MemberExpression']";
const silentTests = [
  {
    selector:
      `${MEMBER_CALL}[callee.computed=false][callee.object.type='Identifier']` +
      "[callee.property.name=/^(only|todo)$/]",
    message: TEST_MODIFIER_MESSAGE,
  },
  {
    selector:
      `${MEMBER_CALL}[callee.computed=true][callee.object.type='Identifier']` +
      "[callee.property.value=/^(only|todo)$/]",
    message: TEST_MODIFIER_MESSAGE,
  },
  {
    selector: `CallExpression[callee.type='MemberExpression'][callee.object.name=${runner}]:matches([callee.property.name=${testModifier}], [callee.property.value=${testModifier}])`,
    message: "Do not use skip, only or todo on a test; call t.skip(reason) under a real condition.",
  },
  {
    selector: `CallExpression:matches([callee.name=${runner}], [callee.property.name=${runner}]) > ObjectExpression > Property:matches([key.name=${testModifier}], [key.value=${testModifier}]):not([value.value=false])`,
    message: "Do not pass skip, only or todo options to a test.",
  },
  {
    selector:
      "CallExpression[callee.property.name='skip']:not([arguments.0.type='Literal'][arguments.0.value=/\\S/])",
    message: "Give skip a non-empty reason.",
  },
  {
    selector:
      "CallExpression[callee.property.name='skip']:matches(:not(IfStatement *), IfStatement[test.type='Literal'] *)",
    message: "Skip a test only under a real condition.",
  },
];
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
const namedExport = { selector: "ExportDefaultDeclaration", message: "Use a named export." };
const namedColor = {
  selector:
    ":matches(FunctionDeclaration, ArrowFunctionExpression) Literal[value=/^#[0-9a-fA-F]{3,8}$/]",
  message: "Use a named constant for colors.",
};

const folderStructureConfig = createFolderStructure({
  projectRoot: import.meta.dirname,
  structure: [
    { name: ".dependency-cruiser.ts" },
    { name: "{kebab-case}.config.ts" },
    { name: "{kebab-case}.test.ts" },
    { name: "{kebab-case}.ts" },
    { name: "lib", children: [{ name: "{kebab-case}.ts" }] },
  ],
  longPathsInfo: false,
});

export default defineConfig(
  {
    files: ["**/*.ts"],
    extends: [
      js.configs.recommended,
      tseslint.configs.strictTypeChecked,
      tseslint.configs.stylisticTypeChecked,
    ],
    plugins: {
      functional,
      security,
      sonarjs,
      "simple-import-sort": simpleImportSort,
      "project-structure": projectStructurePlugin,
    },
    languageOptions: {
      parserOptions: {
        projectService: true,
        tsconfigRootDir: import.meta.dirname,
      },
    },
    linterOptions: {
      noInlineConfig: true,
      reportUnusedDisableDirectives: "error",
    },
    rules: {
      // TypeScript already checks no-undef.
      "no-undef": "off",
      // TypeScript already checks no-unused-vars.
      "no-unused-vars": "off",
      // TypeScript already checks no-redeclare.
      "no-redeclare": "off",
      eqeqeq: "error",
      "prefer-const": "error",
      "@typescript-eslint/consistent-type-imports": "error",
      "sonarjs/assertions-in-tests": "error",
      "sonarjs/no-ignored-return": "error",
      "sonarjs/anchor-precedence": "error",
      "sonarjs/duplicates-in-character-class": "error",
      "sonarjs/stateful-regex": "error",
      "sonarjs/no-inverted-boolean-check": "error",
      "@typescript-eslint/ban-ts-comment": [
        "error",
        { "ts-ignore": true, "ts-nocheck": true, "ts-expect-error": true, "ts-check": false },
      ],
      "no-warning-comments": ["error", { terms: ["prettier-ignore"], location: "anywhere" }],
      // Comments are in English: Cyrillic is an error unless the comment carries an "allow-cyrillic: <reason>" exception for quoted Russian text.
      "sonarjs/comment-regex": [
        "error",
        {
          regularExpression: "^(?!.*allow-cyrillic: \\S)[\\s\\S]*[\\u0400-\\u04FF]",
          message:
            "Comments must be in English; Cyrillic is allowed only with an allow-cyrillic reason.",
        },
      ],
      // node:test runs every test() itself and reports its failure; awaiting it is not needed.
      "@typescript-eslint/no-floating-promises": [
        "error",
        {
          allowForKnownSafeCalls: [{ from: "package", package: "node:test", name: ["test"] }],
        },
      ],
      // Functional style: no loops, no reassignment, no mutation, no classes.
      "functional/no-loop-statements": "error",
      "functional/no-let": "error",
      "functional/immutable-data": "error",
      "functional/no-classes": "error",
      "functional/no-this-expressions": "error",
      "no-param-reassign": ["error", { props: true }],
      "no-continue": "error",
      "no-labels": "error",
      // Small functions with simple branching.
      "sonarjs/cognitive-complexity": ["error", MAX_COMPLEXITY],
      "max-lines-per-function": ["error", { max: 30 }],
      "max-depth": ["error", 2],
      "max-params": ["error", MAX_PARAMS],
      "no-nested-ternary": "error",
      // Types at module edges, names by kind, every union handled.
      "@typescript-eslint/explicit-module-boundary-types": "error",
      "@typescript-eslint/switch-exhaustiveness-check": "error",
      "@typescript-eslint/naming-convention": [
        "error",
        { selector: "function", format: ["camelCase"] },
        {
          selector: "typeLike",
          format: ["PascalCase"],
          custom: { regex: LATIN_IDENTIFIER, match: true },
        },
      ],
      // Identifiers in code are Latin only; strings and non-declaration properties stay free.
      "id-match": ["error", LATIN_IDENTIFIER, { onlyDeclarations: true, properties: false }],
      "security/detect-bidi-characters": "error",
      "security/detect-child-process": "error",
      "security/detect-eval-with-expression": "error",
      "security/detect-pseudoRandomBytes": "error",
      // Imports in one order; named exports only.
      "simple-import-sort/imports": "error",
      "simple-import-sort/exports": "error",
      "no-restricted-syntax": ["error", namedExport, namedColor],
      // The TS folder tree and filename suffixes are fixed; folder sizes are checked by check-folder-size.ts.
      "project-structure/folder-structure": ["error", folderStructureConfig],
    },
  },
  {
    files: ["**/*.ts"],
    // Tests state sample inputs and expected results as literals.
    ignores: ["**/*.test.ts", "**/*.check.ts"],
    rules: {
      "@typescript-eslint/no-magic-numbers": [
        "error",
        {
          // -1 marks a failed lookup, 0 starts an index, 1 advances it, and 2 halves a length to find its midpoint.
          ignore: [-1, 0, 1, 2],
          // Array indexes name a position, not a value.
          ignoreArrayIndexes: true,
        },
      ],
      "sonarjs/no-duplicate-string": ["error", { threshold: 3 }],
    },
  },
  {
    files: ["**/*.test.ts"],
    plugins: { "test-body": { rules: { function: testBody } } },
    rules: {
      "test-body/function": "error",
      "sonarjs/no-exclusive-tests": "error",
      "sonarjs/no-skipped-tests": "error",
      "sonarjs/no-duplicate-test-title": "error",
      "sonarjs/no-empty-test-title": "error",
      "sonarjs/no-trivial-assertions": "error",
      "sonarjs/inverted-assertion-arguments": "error",
      "sonarjs/no-incomplete-assertions": "error",
      "sonarjs/assertions-in-test-cases": "error",
      "sonarjs/async-test-assertions": "error",
      "sonarjs/no-incompatible-assertion-types": "error",
      "sonarjs/hooks-before-test-cases": "error",
      "no-restricted-syntax": ["error", namedExport, namedColor, ...silentTests, emptyTest],
    },
  },
  {
    files: ["eslint.config.ts", "knip.ts", ".dependency-cruiser.ts", "prettier.config.ts"],
    // Config loaders require a default export; color literals still need names.
    rules: { "no-restricted-syntax": ["error", namedColor] },
  },
);
