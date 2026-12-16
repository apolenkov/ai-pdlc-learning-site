// ESLint for the whole repository: strict type-aware rules for every course repository, and
// project structure for the folders that hold TypeScript files.
import { defineConfig } from "eslint/config";
import functional from "eslint-plugin-functional";
import { projectStructureParser, projectStructurePlugin } from "eslint-plugin-project-structure";
import simpleImportSort from "eslint-plugin-simple-import-sort";
import sonarjs from "eslint-plugin-sonarjs";
import tseslint from "typescript-eslint";

const kebabTypeScriptFile = { name: "{kebab-case}.ts" };
const kebabTestFile = { name: "{kebab-case}.test.ts" };

const folderStructure = {
  projectRoot: ".",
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
    { name: "LICENSE" },
    { name: "README.en.md" },
    { name: "README.md" },
    { name: "REVIEW.md" },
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
    { name: "tsconfig.json" },
  ],
  longPathsInfo: false,
};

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
  {
    files: ["**/*.ts"],
    extends: [tseslint.configs.strictTypeChecked, tseslint.configs.stylisticTypeChecked],
    plugins: { functional, sonarjs, "simple-import-sort": simpleImportSort },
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
      "@typescript-eslint/ban-ts-comment": [
        "error",
        { "ts-ignore": true, "ts-nocheck": true, "ts-expect-error": true, "ts-check": false },
      ],
      "no-warning-comments": ["error", { terms: ["prettier-ignore"], location: "anywhere" }],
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
      "max-lines-per-function": ["error", { max: 30 }],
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
    },
  },
  {
    files: ["eslint.config.ts", "knip.ts", ".dependency-cruiser.ts", "prettier.config.ts"],
    // Exception (no-restricted-syntax): ESLint, knip, dependency-cruiser and Prettier load a config
    // only by its default export.
    rules: { "no-restricted-syntax": "off" },
  },
);
