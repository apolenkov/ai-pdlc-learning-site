// ESLint for the whole repository: one standard, TypeScript checked by type.
import { defineConfig } from "eslint/config";
import functional from "eslint-plugin-functional";
import { createFolderStructure, projectStructurePlugin } from "eslint-plugin-project-structure";
import simpleImportSort from "eslint-plugin-simple-import-sort";
import sonarjs from "eslint-plugin-sonarjs";
import tseslint from "typescript-eslint";

const folderStructureConfig = createFolderStructure({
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

export default defineConfig(
  {
    // Generated outputs are not source files.
    ignores: [
      "dist/**",
      "coverage/**",
      "playwright-report/**",
      "test-results/**",
      "projectStructure.cache.json",
    ],
  },
  {
    files: ["**/*.ts"],
    extends: [tseslint.configs.strictTypeChecked, tseslint.configs.stylisticTypeChecked],
    plugins: {
      functional,
      sonarjs,
      "simple-import-sort": simpleImportSort,
      "project-structure": projectStructurePlugin,
    },
    languageOptions: {
      parserOptions: {
        project: ["./tsconfig.json", "./tsconfig.node.json"],
        tsconfigRootDir: import.meta.dirname,
      },
    },
    linterOptions: {
      noInlineConfig: true,
      reportUnusedDisableDirectives: "error",
    },
    rules: {
      "@typescript-eslint/ban-ts-comment": [
        "error",
        { "ts-ignore": true, "ts-nocheck": true, "ts-expect-error": true, "ts-check": false },
      ],
      "no-warning-comments": ["error", { terms: ["prettier-ignore"], location: "anywhere" }],
      // node:test reports test and suite failures even when registration promises are unawaited.
      "@typescript-eslint/no-floating-promises": [
        "error",
        {
          allowForKnownSafeCalls: [
            { from: "package", package: "node:test", name: ["test", "describe"] },
          ],
        },
      ],
      // Functional style: no loops, no reassignment, no mutation, no classes.
      "functional/no-loop-statements": "error",
      "functional/no-let": "error",
      "functional/immutable-data": "error",
      "functional/no-classes": "error",
      "functional/no-this-expressions": "error",
      "no-continue": "error",
      "no-labels": "error",
      // Small functions with simple branching.
      // Use "allow-cyrillic: <reason>" only when quoting Russian text matched by the code.
      "sonarjs/comment-regex": [
        "error",
        {
          regularExpression: "^(?!.*allow-cyrillic: \\S)[\\s\\S]*[\\u0400-\\u04FF]",
          message:
            "Comments must be in English; Cyrillic is allowed only with an allow-cyrillic reason.",
        },
      ],
      "sonarjs/cognitive-complexity": ["error", 5],
      // The limit counts code lines so documentation and spacing do not reduce the budget.
      "max-lines-per-function": ["error", { max: 30, skipBlankLines: true, skipComments: true }],
      "max-depth": ["error", 2],
      "max-params": ["error", 3],
      "no-nested-ternary": "error",
      // Types at module edges, names by kind, every union handled.
      "@typescript-eslint/explicit-module-boundary-types": "error",
      "@typescript-eslint/switch-exhaustiveness-check": "error",
      "@typescript-eslint/naming-convention": [
        "error",
        { selector: "function", format: ["camelCase"] },
        { selector: "typeLike", format: ["PascalCase"] },
      ],
      // Imports in one order; named exports only.
      "simple-import-sort/imports": "error",
      "simple-import-sort/exports": "error",
      "no-restricted-syntax": [
        "error",
        { selector: "ExportDefaultDeclaration", message: "Use a named export." },
      ],
      // The TS folder tree and test suffixes are fixed; 12-file folders are checked by check-folder-size.ts.
      "project-structure/folder-structure": ["error", folderStructureConfig],
    },
  },
  {
    files: [
      "eslint.config.ts",
      "knip.ts",
      ".dependency-cruiser.ts",
      "prettier.config.ts",
      "vite.config.ts",
      "playwright.config.ts",
    ],
    // Exception (no-restricted-syntax): ESLint, knip, dependency-cruiser, Prettier, Vite and
    // Playwright load a config only by its default export.
    rules: { "no-restricted-syntax": "off" },
  },
);
