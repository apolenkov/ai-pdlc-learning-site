// Type-aware shared rules and the service repository layout.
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
    rules: { "no-restricted-syntax": ["error", ...testSelectors, emptyTest] },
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
