// Shared rules plus this repository's folder and immutability guardrails.
import { defineConfig } from "eslint/config";
import { createFolderStructure, projectStructurePlugin } from "eslint-plugin-project-structure";

import { standardEslintConfig } from "./standards/eslint.ts";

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

// sonarjs looks for assertions only in some files, and only in the second argument.
const emptyTest = {
  selector:
    "CallExpression:matches([callee.name=/^(test|it)$/], [callee.property.name=/^(test|it)$/], [callee.callee.object.name=/^(test|it)$/][callee.callee.property.name=/^(each|for)$/]) > :function > BlockStatement[body.length=0]",
  message: "Do not leave a test body empty; assert the behaviour or remove the test.",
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
    rules: { "no-restricted-syntax": ["error", ...testSelectors, emptyTest] },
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
