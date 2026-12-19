// ESLint for the maintainer scripts: the shared code standard (TypeScript checked by type, strict
// rules, security and Latin identifiers) plus this repository's stricter functional style and folder tree.
import { defineConfig } from "eslint/config";
import { createFolderStructure, projectStructurePlugin } from "eslint-plugin-project-structure";

import { standardEslintConfig } from "./standards/eslint.ts";

const KEBAB_TS = "{kebab-case}.ts";

const folderStructure = createFolderStructure({
  projectRoot: import.meta.dirname,
  structure: [
    { name: KEBAB_TS },
    { name: "{kebab-case}.test.ts" },
    { name: "{kebab-case}.config.ts" },
    { name: ".dependency-cruiser.ts" },
    { name: "check", children: [{ name: KEBAB_TS }] },
    { name: "check.test", children: [{ name: KEBAB_TS }] },
    { name: "standards", children: [{ name: KEBAB_TS }] },
  ],
  longPathsInfo: false,
});

export default defineConfig([
  ...standardEslintConfig({ rootDir: import.meta.dirname }),
  {
    files: ["**/*.ts"],
    // The copied standard stays unchanged, so these extra rules cover only this repository's own code.
    ignores: ["standards/**"],
    rules: {
      // Stricter than the standard: no loops, no reassignment at all, no mutation.
      "functional/no-loop-statements": "error",
      "functional/no-let": "error",
      "functional/immutable-data": "error",
    },
  },
  {
    files: ["**/*.ts"],
    plugins: { "project-structure": projectStructurePlugin },
    rules: {
      // Fixed tree of folders that hold TypeScript; 12-file folders are checked by check-folder-files.ts.
      "project-structure/folder-structure": ["error", folderStructure],
    },
  },
]);
