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
  ...standardEslintConfig({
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
  }),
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
